import { z } from "zod";

import { prisma } from "@/lib/prisma";
import { normalizeEmail, normalizePhone, type NormalizedLeadData } from "@/modules/integrations/normalize";
import { beginEvent, failEvent, finishEvent, safeErrorMessage, upsertLeadFromSource, type IntegrationRef } from "@/modules/integrations/ingest";

// ═══ Kodexa Scout → Nodo ═════════════════════════════════════════════════
// Scout (la plataforma local de descubrimiento de negocios) envía, a pedido
// del usuario ("Enviar a Nodo"), los leads que ya revisó a:
//   POST /api/integrations/scout/<integrationId>/ingest
// firmados igual que Google Sheets: HMAC-SHA256(secreto, "<timestamp>.<cuerpo>").
// Idempotencia: el ID del lead de Scout es el externalId del evento y el
// sourceRef del lead, así que reenviar el mismo lead nunca lo duplica.
// No hay sincronización de vuelta hacia Scout.

export {
  MAX_BODY_BYTES,
  RATE_LIMIT_PER_MINUTE,
  recentEventCount,
  sheetsSecret as scoutSecret,
  signSheetsBody as signScoutBody,
  verifySheetsSignature as verifyScoutSignature,
} from "@/modules/integrations/sheets";

export const MAX_LEADS_PER_REQUEST = 50;

const text = (max: number) => z.string().max(max).nullish();

export const scoutLeadSchema = z.object({
  id: z.string().trim().min(1).max(100),
  name: z.string().trim().min(1).max(200),
  phone: text(60),
  email: text(254),
  websiteUrl: text(500),
  address: text(300),
  category: text(120),
  region: text(120),
  country: text(80),
  scoutStatus: text(40),
  notes: text(2000),
});
export type ScoutLead = z.infer<typeof scoutLeadSchema>;

export const scoutPayloadSchema = z.object({
  /** Prueba de conexión: no crea nada. */
  test: z.boolean().optional(),
  leads: z.array(scoutLeadSchema).max(MAX_LEADS_PER_REQUEST).optional(),
});
export type ScoutPayload = z.infer<typeof scoutPayloadSchema>;

export interface ScoutResult {
  id: string;
  status: "processed" | "skipped" | "failed" | "duplicate" | "in_progress";
  outcome?: string | null;
  error?: string;
}

export async function loadScoutIntegration(integrationId: string) {
  return prisma.leadIntegration.findFirst({ where: { id: integrationId, type: "kodexa_scout" } });
}

/** Línea "Etiqueta: valor" solo si hay valor. */
const line = (label: string, value: string | null | undefined) => (value && value.trim() ? `${label}: ${value.trim()}` : null);

/** Función pura: lead de Scout → datos normalizados de un lead de Nodo. */
export function scoutLeadToData(lead: ScoutLead): NormalizedLeadData {
  const email = normalizeEmail(lead.email);
  const phone = normalizePhone(lead.phone);
  const where = [lead.region, lead.country].filter(Boolean).join(", ");
  const note = [
    line("Sitio web", lead.websiteUrl),
    line("Categoría", lead.category),
    line("Zona", where),
    line("Dirección", lead.address),
    line("Notas de Scout", lead.notes),
  ]
    .filter(Boolean)
    .join("\n");
  return {
    name: lead.name.trim(),
    email: email === "invalid" ? null : email,
    phone: phone === "invalid" ? null : phone,
    note: note || null,
    custom: {},
  };
}

export async function processScoutLead(integration: IntegrationRef & { name: string }, lead: ScoutLead): Promise<ScoutResult> {
  const begin = await beginEvent(integration, { externalId: lead.id, kind: "scout_lead", data: { lead } });
  if (begin.state === "done") return { id: lead.id, status: "duplicate", outcome: begin.outcome };
  if (begin.state === "in_progress") return { id: lead.id, status: "in_progress" };
  return runScoutLead(integration, begin.eventId, lead);
}

/** Reprocesa un evento fallido con los datos guardados (botón "Reintentar"). */
export async function retryScoutEvent(integration: IntegrationRef & { name: string }, event: { id: string; data: unknown }) {
  const parsed = scoutLeadSchema.safeParse((event.data as { lead?: unknown } | null)?.lead);
  if (!parsed.success) {
    await failEvent(integration, event.id, "datos_invalidos");
    return { id: event.id, status: "failed" as const, error: "datos_invalidos" };
  }
  return runScoutLead(integration, event.id, parsed.data);
}

async function runScoutLead(integration: IntegrationRef & { name: string }, eventId: string, lead: ScoutLead): Promise<ScoutResult> {
  try {
    const data = scoutLeadToData(lead);
    const result = await upsertLeadFromSource(integration.businessId, {
      source: "kodexa_scout",
      sourceRef: lead.id,
      data,
      activity: { type: "scout_lead", body: ["Enviado desde Kodexa Scout.", data.note].filter(Boolean).join("\n") },
      createIfMissing: true,
      fallbackName: lead.name,
    });
    if (result.outcome === "skipped") {
      await finishEvent(integration, eventId, { status: "skipped", outcome: result.reason });
      return { id: lead.id, status: "skipped", outcome: result.reason };
    }
    const leadId = "leadId" in result ? result.leadId : null;
    await finishEvent(integration, eventId, { status: "processed", outcome: result.outcome, leadId });
    return { id: lead.id, status: "processed", outcome: result.outcome };
  } catch (err) {
    const error = safeErrorMessage(err);
    console.error(`[integrations/scout] lead falló (${integration.id}): ${error}`);
    await failEvent(integration, eventId, error).catch(() => undefined);
    return { id: lead.id, status: "failed", error };
  }
}
