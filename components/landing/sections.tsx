import Link from "next/link";
import type { ReactNode } from "react";

import { Logo, LogoMark } from "@/components/ui/logo";
import type { CrmPlanOption } from "@/modules/billing/plans";
import { CornerButton } from "@/components/landing/hero";
import {
  BarChartIcon,
  BoxIcon,
  CheckSquareIcon,
  KanbanIcon,
  TargetIcon,
  UploadIcon,
  UsersIcon,
  ZapIcon,
} from "@/components/ui/icons";

// Encabezado de sección: índice + etiqueta monoespaciada, titular display
// con remate en cobalto opcional (`accent`).
function SectionHeader({
  index,
  eyebrow,
  title,
  accent,
  text,
  align = "center",
  dark = false,
}: {
  index: string;
  eyebrow: string;
  title: ReactNode;
  accent?: ReactNode;
  text?: string;
  align?: "center" | "left";
  dark?: boolean;
}) {
  return (
    <div className={`reveal max-w-3xl ${align === "center" ? "mx-auto text-center" : ""}`}>
      <p className={`mono-label flex items-center gap-2 ${align === "center" ? "justify-center" : ""} ${dark ? "text-brand-300" : "text-brand-700"}`}>
        <span className={dark ? "text-white/40" : "text-slate-400"}>[{index}]</span>
        {eyebrow}
      </p>
      <h2 className={`display mt-4 text-balance text-[32px] font-bold leading-[1.06] sm:text-[44px] ${dark ? "text-white" : "text-slate-900"}`}>
        {title}
        {accent && (
          <>
            {" "}
            <span className={dark ? "text-brand-300" : "text-brand-gradient"}>{accent}</span>
          </>
        )}
      </h2>
      {text && <p className={`mt-5 text-base leading-relaxed sm:text-lg ${dark ? "text-white/60" : "text-slate-500"}`}>{text}</p>}
    </div>
  );
}

const SECTION = "relative px-4 py-20 sm:px-6 sm:py-28 lg:px-8";

// ── Problemas ─────────────────────────────────────────────────────────
const PAINS = [
  { title: "Clientes en un Excel que nadie actualiza", text: "Cada vendedor tiene su planilla y nunca está claro cuál es la versión buena." },
  { title: "Consultas que se pierden en WhatsApp", text: "Alguien preguntó precio hace una semana y nadie le volvió a escribir." },
  { title: "No sabés en qué está cada venta", text: "Para saber cuánto vas a cerrar este mes tenés que preguntarle a cada uno." },
];

export function LandingPains() {
  return (
    <section className={SECTION}>
      <SectionHeader index="01" eyebrow="¿Te suena?" title="Vender ya es difícil." accent="Ordenar las ventas no debería serlo." />
      <div className="mx-auto mt-14 grid max-w-6xl gap-px overflow-hidden rounded-[24px] border border-slate-200/80 bg-slate-200/80 md:grid-cols-3">
        {PAINS.map((p, i) => (
          <div key={p.title} className="reveal group bg-surface p-7 transition-colors duration-300 hover:bg-slate-50 sm:p-8">
            <p className="mono-label text-slate-400">0{i + 1}</p>
            <h3 className="display mt-8 text-xl font-bold leading-snug text-slate-900">{p.title}</h3>
            <p className="mt-3 text-sm leading-relaxed text-slate-500">{p.text}</p>
            <span aria-hidden className="mt-8 block h-px w-10 bg-red-400/70 transition-[width] duration-500 group-hover:w-20" />
          </div>
        ))}
      </div>
    </section>
  );
}

// ── Funciones ─────────────────────────────────────────────────────────
const FEATURES = [
  { icon: <KanbanIcon />, title: "Pipeline en Kanban o lista", text: "Arrastrá cada oportunidad de etapa. Filtros, columnas y vistas guardadas para cada uno del equipo." },
  { icon: <TargetIcon />, title: "Leads con seguimiento", text: "Estados con colores, último contacto y alertas cuando un lead lleva días sin respuesta." },
  { icon: <CheckSquareIcon />, title: "Tareas y recordatorios", text: "Llamadas, reuniones y pendientes asignados, con recordatorios y Google Calendar." },
  { icon: <ZapIcon />, title: "Automatizaciones", text: "Asigná leads nuevos por turnos, creá tareas al cambiar de estado y avisá cuando algo se estanca." },
  { icon: <BarChartIcon />, title: "Informes claros", text: "Embudo, ventas ganadas, rendimiento por vendedor y origen de los leads. Exportás todo a Excel." },
  { icon: <UsersIcon />, title: "Equipo con roles", text: "Invitá a tu equipo por email o link. Cada uno ve y hace lo que le corresponde según su rol." },
  { icon: <BoxIcon />, title: "Módulos a tu medida", text: "Productos, propiedades, citas o contratos: creá tus propios módulos con los campos que necesites." },
  { icon: <UploadIcon />, title: "Importá tu Excel", text: "Subí tu planilla, Nodo reconoce las columnas y crea los campos que falten. Sin duplicados." },
];

export function LandingFeatures() {
  return (
    <section id="producto" className={`${SECTION} scroll-mt-20`}>
      <div aria-hidden className="grid-guides pointer-events-none absolute inset-0 -z-10 mx-auto max-w-6xl opacity-60" />
      <SectionHeader
        index="02"
        eyebrow="Producto"
        title="Todo lo que necesita un equipo comercial,"
        accent="sin lo que no usa."
        text="Nodo arranca simple y crece con vos: configurás estados, etapas y campos para tu rubro en minutos."
      />
      <div className="mx-auto mt-14 grid max-w-6xl gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {FEATURES.map((f, i) => (
          <div
            key={f.title}
            className={`reveal group relative overflow-hidden rounded-[22px] border border-slate-200/70 bg-surface/80 p-6 shadow-[var(--shadow-card)] backdrop-blur-sm transition-[transform,box-shadow,border-color] duration-300 hover:-translate-y-1 hover:border-brand-200 hover:shadow-[var(--shadow-lift)] ${
              [0, 4, 6, 7].includes(i) ? "lg:col-span-2" : ""
            }`}
          >
            <div aria-hidden className="pointer-events-none absolute -right-16 -top-16 h-40 w-40 rounded-full bg-brand-500/0 blur-2xl transition-colors duration-500 group-hover:bg-brand-500/15" />
            <div className="flex items-center justify-between">
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-slate-900 text-white transition-colors duration-300 group-hover:bg-brand-500 [&>svg]:h-5 [&>svg]:w-5">
                {f.icon}
              </span>
              <span className="mono-label text-[10px] text-slate-300">{String(i + 1).padStart(2, "0")}</span>
            </div>
            <h3 className="display mt-6 text-[17px] font-bold text-slate-900">{f.title}</h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-500">{f.text}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

// ── Showcase: productos en oportunidades ──────────────────────────────
const ITEMS = [
  { name: "Taladro percutor 750W", code: "TAL-900", qty: 2, price: 125000, hue: "from-brand-300 to-brand-500" },
  { name: "Amoladora 115 mm", code: "AMO-115", qty: 1, price: 89000, hue: "from-teal-300 to-teal-600" },
  { name: "Set de mechas x20", code: "MEC-020", qty: 3, price: 18500, hue: "from-slate-300 to-slate-500" },
];
const money = (n: number) => `$${n.toLocaleString("es-AR")}`;

export function LandingModulesShowcase() {
  const total = ITEMS.reduce((s, i) => s + i.qty * i.price, 0);
  return (
    <section className={SECTION}>
      <div className="mx-auto grid max-w-6xl items-center gap-14 lg:grid-cols-2">
        <div>
          <SectionHeader index="03" eyebrow="Módulos propios" title="Tu catálogo," accent="adentro de cada venta." align="left" />
          <p className="reveal mt-5 text-base leading-relaxed text-slate-500 sm:text-lg">
            Armá un módulo de Productos con foto, código y precio, y sumalos a cada oportunidad. Si mañana cambia el precio de lista, las
            ventas que ya cotizaste no se tocan.
          </p>
          <ul className="mt-8 space-y-4 text-[15px] text-slate-700">
            {[
              "Plantillas listas: productos, citas, propiedades y contratos.",
              "Relacioná registros entre sí: una cita con su contacto, un contrato con su empresa.",
              "Fotos guardadas de forma privada y segura.",
              "Con un clic usás el total de los productos como valor de la oportunidad.",
            ].map((t) => (
              <li key={t} className="reveal flex gap-3">
                <span className="mt-1 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand-500 text-white" aria-hidden>
                  <svg viewBox="0 0 24 24" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                    <path d="m5 12.5 4.5 4.5L19 7.5" />
                  </svg>
                </span>
                {t}
              </li>
            ))}
          </ul>
        </div>

        <div className="reveal relative">
          <div aria-hidden className="absolute -inset-8 -z-10 rounded-full bg-[radial-gradient(circle,rgb(49_95_232/0.14),transparent_65%)] blur-2xl" />
          <div className="glass rounded-[24px] p-1.5">
            <div className="rounded-[18px] border border-slate-200/70 bg-surface p-5 sm:p-6">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <p className="display text-base font-bold text-slate-900">Obra Martínez</p>
                  <p className="text-xs text-slate-500">Oportunidad · Propuesta</p>
                </div>
                <span className="rounded-full bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-800 ring-1 ring-inset ring-amber-200">Abierta</span>
              </div>
              <p className="mono-label mb-2 text-[10px] text-slate-400">Productos</p>
              <ul className="divide-y divide-slate-100 rounded-2xl border border-slate-100">
                {ITEMS.map((i) => (
                  <li key={i.code} className="flex items-center gap-3 px-3.5 py-3">
                    <span className={`h-10 w-10 shrink-0 rounded-xl bg-gradient-to-br ${i.hue}`} aria-hidden />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] font-medium text-slate-900">{i.name}</p>
                      <p className="text-[11px] text-slate-500">
                        {i.code} · {i.qty} × {money(i.price)}
                      </p>
                    </div>
                    <span className="text-[13px] font-semibold tabular-nums text-slate-900">{money(i.qty * i.price)}</span>
                  </li>
                ))}
              </ul>
              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-slate-50 px-4 py-3 text-sm">
                <span className="text-slate-500">
                  Total <span className="display ml-1 text-base font-bold tabular-nums text-slate-900">{money(total)}</span>
                </span>
                <span className="rounded-full bg-brand-500 px-3 py-1 text-xs font-medium text-white shadow-[var(--shadow-brand)]">Usar total de productos</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

// ── Cómo funciona ─────────────────────────────────────────────────────
const STEPS = [
  { n: "1", title: "Creá tu cuenta y elegí tu rubro", text: "Nodo te propone estados, etapas y campos pensados para tu tipo de negocio. Todo se puede cambiar." },
  { n: "2", title: "Traé tus clientes", text: "Importá tu Excel o CSV, o conectá Elio para que las consultas de WhatsApp y los turnos entren solos." },
  { n: "3", title: "Sumá a tu equipo y vendé", text: "Invitá a tus vendedores, asigná leads y seguí cada oportunidad hasta cerrarla, con informes al día." },
];

export function LandingHowItWorks() {
  return (
    <section id="como-funciona" className={`${SECTION} scroll-mt-20`}>
      <SectionHeader index="04" eyebrow="Cómo funciona" title="Funcionando" accent="en una tarde." />
      <ol className="relative mx-auto mt-16 grid max-w-6xl gap-10 md:grid-cols-3 md:gap-6">
        <div aria-hidden className="absolute left-0 right-0 top-[22px] hidden h-px bg-gradient-to-r from-transparent via-slate-300 to-transparent md:block" />
        {STEPS.map((s) => (
          <li key={s.n} className="reveal relative">
            <span className="relative flex h-11 w-11 items-center justify-center rounded-full border border-slate-200 bg-surface font-mono text-sm font-semibold text-slate-900 shadow-[var(--shadow-card)]">
              0{s.n}
            </span>
            <h3 className="display mt-6 text-xl font-bold text-slate-900">{s.title}</h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-500">{s.text}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

// ── Con Elio ──────────────────────────────────────────────────────────
const FLOW = [
  { title: "Un cliente escribe", text: "Por WhatsApp o el sitio de tu negocio.", dot: "bg-emerald-400" },
  { title: "Elio responde", text: "El asistente atiende, agenda turnos y toma los datos.", dot: "bg-sky-400" },
  { title: "Nodo lo registra", text: "Aparece como lead, con su historial y su responsable.", dot: "bg-brand-400" },
  { title: "Tu equipo cierra", text: "Lo convierten en oportunidad y lo siguen hasta la venta.", dot: "bg-white/60" },
];

export function LandingNexo() {
  return (
    <section id="nexo" className="scroll-mt-20 px-3 py-10 sm:px-5 sm:py-16">
      <div className="relative mx-auto max-w-7xl overflow-hidden rounded-[32px] bg-[#0b0c0e] px-6 py-20 text-white sm:px-12 sm:py-28">
        <div aria-hidden className="pointer-events-none absolute left-1/2 top-0 h-[34rem] w-[60rem] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(closest-side,rgb(49_95_232/0.45),transparent)]" />
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,rgb(255_255_255/0.04)_1px,transparent_1px)] bg-[size:calc(100%/6)_100%]"
        />
        <div className="relative">
          <SectionHeader
            index="05"
            eyebrow="Nodo + Elio"
            title="De la consulta a la venta,"
            accent="sin copiar y pegar."
            text="Si ya usás Elio, cada conversación y cada turno llega a Nodo como lead. Misma cuenta, mismo equipo, y el dueño decide quién usa cada producto."
            dark
          />
          <ol className="mx-auto mt-14 grid max-w-6xl gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {FLOW.map((f, i) => (
              <li
                key={f.title}
                className="reveal group relative rounded-[22px] border border-white/10 bg-white/[0.04] p-6 backdrop-blur-xl transition-[background-color,border-color] duration-300 hover:border-brand-400/40 hover:bg-white/[0.07]"
              >
                <div className="flex items-center justify-between">
                  <span className="mono-label text-[10px] text-white/40">Paso 0{i + 1}</span>
                  <span className={`h-2 w-2 rounded-full ${f.dot}`} aria-hidden />
                </div>
                <h3 className="display mt-8 text-lg font-bold">{f.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-white/55">{f.text}</p>
                {i < FLOW.length - 1 && (
                  <span aria-hidden className="absolute -right-2 top-1/2 z-10 hidden h-px w-4 bg-white/25 lg:block" />
                )}
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}

// ── Planes ────────────────────────────────────────────────────────────
// Los planes y precios salen de la base (los administra el superadmin de
// Elio): la landing nunca muestra un precio o plan que no se pueda contratar.
// Sin planes cargados, muestra un aviso en vez de planes inventados.
function planMoney(amount: number, currency: string): string {
  try {
    return new Intl.NumberFormat("es-AR", { style: "currency", currency, maximumFractionDigits: 0 }).format(amount);
  } catch {
    return `${currency} ${amount}`;
  }
}

export function LandingPlans({ plans }: { plans: CrmPlanOption[] }) {
  const PLANS = plans.map((p, index) => ({
    name: p.name,
    highlight: plans.length > 1 ? index === 0 : true,
    price: p.monthlyPrice !== null ? planMoney(p.monthlyPrice, p.currency) : p.yearlyPrice !== null ? planMoney(p.yearlyPrice, p.currency) : null,
    period: p.monthlyPrice !== null ? "/ mes" : p.yearlyPrice !== null ? "/ año" : "",
    yearly: p.monthlyPrice !== null && p.yearlyPrice !== null ? `o ${planMoney(p.yearlyPrice, p.currency)} por año` : null,
    lines: [
      `${p.users} usuario${p.users === 1 ? "" : "s"} incluido${p.users === 1 ? "" : "s"}`,
      ...(p.description ? [p.description] : []),
      ...(p.includesNexo ? ["Incluye Elio (reservas, WhatsApp e IA)"] : []),
      ...(p.extraUserMonthlyPrice !== null ? [`Usuario extra: ${planMoney(p.extraUserMonthlyPrice, p.currency)} / mes`] : []),
      ...(p.trialDays ? [`${p.trialDays} días de prueba`] : []),
    ],
  }));

  return (
    <section id="planes" className={`${SECTION} scroll-mt-20`}>
      <SectionHeader
        index="06"
        eyebrow="Planes"
        title="Una suscripción"
        accent="para todo tu equipo."
        text="Elegí el plan que se ajusta a tu equipo. Creás tu cuenta, elegís el plan y pagás con Mercado Pago para empezar."
      />
      {PLANS.length === 0 && (
        <p className="mx-auto mt-10 max-w-xl text-center text-sm text-slate-500">
          Estamos terminando de publicar los planes. Escribinos a{" "}
          <a className="font-medium text-slate-900 underline" href="mailto:contacto@kodexa.ar">
            contacto@kodexa.ar
          </a>{" "}
          y te pasamos las opciones.
        </p>
      )}
      <div className={`mx-auto mt-14 grid gap-5 ${PLANS.length > 1 ? "max-w-4xl md:grid-cols-2" : "max-w-md"}`}>
        {PLANS.map((p) => (
          <div
            key={p.name}
            className={`reveal relative flex flex-col overflow-hidden rounded-[26px] p-7 transition-transform duration-300 hover:-translate-y-1 sm:p-8 ${
              p.highlight
                ? "bg-slate-900 text-white shadow-[0_40px_80px_-40px_rgb(31_60_156/0.7)]"
                : "border border-slate-200/80 bg-surface shadow-[var(--shadow-card)]"
            }`}
          >
            {p.highlight && (
              <div aria-hidden className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full bg-[radial-gradient(closest-side,rgb(49_95_232/0.6),transparent)]" />
            )}
            <div className="relative flex items-center gap-2.5">
              <LogoMark className="h-6 w-6" tone={p.highlight ? "white" : "brand"} />
              <h3 className={`display text-lg font-bold ${p.highlight ? "text-white" : "text-slate-900"}`}>{p.name}</h3>
              {p.highlight && <span className="mono-label ml-auto rounded-full bg-white/10 px-2.5 py-1 text-[10px] text-white ring-1 ring-inset ring-white/15">Recomendado</span>}
            </div>
            {p.price && (
              <p className="relative mt-8 flex items-baseline gap-1.5">
                <span className={`display text-[40px] font-extrabold leading-none tabular-nums ${p.highlight ? "text-white" : "text-slate-900"}`}>{p.price}</span>
                <span className={`text-sm ${p.highlight ? "text-white/50" : "text-slate-400"}`}>{p.period}</span>
              </p>
            )}
            {p.yearly && <p className={`relative mt-2 text-sm ${p.highlight ? "text-white/55" : "text-slate-500"}`}>{p.yearly}</p>}
            <ul className={`relative mt-7 flex-1 space-y-3 border-t pt-6 text-sm ${p.highlight ? "border-white/10 text-white/80" : "border-slate-100 text-slate-600"}`}>
              {p.lines.map((l) => (
                <li key={l} className="flex gap-2.5">
                  <span className={p.highlight ? "text-brand-300" : "text-brand-500"} aria-hidden>
                    ✓
                  </span>
                  {l}
                </li>
              ))}
            </ul>
            <Link
              href="/registro"
              className={`mono-label relative mt-8 inline-flex h-12 items-center justify-center rounded-xl text-[12px] transition-[background-color,border-color,transform] active:scale-[0.98] ${
                p.highlight ? "bg-brand-500 text-white hover:bg-brand-400" : "border border-slate-200 bg-surface text-slate-900 hover:border-slate-900"
              }`}
            >
              Elegir este plan
            </Link>
          </div>
        ))}
      </div>
    </section>
  );
}

// ── Preguntas frecuentes ──────────────────────────────────────────────
const FAQS = [
  { q: "¿Necesito tener Elio para usar Nodo?", a: "No. Nodo funciona solo. Si además usás Elio, las consultas y turnos entran como leads sin que hagas nada." },
  { q: "¿Cómo se conecta WhatsApp?", a: "A través de Elio. Elio atiende tu WhatsApp, responde y agenda turnos, y cada conversación llega a Nodo como lead con sus datos, listo para que tu equipo le haga el seguimiento." },
  { q: "¿Puedo traer mis clientes desde Excel?", a: "Sí. Subís un .xlsx o .csv, Nodo reconoce las columnas, te deja crear los campos que falten y evita duplicados por email o teléfono." },
  { q: "¿Mis vendedores ven todo?", a: "Vos decidís. Hay roles de dueño, administrador y miembro: los miembros trabajan sus leads y oportunidades, y la configuración queda para el dueño y los administradores." },
  { q: "¿Mis datos están separados de los de otras empresas?", a: "Sí. Cada empresa tiene su espacio aislado, y las imágenes se guardan de forma privada con enlaces temporales." },
  { q: "¿Lo puedo adaptar a mi rubro?", a: "Sí. Cambiás estados, etapas, nombres de módulos y campos, y podés crear módulos propios como productos, propiedades o citas." },
];

export function LandingFaq() {
  return (
    <section className={SECTION}>
      <div className="mx-auto grid max-w-6xl gap-12 lg:grid-cols-[0.8fr_1.2fr]">
        <SectionHeader index="07" eyebrow="Preguntas frecuentes" title="Lo que suelen" accent="preguntarnos." align="left" />
        <div className="reveal divide-y divide-slate-200/80 border-y border-slate-200/80">
          {FAQS.map((f) => (
            <details key={f.q} className="group py-5 [&_summary::-webkit-details-marker]:hidden">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-6 text-[17px] font-medium text-slate-900 transition-colors hover:text-brand-700">
                {f.q}
                <span
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-slate-200 text-slate-500 transition-[transform,background-color,color,border-color] duration-300 group-open:rotate-45 group-open:border-slate-900 group-open:bg-slate-900 group-open:text-white"
                  aria-hidden
                >
                  +
                </span>
              </summary>
              <p className="mt-3 max-w-2xl pr-12 text-[15px] leading-relaxed text-slate-500">{f.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

// ── CTA + footer ──────────────────────────────────────────────────────
export function LandingCta() {
  return (
    <section className="px-4 pb-20 pt-8 sm:px-6 sm:pb-28 lg:px-8">
      <div className="reveal relative mx-auto max-w-6xl overflow-hidden rounded-[32px] border border-slate-200/80 bg-surface px-6 py-16 text-center shadow-[var(--shadow-lift)] sm:py-20">
        <div aria-hidden className="grid-guides pointer-events-none absolute inset-0" />
        <div aria-hidden className="pointer-events-none absolute -bottom-40 left-1/2 h-80 w-[46rem] -translate-x-1/2 rounded-full bg-[radial-gradient(closest-side,rgb(49_95_232/0.22),transparent)]" />
        <div className="relative">
          <LogoMark className="mx-auto h-14 w-14" />
          <h2 className="display mx-auto mt-8 max-w-2xl text-balance text-[34px] font-bold leading-[1.05] text-slate-900 sm:text-[52px]">
            Ordená tus ventas <span className="text-brand-gradient">desde hoy.</span>
          </h2>
          <p className="mx-auto mt-5 max-w-lg text-base leading-relaxed text-slate-500 sm:text-lg">
            Creá tu cuenta, importá tus clientes y sumá a tu equipo. Si ya tenés cuenta de Elio, entrás con la misma.
          </p>
          <div className="mt-10 flex flex-col items-center justify-center gap-5 sm:flex-row">
            <CornerButton href="/registro">
              Crear mi cuenta <span aria-hidden>→</span>
            </CornerButton>
            <Link href="/login" className="mono-label text-slate-500 underline-offset-4 transition-colors hover:text-slate-900 hover:underline">
              Ya tengo cuenta
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

export function LandingFooter() {
  return (
    <footer className="border-t border-slate-200/70 px-4 py-12 sm:px-6 lg:px-8">
      <div className="mx-auto flex max-w-6xl flex-col gap-8 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <Logo />
          <p className="mt-4 max-w-xs text-sm text-slate-500">
            El CRM de{" "}
            <a href="https://kodexa.ar" className="font-medium text-slate-800 hover:text-brand-700">
              Kodexa
            </a>
            . Leads, contactos, oportunidades y tu equipo en un solo lugar.
          </p>
        </div>
        <div className="flex flex-col gap-3 sm:items-end">
          <nav aria-label="Legales" className="mono-label flex gap-6 text-[10.5px] text-slate-500">
            <Link href="/privacidad" className="transition-colors hover:text-slate-900">
              Privacidad
            </Link>
            <Link href="/eliminacion-de-datos" className="transition-colors hover:text-slate-900">
              Eliminación de datos
            </Link>
          </nav>
          <p className="mono-label text-[10.5px] text-slate-400">© {new Date().getFullYear()} Kodexa</p>
        </div>
      </div>
    </footer>
  );
}
