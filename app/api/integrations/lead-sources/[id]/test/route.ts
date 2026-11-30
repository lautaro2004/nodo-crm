import { NextResponse } from "next/server";
import { z } from "zod";

import { prisma } from "@/lib/prisma";
import { requireWorkspace, parseBody } from "@/lib/api-guard";
import { parseSheetsConfig, parseWebFormConfig, sheetsConfigPatchSchema, webFormConfigPatchSchema } from "@/modules/integrations/config";
import { leadCustomFields } from "@/modules/integrations/sheets";
import { mapRow, type MappingTarget } from "@/modules/integrations/normalize";
import { previewFormMapping } from "@/modules/integrations/web-form";

// Prueba de mapeo SIN efectos: aplica el mapeo (guardado o el que se está
// editando) a una fila de ejemplo y devuelve el lead resultante o los
// errores. No crea leads ni eventos.
const schema = z.object({
  values: z.record(z.string().max(120), z.string().max(2000)),
  config: sheetsConfigPatchSchema.optional().or(webFormConfigPatchSchema.optional()),
});

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { ctx, response } = await requireWorkspace({ admin: "settings" });
  if (!ctx) return response;
  const { id } = await params;
  const { data, response: bad } = await parseBody(request, schema);
  if (!data) return bad;
  const integration = await prisma.leadIntegration.findFirst({ where: { id, businessId: ctx.businessId, type: { in: ["google_sheets", "web_form"] } } });
  if (!integration) return NextResponse.json({ error: "integration_not_found" }, { status: 404 });
  if (integration.type === "web_form") {
    // Formulario web: el mapeo efectivo también deduce lo que no se mapeó a mano.
    const webConfig = { ...parseWebFormConfig(integration.config), ...(data.config ?? {}) };
    return NextResponse.json(await previewFormMapping(ctx.businessId, webConfig as ReturnType<typeof parseWebFormConfig>, data.values));
  }
  const config = { ...parseSheetsConfig(integration.config), ...(data.config ?? {}) };
  const result = mapRow(data.values, config.mapping as Record<string, MappingTarget>, config.required, await leadCustomFields(ctx.businessId));
  return NextResponse.json(result);
}
