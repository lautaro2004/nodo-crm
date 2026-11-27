import Link from "next/link";

// Hero de la web de Nodo: titular en dos tonos, CTA grafito con esquinas
// y, como visual, la marca de ondas en "cromo" cobalto con tarjetas de
// vidrio flotando encima. Debajo, el producto (pipeline ilustrativo).
const WAVES = "M20 85V40M80 25V73M20 40A15 15 0 0 1 50 40A15 15 0 0 0 80 40M20 45.5A15 15 0 0 1 50 45.5A15 15 0 0 0 80 45.5M20 51A15 15 0 0 1 50 51A15 15 0 0 0 80 51M20 56.5A15 15 0 0 1 50 56.5A15 15 0 0 0 80 56.5M20 62A15 15 0 0 1 50 62A15 15 0 0 0 80 62M20 67.5A15 15 0 0 1 50 67.5A15 15 0 0 0 80 67.5M20 73A15 15 0 0 1 50 73A15 15 0 0 0 80 73";

const COLUMNS = [
  {
    stage: "Nuevo",
    dot: "bg-sky-500",
    cards: [
      { title: "Martina Gómez", meta: "WhatsApp · hace 2 min", tag: "Desde Nexo" },
      { title: "Estudio Ruiz", meta: "Formulario web", tag: null },
    ],
  },
  {
    stage: "Propuesta",
    dot: "bg-amber-500",
    cards: [
      { title: "Clínica Sur", meta: "$480.000 · Lucía", tag: null },
      { title: "Café Norte", meta: "$120.000 · Tomás", tag: null },
    ],
  },
  {
    stage: "Negociación",
    dot: "bg-violet-500",
    cards: [{ title: "Grupo Andes", meta: "$1.250.000 · Lucía", tag: null }],
  },
  {
    stage: "Ganada",
    dot: "bg-emerald-500",
    cards: [{ title: "Ferretería Centro", meta: "$310.000 · Tomás", tag: null }],
  },
];

// Integraciones que Nodo tiene hoy (sin logos de terceros ni clientes
// inventados): texto en etiqueta monoespaciada.
const CONNECTED = ["Nexo", "WhatsApp", "Instagram", "Google Sheets", "Google Calendar", "Excel / CSV"];

function ChromeWaves({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="10 18 80 80" className={className} aria-hidden="true" fill="none">
      <defs>
        <linearGradient id="nodo-chrome" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#9ab3f7" />
          <stop offset=".35" stopColor="#315fe8" />
          <stop offset=".7" stopColor="#1f3c9c" />
          <stop offset="1" stopColor="#315fe8" />
        </linearGradient>
        <linearGradient id="nodo-chrome-hi" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity=".95" />
          <stop offset=".6" stopColor="#fff" stopOpacity=".15" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <filter id="nodo-chrome-glow" x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="3" />
        </filter>
      </defs>
      <path d={WAVES} stroke="#315fe8" strokeOpacity=".35" strokeWidth="3" strokeLinecap="round" filter="url(#nodo-chrome-glow)" transform="translate(0 2)" />
      <path d={WAVES} stroke="url(#nodo-chrome)" strokeWidth="2.3" strokeLinecap="round" pathLength={1} className="draw-in" />
      <path d={WAVES} stroke="url(#nodo-chrome-hi)" strokeWidth=".6" strokeLinecap="round" transform="translate(-0.35 -0.45)" />
    </svg>
  );
}

export function CornerButton({ href, children, className = "" }: { href: string; children: React.ReactNode; className?: string }) {
  return (
    <Link
      href={href}
      className={`corner-frame mono-label inline-flex h-12 items-center justify-center gap-2 rounded-[4px] bg-slate-900 px-7 text-[12px] text-white shadow-[0_12px_28px_-12px_rgb(17_18_20/0.55)] transition-[background-color,transform] duration-200 hover:bg-black active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-4 ${className}`}
    >
      {children}
    </Link>
  );
}

export function LandingHero() {
  return (
    <section className="relative -mt-[68px] overflow-hidden px-4 pb-16 pt-[120px] sm:px-6 sm:pb-24 sm:pt-[148px] lg:px-8">
      {/* Fondo: guías verticales + halo cobalto */}
      <div aria-hidden className="grid-guides pointer-events-none absolute inset-0 -z-10 mx-auto max-w-6xl" />
      <div
        aria-hidden
        className="pointer-events-none absolute -right-40 -top-40 -z-10 h-[46rem] w-[46rem] rounded-full bg-[radial-gradient(circle,rgb(49_95_232/0.16),transparent_62%)]"
      />

      <div className="mx-auto grid max-w-6xl items-center gap-12 lg:grid-cols-[1.05fr_0.95fr] lg:gap-6">
        <div className="fade-up relative z-10">
          <p className="mono-label flex items-center gap-2 text-brand-700">
            <span className="h-px w-6 bg-brand-500" aria-hidden />
            Nodo · el CRM de Kodexa
          </p>
          <h1 className="display mt-6 text-balance text-[44px] font-bold leading-[1.02] text-slate-900 sm:text-[60px] lg:text-[68px]">
            Todos tus clientes y ventas,
            <br />
            <span className="text-brand-gradient">en un solo lugar.</span>
          </h1>
          <p className="mt-6 max-w-xl text-base leading-relaxed text-slate-500 sm:text-lg">
            Leads, contactos, oportunidades y el seguimiento de tu equipo, ordenados y a la vista. Las consultas y turnos que llegan por Nexo
            entran solos como leads.
          </p>
          <div className="mt-10 flex flex-col items-start gap-5 sm:flex-row sm:items-center">
            <CornerButton href="/registro">
              Crear mi cuenta <span aria-hidden>→</span>
            </CornerButton>
            <a href="#como-funciona" className="mono-label text-slate-500 underline-offset-4 transition-colors hover:text-slate-900 hover:underline">
              Ver cómo funciona
            </a>
          </div>
          <p className="mt-5 text-sm text-slate-400">Importá tu Excel y empezá a trabajar el mismo día.</p>
        </div>

        {/* Visual */}
        <div className="fade-up relative mx-auto aspect-square w-full max-w-[520px] [animation-delay:120ms]">
          <div aria-hidden className="absolute inset-[6%] rounded-full border border-brand-500/10" />
          <div aria-hidden className="absolute inset-[16%] rounded-full border border-brand-500/[0.07]" />
          <div aria-hidden className="absolute inset-[26%] rounded-full bg-[radial-gradient(circle,rgb(49_95_232/0.18),transparent_70%)] blur-2xl" />
          <div className="float-slow absolute inset-[10%]">
            <ChromeWaves className="h-full w-full drop-shadow-[0_30px_40px_rgb(31_60_156/0.25)]" />
          </div>

          <div className="glass toast-in absolute left-0 top-[12%] flex items-center gap-2.5 rounded-2xl px-3.5 py-2.5 sm:-left-6">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-600" aria-hidden>
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21 11.5a8.5 8.5 0 0 1-12.6 7.4L3 20.5l1.6-5.2A8.5 8.5 0 1 1 21 11.5Z" />
              </svg>
            </span>
            <div>
              <p className="text-xs font-semibold text-slate-900">Nuevo lead desde WhatsApp</p>
              <p className="text-[11px] text-slate-500">Nexo lo cargó en Nodo</p>
            </div>
          </div>

          <div className="glass fade-up absolute bottom-[8%] right-0 w-52 rounded-2xl p-4 [animation-delay:500ms] sm:-right-4">
            <p className="mono-label text-[10px] text-slate-500">Pipeline abierto</p>
            <p className="display mt-1 text-[26px] font-extrabold tabular-nums text-slate-900">$2.160.000</p>
            <div className="mt-3 flex h-1.5 gap-0.5 overflow-hidden rounded-full" aria-hidden>
              <span className="w-[30%] rounded-full bg-sky-500" />
              <span className="w-[28%] rounded-full bg-amber-500" />
              <span className="w-[24%] rounded-full bg-violet-500" />
              <span className="w-[18%] rounded-full bg-emerald-500" />
            </div>
            <p className="mt-2 text-[11px] text-slate-500">6 oportunidades · 4 etapas</p>
          </div>
        </div>
      </div>

      {/* Conectado con */}
      <div className="fade-up mx-auto mt-16 max-w-6xl [animation-delay:250ms] sm:mt-20">
        <p className="mono-label text-[10px] text-slate-400">Conectado con</p>
        <ul className="mt-4 flex flex-wrap items-center gap-x-8 gap-y-3">
          {CONNECTED.map((c) => (
            <li key={c} className="display text-lg font-bold tracking-[-0.02em] text-slate-300 transition-colors hover:text-slate-500">
              {c}
            </li>
          ))}
        </ul>
      </div>

      {/* Producto: pipeline ilustrativo */}
      <div className="reveal relative mx-auto mt-16 max-w-6xl sm:mt-24">
        <div aria-hidden className="absolute -inset-x-6 -bottom-10 top-10 -z-10 rounded-[40px] bg-[radial-gradient(60%_60%_at_50%_40%,rgb(49_95_232/0.14),transparent)] blur-2xl" />
        <div className="glass overflow-hidden rounded-[24px] p-1.5">
          <div className="overflow-hidden rounded-[18px] border border-slate-200/70 bg-surface">
            <div className="flex items-center gap-2 border-b border-slate-100 px-4 py-3">
              <span className="h-2.5 w-2.5 rounded-full bg-slate-200" />
              <span className="h-2.5 w-2.5 rounded-full bg-slate-200" />
              <span className="h-2.5 w-2.5 rounded-full bg-slate-200" />
              <span className="mono-label ml-3 text-[10px] text-slate-500">Ventas · Pipeline</span>
              <span className="ml-auto hidden text-xs tabular-nums text-slate-400 sm:block">$2.160.000 abiertos</span>
            </div>
            <div className="grid grid-cols-2 gap-3 bg-slate-50/60 p-4 sm:p-5 md:grid-cols-4">
              {COLUMNS.map((col, ci) => (
                <div key={col.stage} className={`rounded-2xl border border-slate-200/60 bg-slate-100/55 p-2.5 ${ci > 1 ? "hidden md:block" : ""}`}>
                  <div className="mb-2 flex items-center gap-1.5 px-1 text-xs font-semibold text-slate-700">
                    <span className={`h-2 w-2 rounded-full ${col.dot}`} />
                    {col.stage}
                    <span className="ml-auto rounded-full bg-surface px-1.5 text-[10px] font-semibold text-slate-500 ring-1 ring-slate-200/70">{col.cards.length}</span>
                  </div>
                  <div className="space-y-2">
                    {col.cards.map((card) => (
                      <div
                        key={card.title}
                        className={`rounded-xl border bg-surface p-2.5 text-left shadow-[var(--shadow-card)] ${card.tag ? "toast-in border-brand-300 ring-4 ring-brand-500/10" : "border-slate-200/70"}`}
                      >
                        <p className="truncate text-[13px] font-medium text-slate-900">{card.title}</p>
                        <p className="truncate text-[11px] text-slate-500">{card.meta}</p>
                        {card.tag && (
                          <span className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-brand-50 px-2 py-0.5 text-[10px] font-semibold text-brand-700 ring-1 ring-inset ring-brand-200">
                            {card.tag}
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
