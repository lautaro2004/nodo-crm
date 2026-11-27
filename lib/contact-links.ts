// Enlaces de contacto a partir de datos sueltos de un lead: sitio web,
// WhatsApp (wa.me), mapa y los datos que Kodexa Scout deja en la nota de
// origen. Funciones puras, sin dependencias.

/** Sitio web seguro para un <a href>: solo http/https; sin esquema => https. */
export function safeWebUrl(raw: string | null | undefined): string | null {
  const value = (raw ?? "").trim();
  if (!value || /\s/.test(value)) return null;
  const hasScheme = /^[a-z][a-z0-9+.-]*:/i.test(value);
  if (hasScheme && !/^https?:\/\//i.test(value)) return null; // javascript:, data:, mailto:…
  try {
    const url = new URL(hasScheme ? value : `https://${value}`);
    if (!/^https?:$/.test(url.protocol) || !url.hostname.includes(".")) return null;
    return url.href;
  } catch {
    return null;
  }
}

/** "https://www.estudio.com.ar/contacto" -> "estudio.com.ar". */
export function siteHost(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./i, "");
  } catch {
    return url;
  }
}

export function mapsUrl(address: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;
}

export interface WhatsappInfo {
  /** Enlace wa.me listo para abrir. */
  url: string;
  /** true = el formato indica un celular (Argentina: +54 9… o prefijo 15). */
  likelyMobile: boolean;
}

// WhatsApp a partir de un teléfono. No hay forma de saber desde el número si
// una línea fija o móvil tiene WhatsApp, así que solo se marca "celular"
// cuando el formato lo dice (Argentina: +54 9 … o 15 después del código de
// área). El resto se ofrece como "probar". Sin código de país se asume
// Argentina (54), el mercado de Nodo.
export function whatsappInfo(phone: string | null | undefined, defaultCountry = "54"): WhatsappInfo | null {
  const raw = (phone ?? "").trim();
  if (!raw) return null;
  let digits = raw.replace(/\D/g, "");
  const international = raw.startsWith("+") || raw.startsWith("00");
  if (raw.startsWith("00")) digits = digits.slice(2);
  if (digits.length < 8 || digits.length > 15) return null;
  const wa = (n: string, likelyMobile: boolean): WhatsappInfo => ({ url: `https://wa.me/${n}`, likelyMobile });

  if (international || (digits.startsWith("54") && digits.length >= 12)) {
    if (digits.startsWith("549") && digits.length >= 12) return wa(digits, true);
    if (digits.startsWith("54")) {
      // +54 sin el 9: área + número (10 dígitos), quizá con 0 o 15 de por medio.
      const national = nationalArgentina(digits.slice(2));
      return national ? wa(`549${national.digits}`, national.mobile) : null;
    }
    return wa(digits, false); // otro país: no se puede inferir
  }

  if (defaultCountry !== "54") return wa(`${defaultCountry}${digits.replace(/^0/, "")}`, false);
  const national = nationalArgentina(digits);
  return national ? wa(`549${national.digits}`, national.mobile) : null;
}

/** Número argentino sin país -> 10 dígitos (área + número). */
function nationalArgentina(input: string): { digits: string; mobile: boolean } | null {
  const d = input.replace(/^0/, "");
  if (d.length === 12) {
    // área (2-4) + "15" + número
    for (const area of [2, 3, 4]) {
      if (d.slice(area, area + 2) === "15") return { digits: d.slice(0, area) + d.slice(area + 2), mobile: true };
    }
    return null;
  }
  if (d.length === 10) return { digits: d, mobile: false };
  return null;
}

export interface OriginNote {
  website: string | null;
  category: string | null;
  zone: string | null;
  address: string | null;
  notes: string | null;
}

const ORIGIN_LABELS: Record<string, keyof OriginNote> = {
  "sitio web": "website",
  "categoría": "category",
  "zona": "zone",
  "dirección": "address",
  "notas de scout": "notes",
};

/** Lee las líneas "Etiqueta: valor" que Kodexa Scout deja en la nota de origen. */
export function parseOriginNote(body: string | null | undefined): OriginNote {
  const out: OriginNote = { website: null, category: null, zone: null, address: null, notes: null };
  let current: keyof OriginNote | null = null;
  for (const line of (body ?? "").split(/\r?\n/)) {
    const m = line.match(/^([^:]{2,20}):\s*(.*)$/);
    const key = m ? ORIGIN_LABELS[m[1].trim().toLowerCase()] : undefined;
    if (key) {
      current = key;
      out[key] = m![2].trim() || null;
    } else if (current === "notes" && line.trim()) {
      out.notes = `${out.notes ?? ""}\n${line.trim()}`.trim();
    } else {
      current = null; // "Enviado desde Kodexa Scout." u otra línea libre
    }
  }
  return out;
}
