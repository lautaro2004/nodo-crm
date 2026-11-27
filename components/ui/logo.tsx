// Marca de Nodo (identidad Kodexa): ondas apiladas que forman una "N".
// Trazo único en cobalto (o grafito con tone="ink"). Debajo de ~24 px se
// usa la variante compacta (4 ondas, trazo más grueso) para que no se
// empaste. El SVG vive también en public/logo-nodo-mark.svg y
// app/icon.svg (favicon).
const MARK_FULL = "M20 85V40M80 25V73M20 40A15 15 0 0 1 50 40A15 15 0 0 0 80 40M20 45.5A15 15 0 0 1 50 45.5A15 15 0 0 0 80 45.5M20 51A15 15 0 0 1 50 51A15 15 0 0 0 80 51M20 56.5A15 15 0 0 1 50 56.5A15 15 0 0 0 80 56.5M20 62A15 15 0 0 1 50 62A15 15 0 0 0 80 62M20 67.5A15 15 0 0 1 50 67.5A15 15 0 0 0 80 67.5M20 73A15 15 0 0 1 50 73A15 15 0 0 0 80 73";
const MARK_COMPACT = "M20 76V40M80 25V64M20 40A15 15 0 0 1 50 40A15 15 0 0 0 80 40M20 48A15 15 0 0 1 50 48A15 15 0 0 0 80 48M20 56A15 15 0 0 1 50 56A15 15 0 0 0 80 56M20 64A15 15 0 0 1 50 64A15 15 0 0 0 80 64";

export function LogoMark({
  className = "h-8 w-8",
  compact = false,
  tone = "brand",
  dark = false,
}: {
  className?: string;
  /** Variante para tamaños chicos (≤ 20 px). */
  compact?: boolean;
  /** brand = cobalto · ink = grafito (se adapta al tema) · white = sobre fondos oscuros/cobalto. */
  tone?: "brand" | "ink" | "white";
  /** Compatibilidad: sobre fondo oscuro. */
  dark?: boolean;
}) {
  const stroke = dark || tone === "white" ? "#ffffff" : tone === "ink" ? "var(--color-slate-900)" : "var(--color-brand-500)";
  return (
    <svg viewBox="14 22 72 72" className={className} aria-hidden="true" fill="none">
      <path d={compact ? MARK_COMPACT : MARK_FULL} stroke={stroke} strokeWidth={compact ? 3.6 : 2.4} strokeLinecap="round" />
    </svg>
  );
}

export function Logo({
  className = "",
  showTagline = true,
  collapsed = false,
}: {
  className?: string;
  showTagline?: boolean;
  /** Solo la marca (sidebar contraída). */
  collapsed?: boolean;
}) {
  return (
    <div className={`flex items-center gap-2.5 ${className}`}>
      <LogoMark className="h-8 w-8 shrink-0" />
      {!collapsed && (
        <span className="flex flex-col leading-none">
          <span className="display text-[19px] font-extrabold tracking-[-0.045em] text-slate-900">Nodo</span>
          {showTagline && <span className="mt-1 text-[9.5px] font-medium uppercase tracking-[0.16em] text-slate-400">by Kodexa</span>}
        </span>
      )}
    </div>
  );
}
