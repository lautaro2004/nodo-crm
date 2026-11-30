import { createHash, timingSafeEqual } from "node:crypto";
import type { Prisma } from "@prisma/client";

import { prisma } from "@/lib/prisma";
import { parseWebFormConfig, type WebFormConfig } from "@/modules/integrations/config";
import { fallbackLeadName, mapRow, type MappingTarget } from "@/modules/integrations/normalize";
import { beginEvent, failEvent, finishEvent, safeErrorMessage, upsertLeadFromSource, type IntegrationRef } from "@/modules/integrations/ingest";
import { leadCustomFields, recentEventCount, sheetsSecret } from "@/modules/integrations/sheets";
import { buildFormMapping, describeSubmissionPage, isIgnoredField, joinNameFields, MAX_FORM_FIELDS } from "@/modules/integrations/web-form-fields";
import { bulkSetTags } from "@/modules/tags/service";

// ═══ Formulario web → Nodo ═══════════════════════════════════════════════
// Cada sitio o landing tiene su propia conexión y su propio endpoint:
//   POST /api/integrations/forms/<integrationId>/submit
// El formulario del cliente (HTML, fetch o el webhook de su constructor de
// sitios) manda los campos; Nodo los mapea a un lead, aplica las etiquetas de
// ESA conexión y deja constancia de la página de origen.
//
// El endpoint es público por naturaleza (lo llama el navegador de quien llena
// el formulario), así que no usa firma: se protege con dominios permitidos
// (CORS + Origin), campo trampa anti-spam, límite de frecuencia por conexión
// y un secreto opcional (Bearer) para envíos desde un servidor. El negocio
// sale SIEMPRE de la conexión, nunca del cuerpo.

export const WEB_FORM_MAX_BODY_BYTES = 64 * 1024;
/** Más bajo que Sheets: acá escribe cualquiera con la URL. */
export const WEB_FORM_RATE_LIMIT_PER_MINUTE = 30;
/** Ventana en la que un reenvío idéntico (doble clic, F5) cuenta como el mismo envío. */
const DUPLICATE_WINDOW_MS = 10 * 60 * 1000;

export { recentEventCount };

export async function loadWebFormIntegration(integrationId: string) {
  return prisma.leadIntegration.findFirst({ where: { id: integrationId, type: "web_form" } });
}

/** Secreto opcional para envíos desde un servidor (header Authorization: Bearer …). */
export function webFormSecret(integration: { id: string; businessId: string; secretEnc: string | null }): string | null {
  return sheetsSecret(integration);
}

export function verifyBearer(secret: string | null, header: string | null): boolean {
  if (!secret || !header) return false;
  const given = header.replace(/^Bearer\s+/i, "").trim();
  const a = Buffer.from(given);
  const b = Buffer.from(secret);
  return a.length === b.length && timingSafeEqual(a, b);
}

export interface FormResult {
  status: "processed" | "skipped" | "failed" | "duplicate" | "in_progress";
  outcome?: string | null;
  /** Motivos legibles cuando el envío no es válido (faltan datos, email inválido…). */
  errors?: string[];
}

/** Solo se guardan los campos que son datos de la persona (sin captchas ni contraseñas). */
function storable(fields: Record<string, string>) {
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(fields)) {
    if (!isIgnoredField(key) && value.trim() && Object.keys(out).length < MAX_FORM_FIELDS) out[key] = value;
  }
  return out;
}

function externalIdFor(integrationId: string, values: Record<string, string>, now = Date.now()) {
  const stable = JSON.stringify(Object.keys(values).sort().map((k) => [k, values[k]]));
  const digest = createHash("sha256").update(`${integrationId}|${stable}`).digest("hex").slice(0, 32);
  return `${digest}:${Math.floor(now / DUPLICATE_WINDOW_MS)}`;
}

export async function processWebFormSubmission(
  integration: IntegrationRef & { name: string; config: unknown },
  fields: Record<string, string>,
  meta: { pageUrl: string | null }
): Promise<FormResult> {
  const config = parseWebFormConfig(integration.config);
  const values = storable(fields);
  if (Object.keys(values).length === 0) return { status: "failed", errors: ["El formulario llegó vacío"] };
  const page = describeSubmissionPage(meta.pageUrl).page;

  const begin = await beginEvent(integration, { externalId: externalIdFor(integration.id, values), kind: "form", data: { values, page } });
  if (begin.state === "done") return { status: "duplicate", outcome: begin.outcome };
  if (begin.state === "in_progress") return { status: "in_progress" };
  const result = await runFormEvent(integration, begin.eventId, values, page, config);
  await rememberFields(integration.id, Object.keys(values));
  return result;
}

/** Reprocesa un evento fallido con los datos guardados (botón "Reintentar"). */
export async function retryWebFormEvent(integration: IntegrationRef & { name: string; config: unknown }, event: { id: string; data: unknown }) {
  const data = (event.data ?? {}) as { values?: Record<string, string>; page?: string | null };
  return runFormEvent(integration, event.id, data.values ?? {}, data.page ?? null, parseWebFormConfig(integration.config));
}

async function runFormEvent(
  integration: IntegrationRef & { name: string },
  eventId: string,
  values: Record<string, string>,
  pageUrl: string | null,
  config: WebFormConfig
): Promise<FormResult> {
  try {
    const customFields = await leadCustomFields(integration.businessId);
    const effective = buildFormMapping(Object.keys(values), config.mapping, customFields);
    const prepared = joinNameFields(values, effective);
    const mapped = mapRow(prepared.values, prepared.mapping, config.required, customFields);
    if (!mapped.ok) {
      const errors = mapped.errors.map((e) => e.replace(/^La fila/, "El formulario"));
      await failEvent(integration, eventId, errors.join(" · "));
      return { status: "failed", errors };
    }

    const { page, campaign } = describeSubmissionPage(pageUrl);
    const lines = [
      `Ingresó desde un formulario web (${integration.name}).`,
      page ? `Página: ${page}` : null,
      campaign ? `Campaña: ${campaign}` : null,
      mapped.data.note,
    ].filter(Boolean);

    const result = await upsertLeadFromSource(integration.businessId, {
      source: "web_form",
      // Identificador estable: conexión + huella del envío (ver externalIdFor).
      sourceRef: `${integration.id}:${eventId}`,
      data: mapped.data,
      activity: { type: "web_form_submission", body: lines.join("\n") },
      createIfMissing: true,
      fallbackName: fallbackLeadName(mapped.data, "formulario web"),
    });
    if (result.outcome === "skipped") {
      await finishEvent(integration, eventId, { status: "skipped", outcome: result.reason });
      return { status: "skipped", outcome: result.reason };
    }
    const leadId = "leadId" in result ? result.leadId : null;
    if (leadId) await applyIntegrationTags(integration.businessId, config.tagIds, leadId);
    await finishEvent(integration, eventId, { status: "processed", outcome: result.outcome, leadId });
    return { status: "processed", outcome: result.outcome };
  } catch (err) {
    const error = safeErrorMessage(err);
    console.error(`[integrations/forms] envío falló (${integration.id}): ${error}`);
    await failEvent(integration, eventId, error).catch(() => undefined);
    return { status: "failed", errors: [error] };
  }
}

/** Etiquetas de la conexión: solo las que siguen existiendo en este negocio. */
async function applyIntegrationTags(businessId: string, tagIds: string[], leadId: string) {
  if (!tagIds.length) return;
  const valid = await prisma.tag.findMany({ where: { id: { in: tagIds }, businessId }, select: { id: true } });
  if (valid.length) await bulkSetTags(businessId, valid.map((t) => t.id), "lead", [leadId], "add");
}

/** Suma los campos nuevos a los detectados (alimentan el editor de mapeo). */
async function rememberFields(integrationId: string, names: string[]) {
  try {
    // Se relee la fila para no pisar cambios hechos en la pantalla de configuración.
    const row = await prisma.leadIntegration.findUnique({ where: { id: integrationId }, select: { config: true } });
    if (!row) return;
    const config = parseWebFormConfig(row.config);
    const known = new Set(config.headers);
    const fresh = names.filter((n) => !known.has(n) && !isIgnoredField(n));
    if (!fresh.length || known.size >= 100) return;
    const headers = [...config.headers, ...fresh].slice(0, 100);
    await prisma.leadIntegration.update({ where: { id: integrationId }, data: { config: { ...config, headers } as Prisma.InputJsonValue } });
  } catch (err) {
    console.error(`[integrations/forms] no se pudieron guardar los campos detectados: ${safeErrorMessage(err)}`);
  }
}

/** Vista previa del mapeo (pantalla de configuración): sin crear nada. */
export async function previewFormMapping(businessId: string, config: WebFormConfig, values: Record<string, string>) {
  const customFields = await leadCustomFields(businessId);
  const effective = buildFormMapping(Object.keys(values), config.mapping, customFields);
  const prepared = joinNameFields(values, effective);
  return mapRow(prepared.values, prepared.mapping as Record<string, MappingTarget>, config.required, customFields);
}
