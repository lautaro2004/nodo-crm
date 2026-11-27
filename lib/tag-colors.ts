import { STATUS_COLORS, STATUS_COLOR_KEYS, type StatusColorKey } from "@/lib/status-colors";

// Etiquetas: un resumen liviano (lo que viaja a las listas) y su color.
//
// Una etiqueta puede traer `color` (una clave de la paleta de estados). Si no
// lo trae, el color sale del nombre: es estable (la misma etiqueta siempre se
// ve igual en todas las pantallas) y no hace falta guardar nada.
export interface TagSummary {
  id: string;
  name: string;
  color: string | null;
}

const AUTO_COLORS: StatusColorKey[] = ["sky", "violet", "emerald", "amber", "pink", "teal", "blue", "orange"];

function hashName(name: string) {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0;
  return h;
}

export function tagColorKey(tag: { name: string; color?: string | null }): StatusColorKey {
  const own = tag.color?.trim().toLowerCase();
  if (own && (STATUS_COLOR_KEYS as readonly string[]).includes(own)) return own as StatusColorKey;
  return AUTO_COLORS[hashName(tag.name.trim().toLowerCase()) % AUTO_COLORS.length];
}

/** Clases del chip: fondo suave + texto oscuro + borde (contraste AA). */
export function tagBadgeClass(tag: { name: string; color?: string | null }): string {
  return STATUS_COLORS[tagColorKey(tag)].badge;
}
