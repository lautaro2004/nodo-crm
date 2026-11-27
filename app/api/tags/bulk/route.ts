import { NextResponse } from "next/server";
import { z } from "zod";

import { requireWorkspace, parseBody, forbidden } from "@/lib/api-guard";
import { can, canSeeRecord } from "@/modules/access/service";
import { loadRecordOwnership } from "@/modules/access/ownership";
import { MAX_BULK_UPDATE } from "@/modules/records/bulk";
import { bulkSetTags } from "@/modules/tags/service";

// Agregar o quitar etiquetas a varios registros a la vez (acciones masivas).
// Mismo permiso que etiquetar de a uno ("Editar" en ese módulo) y solo sobre
// registros dentro del alcance de la persona; los demás ids se informan como
// no encontrados. El businessId sale SIEMPRE de la sesión y las etiquetas se
// validan contra ese negocio.
const schema = z.object({
  entityType: z.enum(["lead", "contact", "company"]),
  ids: z.array(z.string().min(1).max(64)).min(1).max(MAX_BULK_UPDATE),
  tagIds: z.array(z.string().trim().min(1).max(60)).min(1).max(10),
  mode: z.enum(["add", "remove"]),
});

export async function POST(request: Request) {
  const { ctx, response } = await requireWorkspace();
  if (!ctx) return response;

  const { data, response: badRequest } = await parseBody(request, schema);
  if (!data) return badRequest;
  if (!can(ctx.access, data.entityType, "edit")) return forbidden();

  const allowed: string[] = [];
  const notFound: string[] = [];
  for (const id of Array.from(new Set(data.ids))) {
    const record = await loadRecordOwnership(ctx.businessId, data.entityType, id);
    if (record && canSeeRecord(ctx.access, data.entityType, record)) allowed.push(id);
    else notFound.push(id);
  }

  if (allowed.length > 0) {
    const done = await bulkSetTags(ctx.businessId, data.tagIds, data.entityType, allowed, data.mode);
    if (!done) return NextResponse.json({ error: "not_found" }, { status: 404 });
  }
  return NextResponse.json({ updated: allowed, notFound });
}
