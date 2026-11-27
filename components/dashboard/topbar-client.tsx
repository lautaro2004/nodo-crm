"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { ChevronRightIcon, PlusIcon, SearchIcon, BuildingIcon, UsersIcon, TargetIcon, CheckSquareIcon, CalendarIcon } from "@/components/ui/icons";
import { ModuleIcon } from "@/components/ui/module-icon";
import { useCanDo } from "@/components/dashboard/role-context";
import type { ModuleLabel } from "@/modules/workspace/module-config-shared";
import type { CustomModuleNav } from "@/components/dashboard/sidebar";

// ── Contexto de navegación ─────────────────────────────────────────────
// Sección actual (y "Nuevo"/"Detalle" cuando corresponde), derivada de la
// URL. Solo informativo: las páginas conservan su propio PageHeader.
const SECTION_LABELS: Record<string, string> = {
  empresas: "Empresas",
  contactos: "Contactos",
  leads: "Leads",
  tareas: "Tareas",
  calendario: "Calendario",
  actividades: "Actividad",
  informes: "Informes",
  modulos: "Módulos",
  automatizaciones: "Automatizaciones",
  integraciones: "Integraciones",
  buscar: "Búsqueda",
  importar: "Importar",
  configuracion: "Configuración",
};

export function TopbarContext({ opportunityLabel, customModules }: { opportunityLabel: ModuleLabel; customModules: CustomModuleNav[] }) {
  const pathname = usePathname();
  const parts = pathname.replace(/^\/dashboard\/?/, "").split("/").filter(Boolean);
  let section = "Inicio";
  let sectionHref = "/dashboard";
  let rest: string[] = [];
  if (parts[0] === "oportunidades") {
    section = opportunityLabel.labelPlural;
    sectionHref = "/dashboard/oportunidades";
    rest = parts.slice(1);
  } else if (parts[0] === "m" && parts[1]) {
    section = customModules.find((m) => m.key === parts[1])?.label ?? "Módulo";
    sectionHref = `/dashboard/m/${parts[1]}`;
    rest = parts.slice(2);
  } else if (parts[0]) {
    section = SECTION_LABELS[parts[0]] ?? parts[0];
    sectionHref = `/dashboard/${parts[0]}`;
    rest = parts.slice(1);
  }
  const sub = rest.length === 0 ? null : /^nuev[oa]$/.test(rest[0]) ? "Nuevo" : rest[rest.length - 1] === "editar" ? "Editar" : rest[0] && !/^[a-z-]+$/.test(rest[0]) ? "Detalle" : null;

  return (
    <nav aria-label="Ubicación" className="hidden min-w-0 items-center gap-1.5 text-sm md:flex">
      {sub ? (
        <>
          <Link href={sectionHref} className="truncate font-medium text-slate-500 transition-colors hover:text-slate-900">
            {section}
          </Link>
          <ChevronRightIcon className="h-3.5 w-3.5 shrink-0 text-slate-300" />
          <span className="truncate font-semibold text-slate-900">{sub}</span>
        </>
      ) : (
        <span className="truncate font-semibold text-slate-900">{section}</span>
      )}
    </nav>
  );
}

// ── Búsqueda global ───────────────────────────────────────────────────
// Lleva a la búsqueda existente (/dashboard/buscar). Atajo ⌘K / Ctrl+K.
export function SearchTrigger() {
  const router = useRouter();
  const [mac, setMac] = useState(false);
  useEffect(() => {
    setMac(/Mac|iPhone|iPad/.test(navigator.platform));
    function onKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        router.push("/dashboard/buscar");
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [router]);

  return (
    <Link
      href="/dashboard/buscar"
      aria-label="Buscar"
      className="group flex h-9 min-w-0 items-center gap-2 rounded-full border border-slate-200/80 bg-surface/70 px-3 text-sm text-slate-500 shadow-[var(--shadow-card)] transition-[border-color,color,background-color] hover:border-slate-300 hover:bg-surface hover:text-slate-800 sm:w-64 xl:w-80"
    >
      <SearchIcon className="h-4 w-4 shrink-0" />
      <span className="hidden flex-1 truncate sm:inline">Buscar en Nodo…</span>
      <kbd className="hidden rounded-md border border-slate-200 bg-slate-50 px-1.5 py-px font-sans text-[10.5px] font-medium text-slate-400 sm:inline">
        {mac ? "⌘" : "Ctrl"} K
      </kbd>
    </Link>
  );
}

// ── Acción rápida "Crear" ─────────────────────────────────────────────
// Atajos a los formularios de alta que YA existen, filtrados por módulo
// activo y permiso de creación (la página vuelve a validar).
export function QuickCreate({ activeModules, opportunityLabel }: { activeModules: string[]; opportunityLabel: ModuleLabel }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const canLead = useCanDo("lead", "create");
  const canContact = useCanDo("contact", "create");
  const canCompany = useCanDo("company", "create");
  const canOpp = useCanDo("opportunity", "create");
  const canTask = useCanDo("task", "create");

  useEffect(() => {
    if (!open) return;
    function onDoc(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const items = [
    { show: activeModules.includes("leads") && canLead, href: "/dashboard/leads/nuevo", label: "Lead", icon: <TargetIcon /> },
    { show: activeModules.includes("contacts") && canContact, href: "/dashboard/contactos/nueva", label: "Contacto", icon: <UsersIcon /> },
    { show: activeModules.includes("companies") && canCompany, href: "/dashboard/empresas/nueva", label: "Empresa", icon: <BuildingIcon /> },
    {
      show: activeModules.includes("opportunities") && canOpp,
      href: "/dashboard/oportunidades/nueva",
      label: opportunityLabel.labelSingular,
      icon: <ModuleIcon icon={opportunityLabel.icon} />,
    },
    { show: activeModules.includes("tasks") && canTask, href: "/dashboard/tareas/nueva", label: "Tarea", icon: <CheckSquareIcon /> },
    { show: true, href: "/dashboard/calendario/nuevo", label: "Evento", icon: <CalendarIcon /> },
  ].filter((i) => i.show);

  if (items.length === 0) return null;

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="inline-flex h-9 items-center gap-1.5 rounded-full bg-brand-500 pl-2.5 pr-3.5 text-sm font-medium text-white shadow-[var(--shadow-brand)] transition-[background-color,transform] hover:bg-brand-600 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-50 max-sm:w-9 max-sm:justify-center max-sm:px-0"
      >
        <PlusIcon className={`h-4 w-4 transition-transform duration-200 ${open ? "rotate-45" : ""}`} />
        <span className="hidden sm:inline">Crear</span>
      </button>
      {open && (
        <div role="menu" className="glass animate-pop-in absolute right-0 top-11 z-50 w-56 rounded-2xl p-1.5">
          <p className="px-2.5 pb-1 pt-1.5 text-[10.5px] font-semibold uppercase tracking-[0.12em] text-slate-400">Crear nuevo</p>
          {items.map((i) => (
            <Link
              key={i.href}
              role="menuitem"
              href={i.href}
              onClick={() => setOpen(false)}
              className="group flex h-9 items-center gap-2.5 rounded-xl px-2.5 text-sm text-slate-700 transition-colors hover:bg-slate-900/[0.05] hover:text-slate-900"
            >
              <span className="text-slate-400 transition-colors group-hover:text-brand-600 [&>svg]:h-4 [&>svg]:w-4">{i.icon}</span>
              {i.label}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
