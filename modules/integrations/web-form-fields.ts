import { safeWebUrl } from "@/lib/contact-links";
import type { CustomFieldInfo, MappingTarget } from "@/modules/integrations/normalize";

// Formulario web: utilidades PURAS (sin base de datos) para leer lo que manda
// un sitio, deducir a qué campo de Nodo va cada dato, validar los dominios
// permitidos y armar los fragmentos de código que se le entregan al cliente.
// Las usan el endpoint público y la pantalla de configuración.

export const MAX_FORM_FIELDS = 100;
const MAX_KEY = 120;
const MAX_VALUE = 5000;

// Campos que no son datos de la persona: control del formulario, captchas y
// tokens. Nunca se guardan ni se mapean.
const META_RE = /^(_|g-recaptcha|h-captcha|cf-turnstile|frc-captcha|csrf|authenticity|token$|submit$|button$|action$|form[_-]?id$|form[_-]?name$|post[_-]?id$)/i;
// Datos que no tiene sentido (ni es seguro) guardar en un CRM aunque el
// formulario los mande: contraseñas y medios de pago.
const SENSITIVE_RE = /(pass(word)?|passwd|pwd|contrase|clave|card|tarjeta|cvv|cvc|ccnum|\bcbu\b|iban)/i;

export function isIgnoredField(name: string): boolean {
  return META_RE.test(name) || SENSITIVE_RE.test(name);
}

function scalar(value: unknown): string | null {
  if (typeof value === "string") return value.trim();
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  if (Array.isArray(value)) {
    const parts = value.map(scalar).filter((v): v is string => !!v);
    return parts.length ? parts.join(", ") : null;
  }
  return null;
}

const isPlainObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

/**
 * Cuerpo recibido (JSON, formulario HTML o webhook de un constructor de sitios)
 * → campos planos nombre → texto.
 * - Webflow/otros mandan los datos dentro de `data` o `fields`: se usa solo eso
 *   (lo de afuera es metadata, ej. el "name" del formulario).
 * - Elementor manda `fields[nombre][value]`: se toma el valor y se descarta el resto.
 */
export function flattenFields(input: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  if (!isPlainObject(input)) return out;
  const nested = [input.data, input.fields].find(isPlainObject);
  const source = nested ?? input;

  const put = (rawKey: string, rawValue: unknown) => {
    let key = rawKey.trim();
    const elementor = key.match(/^fields\[([^\]]+)\]\[([^\]]+)\]$/);
    if (elementor) {
      if (elementor[2] !== "value") return;
      key = elementor[1];
    }
    if (!key || key.length > MAX_KEY || key in out || Object.keys(out).length >= MAX_FORM_FIELDS) return;
    // Un objeto anidado dentro de los datos ({ valor: "x" }) se toma por su `value`.
    const value = isPlainObject(rawValue) ? scalar(rawValue.value) : scalar(rawValue);
    if (value) out[key] = value.slice(0, MAX_VALUE);
  };
  for (const [k, v] of Object.entries(source)) put(k, v);
  return out;
}

const fold = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[_\-.[\]]+/g, " ")
    .trim();

/**
 * Destino sugerido para un campo según su nombre. Lo que no se reconoce va a
 * la nota (con el nombre del campo): un dato del formulario no se pierde.
 */
export function guessFormTarget(name: string, customFields: { id: string; label: string }[] = []): MappingTarget {
  const h = fold(name);
  const cf = customFields.find((f) => fold(f.label) === h);
  if (cf) return `cf:${cf.id}`;
  if (/(mail|correo)/.test(h)) return "email";
  if (/\b(tel|cel|wsp|whats|phone|movil|mobile|fono)/.test(h)) return "phone";
  if (/(mensaje|consulta|comentario|message|comment|detalle|pregunta|inquiry|descripcion|observacion)/.test(h)) return "note";
  if (/(empresa|company|negocio|business|usuario|user|archivo|file|ciudad|city|pais|country)/.test(h)) return "note";
  if (/\b(nombre|name|apellido|surname|lastname)/.test(h)) return "name";
  return "note";
}

/** Mapeo efectivo: lo que eligió la persona manda; el resto se deduce. */
export function buildFormMapping(
  fieldNames: string[],
  saved: Record<string, string>,
  customFields: Pick<CustomFieldInfo, "id" | "label">[]
): Record<string, MappingTarget> {
  const out: Record<string, MappingTarget> = {};
  for (const field of fieldNames) {
    out[field] = isIgnoredField(field) ? "ignore" : ((saved[field] as MappingTarget | undefined) ?? guessFormTarget(field, customFields));
  }
  return out;
}

/** Nombre y apellido en campos separados → un solo nombre completo. */
export function joinNameFields(values: Record<string, string>, mapping: Record<string, MappingTarget>) {
  const nameFields = Object.keys(mapping).filter((k) => mapping[k] === "name" && values[k]?.trim());
  if (nameFields.length < 2) return { values, mapping };
  const nextValues = { ...values };
  const nextMapping = { ...mapping };
  const joined = nameFields.map((k) => values[k].trim()).join(" ");
  for (const k of nameFields) {
    delete nextValues[k];
    delete nextMapping[k];
  }
  nextValues.__name = joined;
  nextMapping.__name = "name";
  return { values: nextValues, mapping: nextMapping };
}

// ─── Dominios permitidos ────────────────────────────────────────────────

/** "https://www.MiSitio.com/contacto" → "misitio.com" (null si no es un dominio válido). */
export function normalizeOrigin(raw: string | null | undefined): string | null {
  let value = (raw ?? "").trim().toLowerCase();
  if (!value) return null;
  value = value.replace(/^[a-z][a-z0-9+.-]*:\/\//, "").split(/[/?#]/)[0].replace(/^www\./, "");
  if (!/^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)*(:\d{1,5})?$/.test(value)) return null;
  return value;
}

/** ¿El Origin/Referer recibido corresponde a alguno de los dominios permitidos? */
export function originAllowed(allowed: string[], origin: string | null | undefined): boolean {
  const host = normalizeOrigin(origin);
  return !!host && allowed.some((a) => normalizeOrigin(a) === host);
}

// ─── Página de origen ───────────────────────────────────────────────────

/** Dirección de la página que envió el formulario (sin parámetros) y su campaña UTM. */
export function describeSubmissionPage(raw: string | null | undefined): { page: string | null; campaign: string | null } {
  const safe = safeWebUrl(raw);
  if (!safe) return { page: null, campaign: null };
  const url = new URL(safe);
  const utm = ["utm_source", "utm_medium", "utm_campaign"].map((k) => url.searchParams.get(k)?.slice(0, 80)).filter(Boolean);
  return { page: `${url.origin}${url.pathname}`, campaign: utm.length ? utm.join(" / ") : null };
}

// ─── Fragmentos para el sitio del cliente ───────────────────────────────

export function buildFormSnippets(endpoint: string) {
  const html = `<form action="${endpoint}" method="POST">
  <input name="nombre" placeholder="Nombre" required>
  <input name="email" type="email" placeholder="Email" required>
  <input name="telefono" placeholder="Teléfono">
  <textarea name="mensaje" placeholder="Mensaje"></textarea>
  <!-- Anti-spam: dejalo oculto y vacío -->
  <input name="_hp" tabindex="-1" autocomplete="off" aria-hidden="true" style="position:absolute;left:-9999px">
  <input type="hidden" name="_page">
  <button type="submit">Enviar</button>
</form>
<script>document.querySelector('input[name="_page"]').value = location.href;</script>`;

  const fetchJs = `fetch("${endpoint}", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ nombre, email, telefono, mensaje, _page: location.href }),
})
  .then((r) => r.json())
  .then((res) => { if (!res.ok) console.error(res); });`;

  const curl = `curl -X POST "${endpoint}" \\
  -H "Authorization: Bearer TU_SECRETO" \\
  -H "Content-Type: application/json" \\
  -d '{"nombre":"Ana Pérez","email":"ana@ejemplo.com","telefono":"+5491155550000","mensaje":"Quiero una cotización"}'`;

  return { html, fetch: fetchJs, curl };
}
