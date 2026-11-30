import { NextResponse } from "next/server";

import { parseWebFormConfig } from "@/modules/integrations/config";
import {
  WEB_FORM_MAX_BODY_BYTES,
  WEB_FORM_RATE_LIMIT_PER_MINUTE,
  loadWebFormIntegration,
  processWebFormSubmission,
  recentEventCount,
  verifyBearer,
  webFormSecret,
} from "@/modules/integrations/web-form";
import { flattenFields, originAllowed } from "@/modules/integrations/web-form-fields";
import { safeWebUrl } from "@/lib/contact-links";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const LOG = "[integrations/forms]";

// Endpoint público de un formulario web (ver modules/integrations/web-form.ts).
// Acepta JSON, formularios HTML (urlencoded / multipart) y los webhooks de los
// constructores de sitios. El negocio sale de la conexión, nunca del cuerpo.

function originOf(request: Request): string | null {
  const origin = request.headers.get("origin");
  if (origin && origin !== "null") return origin;
  const referer = request.headers.get("referer");
  try {
    return referer ? new URL(referer).origin : null;
  } catch {
    return null;
  }
}

/** Cabeceras CORS: solo se devuelve el Origin que quedó autorizado. */
function corsHeaders(origin: string | null): Record<string, string> {
  if (!origin) return {};
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
}

const html = (title: string, text: string, status = 200) =>
  new NextResponse(
    `<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title>` +
      `<body style="font-family:system-ui,sans-serif;display:grid;place-items:center;min-height:100vh;margin:0;background:#fafaf9;color:#202124">` +
      `<main style="max-width:28rem;padding:2rem;text-align:center"><h1 style="font-size:1.25rem">${title}</h1><p style="color:#5f6368">${text}</p></main></body></html>`,
    { status, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } }
  );

export async function OPTIONS(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const origin = originOf(request);
  if (!/^[a-z0-9]{8,40}$/i.test(id)) return new NextResponse(null, { status: 204 });
  const integration = await loadWebFormIntegration(id);
  if (!integration) return new NextResponse(null, { status: 204 });
  const { allowedOrigins } = parseWebFormConfig(integration.config);
  const ok = allowedOrigins.length === 0 || originAllowed(allowedOrigins, origin);
  return new NextResponse(null, { status: 204, headers: ok ? corsHeaders(origin) : {} });
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const origin = originOf(request);
  const contentType = (request.headers.get("content-type") ?? "").toLowerCase();
  const isFormPost = contentType.includes("application/x-www-form-urlencoded") || contentType.includes("multipart/form-data");
  const wantsHtml = isFormPost && (request.headers.get("accept") ?? "").includes("text/html");

  let cors: Record<string, string> = {};
  const json = (body: Record<string, unknown>, status = 200, extra: Record<string, string> = {}) =>
    NextResponse.json(body, { status, headers: { "Cache-Control": "no-store", ...cors, ...extra } });
  const fail = (error: string, status: number, message: string, extra?: Record<string, string>) =>
    wantsHtml ? html("No pudimos enviar tu consulta", message, status) : json({ ok: false, error }, status, extra);

  if (!/^[a-z0-9]{8,40}$/i.test(id)) return json({ ok: false, error: "not_found" }, 404);
  const integration = await loadWebFormIntegration(id);
  if (!integration || integration.status === "disconnected") return json({ ok: false, error: "not_found" }, 404);
  const config = parseWebFormConfig(integration.config);

  // Quién puede enviar: con dominios configurados, solo esos (o un servidor con el secreto).
  const hasSecret = verifyBearer(webFormSecret(integration), request.headers.get("authorization"));
  if (config.allowedOrigins.length > 0 && !hasSecret && !originAllowed(config.allowedOrigins, origin)) {
    console.warn(`${LOG} origen no permitido para ${integration.id}`);
    return fail("origin_not_allowed", 403, "Este formulario no está habilitado para enviarse desde este sitio.");
  }
  cors = corsHeaders(origin);

  if (integration.status !== "active") {
    return fail(integration.status === "paused" ? "integration_paused" : "integration_not_active", 409, "Este formulario no está recibiendo consultas por ahora.");
  }

  if (Number(request.headers.get("content-length") ?? 0) > WEB_FORM_MAX_BODY_BYTES) return fail("payload_too_large", 413, "El formulario es demasiado grande.");

  // Cuerpo → campos planos.
  let fields: Record<string, string>;
  try {
    if (isFormPost) {
      const form = await request.formData();
      const plain: Record<string, string> = {};
      for (const [key, value] of form.entries()) if (typeof value === "string" && !(key in plain)) plain[key] = value;
      fields = flattenFields(plain);
    } else {
      const raw = await request.text();
      if (Buffer.byteLength(raw, "utf8") > WEB_FORM_MAX_BODY_BYTES) return fail("payload_too_large", 413, "El formulario es demasiado grande.");
      let parsed: unknown;
      try {
        parsed = JSON.parse(raw);
      } catch {
        // text/plain (ej. sendBeacon) con formato de formulario.
        parsed = Object.fromEntries(new URLSearchParams(raw));
      }
      fields = flattenFields(parsed);
    }
  } catch {
    return fail("invalid_payload", 400, "No pudimos leer los datos del formulario.");
  }

  // Campo trampa: un humano no lo ve ni lo completa. A un bot se le responde
  // "ok" sin crear nada, para que no sepa que lo detectamos.
  if ((fields._hp ?? fields._gotcha ?? "").trim()) {
    return wantsHtml ? html("¡Gracias!", "Recibimos tu consulta.") : json({ ok: true });
  }

  if ((await recentEventCount(integration.id)) >= WEB_FORM_RATE_LIMIT_PER_MINUTE) {
    return fail("rate_limited", 429, "Recibimos demasiados envíos. Probá de nuevo en un minuto.", { "Retry-After": "60" });
  }

  // Página de origen: el sitio la manda en `_page`; si no, el Referer.
  const pageUrl = safeWebUrl(fields._page) ?? safeWebUrl(request.headers.get("referer"));
  const result = await processWebFormSubmission(integration, fields, { pageUrl });

  if (result.status === "failed") {
    // Datos inválidos (falta el email, formato mal…): el sitio puede mostrárselo a la persona.
    const message = result.errors?.join(" · ") ?? "No pudimos procesar el formulario.";
    return wantsHtml ? html("Revisá tus datos", message, 422) : json({ ok: false, error: "invalid_submission", details: result.errors ?? [] }, 422);
  }
  console.log(`${LOG} ${integration.id}: ${result.status}${result.outcome ? ` (${result.outcome})` : ""}`);

  if (wantsHtml) {
    const redirect = safeWebUrl(config.redirectUrl);
    if (redirect) return NextResponse.redirect(redirect, 303);
    return html("¡Gracias!", "Recibimos tu consulta. Te vamos a contactar a la brevedad.");
  }
  return json({ ok: true });
}
