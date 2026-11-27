import { NextResponse } from "next/server";

import { requireWorkspace, forbidden } from "@/lib/api-guard";
import { can, canAdminister } from "@/modules/access/service";
import { bulkKindsFor, isBulkEntity } from "@/modules/records/bulk";
import { listWorkspaceMembers } from "@/modules/business/members";
import { listStatusOptions } from "@/modules/status-definitions/service";
import { listPipelines } from "@/modules/pipelines/service";
import { listTags } from "@/modules/tags/service";

// Opciones para el menú "Acciones masivas": responsables asignables, estados
// (leads/empresas) y etapas por pipeline (oportunidades). Solo lectura.
export async function GET(request: Request) {
  const { ctx, response } = await requireWorkspace();
  if (!ctx) return response;

  const entityType = new URL(request.url).searchParams.get("entityType") ?? "";
  if (!isBulkEntity(entityType)) return NextResponse.json({ error: "invalid_input" }, { status: 400 });
  if (!can(ctx.access, entityType, "edit")) return forbidden();

  const kinds = bulkKindsFor(entityType);
  // Etiquetas: leads, contactos y empresas (los módulos personalizados no tienen).
  const taggable = entityType === "lead" || entityType === "contact" || entityType === "company";
  const [members, statuses, pipelines, tags] = await Promise.all([
    listWorkspaceMembers(ctx.businessId),
    kinds.includes("status") ? listStatusOptions(ctx.businessId, entityType === "company" ? "company" : "lead") : Promise.resolve([]),
    kinds.includes("stage") ? listPipelines(ctx.businessId) : Promise.resolve([]),
    taggable ? listTags(ctx.businessId) : Promise.resolve(null),
  ]);

  return NextResponse.json({
    kinds,
    owners: members.map((m) => ({ value: m.userId, label: m.name || m.email })),
    // "Convertido" solo se alcanza con la acción "Convertir lead".
    statuses: statuses
      .filter((s) => !(entityType === "lead" && s.key === "converted"))
      .map((s) => ({ value: s.key, label: s.label, requiresReason: !!s.requiresReason, reasonOptions: s.reasonOptions ?? [] })),
    // null = este tipo de registro no se etiqueta. Crear etiquetas es de administración.
    tags: tags ? tags.map((t) => ({ value: t.id, label: t.name, color: t.color })) : null,
    canCreateTags: canAdminister(ctx.access, "settings"),
    pipelines: pipelines.map((p) => ({ id: p.id, name: p.name, stages: p.stages.map((s) => ({ value: s.id, label: s.label })) })),
  });
}
