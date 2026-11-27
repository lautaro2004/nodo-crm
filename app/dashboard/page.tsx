import Link from "next/link";

import { resolveWorkspaceContext } from "@/lib/workspace";
import { getDashboardMetrics, getPipelineSummary, STALLED_DAYS } from "@/modules/dashboard/service";
import { StatusDot } from "@/components/status/status-badge";
import { resolveStatusColor } from "@/lib/status-colors";
import { listRecentActivities } from "@/modules/activities/service";
import { listWorkspaceMembers } from "@/modules/business/members";
import { StatCard, Card } from "@/components/ui/primitives";
import { listUpcomingEvents } from "@/modules/calendar/service";
import { addDaysKey, dayKey, timeLabel } from "@/lib/calendar-dates";
import { CALENDAR_EVENT_TYPE_LABELS } from "@/lib/labels";
import { ActivityFeed } from "@/components/activities/activity-feed";
import { getModuleLabel } from "@/modules/workspace/module-config";
import {
  AlertTriangleIcon,
  ArrowUpRightIcon,
  BuildingIcon,
  CalendarIcon,
  CheckSquareIcon,
  ClockIcon,
  TargetIcon,
  UsersIcon,
  ZapIcon,
} from "@/components/ui/icons";

// Inicio de Nodo. Jerarquía (de más a menos importante):
// 1. Pipeline abierto (monto y cantidad por etapa) + "Foco de hoy"
//    (tareas de hoy, vencidas y oportunidades sin movimiento).
// 2. Volumen del CRM (leads, oportunidades, empresas, contactos, Nexo).
// 3. Agenda próxima, equipo y actividad reciente.
// Solo datos reales del negocio: sin tendencias ni comparaciones que no
// existan en el modelo.
const money = (n: number) => `$${Math.round(n).toLocaleString("es-AR")}`;

function greeting(date: Date) {
  const h = Number(new Intl.DateTimeFormat("es-AR", { hour: "numeric", hour12: false, timeZone: "America/Argentina/Buenos_Aires" }).format(date));
  return h < 6 ? "Buenas noches" : h < 13 ? "Buen día" : h < 20 ? "Buenas tardes" : "Buenas noches";
}

function SectionHead({ title, href, linkLabel }: { title: string; href?: string; linkLabel?: string }) {
  return (
    <div className="mb-3 flex items-center justify-between gap-2">
      <h2 className="display text-[15px] font-bold text-slate-900">{title}</h2>
      {href && (
        <Link href={href} className="group inline-flex items-center gap-1 text-xs font-medium text-brand-700 transition-colors hover:text-brand-800">
          {linkLabel}
          <ArrowUpRightIcon className="h-3.5 w-3.5 transition-transform duration-200 group-hover:-translate-y-px group-hover:translate-x-px" />
        </Link>
      )}
    </div>
  );
}

export default async function DashboardHomePage() {
  const ctx = await resolveWorkspaceContext();
  if (ctx.status !== "ok") return null; // el layout ya redirige antes de llegar acá

  const [metrics, recentActivity, members, pipelineSummary, upcoming, moduleLabel] = await Promise.all([
    getDashboardMetrics(ctx.businessId),
    listRecentActivities(ctx.businessId, 10),
    listWorkspaceMembers(ctx.businessId),
    getPipelineSummary(ctx.businessId),
    listUpcomingEvents(ctx.businessId, { limit: 8 }),
    getModuleLabel(ctx.businessId, "opportunity"),
  ]);
  const now = new Date();
  const todayKey = dayKey(now);
  const tomorrowKey = addDaysKey(todayKey, 1);
  const dayLabel = (key: string) => (key === todayKey ? "Hoy" : key === tomorrowKey ? "Mañana" : key.split("-").reverse().slice(0, 2).join("/"));
  const upcomingByDay = new Map<string, typeof upcoming>();
  for (const e of upcoming) upcomingByDay.set(dayKey(e.startsAt), [...(upcomingByDay.get(dayKey(e.startsAt)) ?? []), e]);
  const memberNameById = new Map(members.map((m) => [m.userId, m.name || m.email]));
  const me = members.find((m) => m.userId === ctx.userId);
  const firstName = me?.name?.trim().split(/\s+/)[0];
  const dateLine = new Intl.DateTimeFormat("es-AR", { weekday: "long", day: "numeric", month: "long", timeZone: "America/Argentina/Buenos_Aires" }).format(now);

  const stages = pipelineSummary?.stages ?? [];
  const pipelineCount = stages.reduce((n, s) => n + s.count, 0);
  const pipelineAmount = stages.reduce((n, s) => n + s.amount, 0);
  const oppPlural = moduleLabel.labelPlural;

  const focus = [
    { label: "Tareas para hoy", value: metrics.dueTodayTasksCount, href: "/dashboard/tareas", icon: <CheckSquareIcon />, tone: "brand" as const },
    { label: "Tareas vencidas", value: metrics.overdueTasksCount, href: "/dashboard/tareas", icon: <AlertTriangleIcon />, tone: "danger" as const },
    {
      label: `${oppPlural} sin movimiento`,
      hint: `Más de ${STALLED_DAYS} días`,
      value: metrics.stalledOpportunitiesCount,
      href: "/dashboard/oportunidades?display=list&stalled=1",
      icon: <ClockIcon />,
      tone: "danger" as const,
    },
  ];

  return (
    <div className="stagger space-y-6 lg:space-y-8">
      {/* Encabezado */}
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[13px] font-medium capitalize text-slate-500">{dateLine}</p>
          <h1 className="display mt-1 text-[30px] font-bold leading-[1.05] text-slate-900 sm:text-[36px]">
            {greeting(now)}
            {firstName ? `, ${firstName}` : ""}.
          </h1>
          <p className="mt-2 text-sm text-slate-500">Lo que necesita tu atención hoy en {pipelineSummary ? "tu pipeline y tu agenda" : "tu CRM"}.</p>
        </div>
      </header>

      {/* Nivel 1: pipeline + foco de hoy */}
      <section className="grid gap-4 lg:grid-cols-12 lg:gap-5">
        <Card className="relative overflow-hidden p-5 sm:p-7 lg:col-span-8">
          <div aria-hidden className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full bg-brand-500/[0.07] blur-3xl" />
          {pipelineSummary && stages.length > 0 ? (
            <>
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-[13px] font-medium text-slate-500">
                    Pipeline abierto · <span className="text-slate-700">{pipelineSummary.pipelineName}</span>
                  </p>
                  <p className="display mt-2 text-[40px] font-extrabold leading-none tabular-nums text-slate-900 sm:text-[52px]">{money(pipelineAmount)}</p>
                  <p className="mt-2 text-sm text-slate-500">
                    <span className="font-semibold tabular-nums text-slate-900">{pipelineCount}</span> {pipelineCount === 1 ? moduleLabel.labelSingular.toLowerCase() + " abierta" : oppPlural.toLowerCase() + " abiertas"} en {stages.length}{" "}
                    {stages.length === 1 ? "etapa" : "etapas"}
                  </p>
                </div>
                <Link
                  href={`/dashboard/oportunidades?pipelineId=${pipelineSummary.pipelineId}`}
                  className="inline-flex h-9 items-center gap-1.5 rounded-full border border-slate-200 bg-surface px-3.5 text-sm font-medium text-slate-700 shadow-[var(--shadow-card)] transition-colors hover:border-slate-300 hover:text-slate-900"
                >
                  Ver tablero
                  <ArrowUpRightIcon className="h-3.5 w-3.5" />
                </Link>
              </div>

              <div className="mt-6 flex h-2.5 gap-1 overflow-hidden rounded-full" aria-hidden>
                {pipelineCount > 0 ? (
                  stages.map((s) =>
                    s.count > 0 ? <div key={s.id} className={`${resolveStatusColor(s.color).bar} rounded-full`} style={{ width: `${(s.count / pipelineCount) * 100}%` }} /> : null
                  )
                ) : (
                  <div className="w-full rounded-full bg-slate-100" />
                )}
              </div>

              <ul className="mt-5 grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-3 xl:grid-cols-5">
                {stages.map((s) => (
                  <li key={s.id} className="min-w-0">
                    <p className="flex items-center gap-1.5 truncate text-xs text-slate-500">
                      <StatusDot color={s.color} />
                      <span className="truncate">{s.label}</span>
                    </p>
                    <p className="display mt-1 text-xl font-bold tabular-nums text-slate-900">{s.count}</p>
                    {s.amount > 0 && <p className="truncate text-xs tabular-nums text-slate-500">{money(s.amount)}</p>}
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <div className="flex h-full flex-col justify-center">
              <p className="text-[13px] font-medium text-slate-500">{oppPlural} abiertas</p>
              <p className="display mt-2 text-[52px] font-extrabold leading-none tabular-nums text-slate-900">{metrics.openOpportunitiesCount}</p>
              <p className="mt-3 text-sm text-slate-500">Todavía no hay un pipeline configurado.</p>
              <Link href="/dashboard/oportunidades" className="mt-4 inline-flex text-sm font-medium text-brand-700 hover:underline">
                Ir a {oppPlural.toLowerCase()}
              </Link>
            </div>
          )}
        </Card>

        <Card className="flex flex-col p-2 lg:col-span-4">
          <p className="px-4 pb-1 pt-4 display text-[15px] font-bold text-slate-900">Foco de hoy</p>
          <ul className="flex flex-1 flex-col">
            {focus.map((f) => {
              const alert = f.tone === "danger" && f.value > 0;
              return (
                <li key={f.label} className="flex-1">
                  <Link
                    href={f.href}
                    className="group flex h-full items-center gap-3 rounded-2xl px-4 py-3 transition-colors hover:bg-slate-900/[0.035]"
                  >
                    <span
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl [&>svg]:h-[18px] [&>svg]:w-[18px] ${
                        alert ? "bg-red-50 text-red-600" : f.tone === "brand" ? "bg-brand-50 text-brand-600" : "bg-slate-100 text-slate-500"
                      }`}
                    >
                      {f.icon}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-slate-800">{f.label}</span>
                      {f.hint && <span className="block text-xs text-slate-500">{f.hint}</span>}
                    </span>
                    <span className={`display text-[26px] font-bold tabular-nums ${alert ? "text-red-600" : "text-slate-900"}`}>{f.value}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </Card>
      </section>

      {/* Nivel 2: volumen del CRM */}
      <section className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-5">
        <StatCard size="sm" label="Leads abiertos" value={metrics.openLeadsCount} href="/dashboard/leads" icon={<TargetIcon />} />
        <StatCard size="sm" label={`${oppPlural} abiertas`} value={metrics.openOpportunitiesCount} href="/dashboard/oportunidades" icon={<ArrowUpRightIcon />} />
        <StatCard size="sm" label="Tareas pendientes" value={metrics.pendingTasksCount} href="/dashboard/tareas" icon={<CheckSquareIcon />} />
        <StatCard size="sm" label="Empresas / Clientes" value={metrics.companiesCount} href="/dashboard/empresas" icon={<BuildingIcon />} />
        <StatCard size="sm" label="Leads desde Nexo" value={metrics.leadsFromNexoCount} href="/dashboard/leads" icon={<ZapIcon />} />
      </section>

      {/* Nivel 3: agenda, equipo y actividad */}
      <section className="grid gap-4 lg:grid-cols-12 lg:gap-5">
        <div className="space-y-4 lg:col-span-5 lg:space-y-5">
          <div>
            <SectionHead title="Próximas actividades" href="/dashboard/calendario" linkLabel="Calendario" />
            <Card className="p-2">
              {upcoming.length === 0 ? (
                <div className="flex flex-col items-center px-4 py-8 text-center">
                  <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
                    <CalendarIcon className="h-5 w-5" />
                  </span>
                  <p className="mt-3 text-sm text-slate-500">No hay actividades programadas.</p>
                  <Link href="/dashboard/calendario/nuevo" className="mt-2 text-sm font-medium text-brand-700 hover:underline">
                    Programar una
                  </Link>
                </div>
              ) : (
                <div className="space-y-1">
                  {Array.from(upcomingByDay.entries()).map(([key, items]) => (
                    <div key={key}>
                      <p className="px-3 pb-1 pt-2.5 text-[10.5px] font-semibold uppercase tracking-[0.12em] text-slate-400">{dayLabel(key)}</p>
                      <ul>
                        {items.map((e) => (
                          <li key={e.id}>
                            <Link href={`/dashboard/calendario/${e.id}`} className="flex items-center gap-3 rounded-xl px-3 py-2 transition-colors hover:bg-slate-900/[0.035]">
                              <span className="w-12 shrink-0 text-sm font-semibold tabular-nums text-slate-900">{timeLabel(e.startsAt)}</span>
                              <span aria-hidden className={`h-8 w-[3px] shrink-0 rounded-full ${key === todayKey ? "bg-brand-500" : "bg-slate-200"}`} />
                              <span className="min-w-0">
                                <span className="block truncate text-sm text-slate-800">{e.title}</span>
                                <span className="block text-xs text-slate-500">{CALENDAR_EVENT_TYPE_LABELS[e.type] ?? e.type}</span>
                              </span>
                            </Link>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>

          <div>
            <SectionHead title="Equipo" href="/dashboard/configuracion/equipo" linkLabel="Gestionar" />
            <Card className="p-5">
              <div className="flex items-center justify-between gap-3">
                <div className="flex -space-x-2">
                  {members.slice(0, 6).map((m) => (
                    <span
                      key={m.userId}
                      title={m.name || m.email}
                      className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-900 text-xs font-semibold text-slate-50 ring-2 ring-surface"
                    >
                      {(m.name || m.email)[0]?.toUpperCase()}
                    </span>
                  ))}
                  {members.length > 6 && (
                    <span className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-100 text-xs font-semibold text-slate-600 ring-2 ring-surface">+{members.length - 6}</span>
                  )}
                </div>
                <p className="text-sm text-slate-500">
                  <span className="font-semibold tabular-nums text-slate-900">{members.length}</span> {members.length === 1 ? "persona" : "personas"} con acceso
                </p>
              </div>
              <p className="mt-3 flex items-center gap-1.5 text-xs text-slate-500">
                <UsersIcon className="h-3.5 w-3.5" />
                {metrics.contactsCount} contactos · {metrics.companiesCount} empresas en el CRM
              </p>
            </Card>
          </div>
        </div>

        <div className="lg:col-span-7">
          <SectionHead title="Actividad reciente" href="/dashboard/actividades" linkLabel="Ver toda" />
          <Card className="p-5 sm:p-6">
            {recentActivity.length === 0 ? (
              <p className="py-6 text-center text-sm text-slate-500">Todavía no hay actividad registrada.</p>
            ) : (
              <ActivityFeed activities={recentActivity} memberNameById={memberNameById} showRelatedLink />
            )}
          </Card>
        </div>
      </section>
    </div>
  );
}
