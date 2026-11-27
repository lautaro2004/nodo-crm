import { tagBadgeClass, type TagSummary } from "@/lib/tag-colors";

// Etiquetas de un registro en listas y tarjetas (solo lectura). Muestra las
// primeras `max` y un "+N" con el resto en el tooltip.
export function TagChips({ tags, max = 3, className }: { tags: TagSummary[]; max?: number; className?: string }) {
  if (tags.length === 0) return null;
  const shown = tags.slice(0, max);
  const rest = tags.slice(max);
  return (
    <div className={`flex flex-wrap gap-1 ${className ?? ""}`}>
      {shown.map((t) => (
        <span
          key={t.id}
          title={t.name}
          className={`inline-flex max-w-[9rem] items-center rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset ${tagBadgeClass(t)}`}
        >
          <span className="truncate">{t.name}</span>
        </span>
      ))}
      {rest.length > 0 && (
        <span
          title={rest.map((t) => t.name).join(", ")}
          className="inline-flex items-center rounded-full bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-600 ring-1 ring-inset ring-slate-200"
        >
          +{rest.length}
        </span>
      )}
    </div>
  );
}
