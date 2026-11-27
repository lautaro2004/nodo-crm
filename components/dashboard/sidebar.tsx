"use client";

import Link, { useLinkStatus } from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

import { Logo } from "@/components/ui/logo";
import {
  HomeIcon,
  BuildingIcon,
  UsersIcon,
  TargetIcon,
  CheckSquareIcon,
  ActivityIcon,
  CalendarIcon,
  SettingsIcon,
  SearchIcon,
  UploadIcon,
  XIcon,
  BarChartIcon,
  BoxIcon,
  ZapIcon,
  WrenchIcon,
  SidebarIcon,
} from "@/components/ui/icons";
import { ModuleIcon } from "@/components/ui/module-icon";
import { applyStoredTheme } from "@/components/ui/theme-toggle";
import type { ModuleLabel } from "@/modules/workspace/module-config-shared";
import { hasRole, ROLE_LABELS, type Role } from "@/lib/permissions";
import { useAccess, useRole } from "@/components/dashboard/role-context";
import { canAdmin, type AdminPermission } from "@/lib/access";
import { CustomModuleIcon } from "@/components/custom-modules/custom-module-icon";

export interface CustomModuleNav {
  key: string;
  label: string;
  icon: string | null;
}

interface NavItem {
  href: string;
  label: string;
  icon: ReactNode;
  module?: string; // si está seteado, el item se oculta cuando el módulo no está activo
  minRole?: Role; // rol mínimo para verlo (ver lib/permissions.ts)
  adminPermission?: AdminPermission; // permiso administrativo de Nodo (lib/access.ts)
}

// Agrupado en secciones (pedido explícito de la fase de pulido UX: "el
// sidebar debe soportar crecimiento futuro") — antes era una lista plana
// sin jerarquía. Los grupos reflejan módulos que YA existen, ninguno se
// agrega para "completar el menú".
//
// El item de "Oportunidades" recibe su label/ícono como parámetro (Fase
// de módulos configurables): el Workspace puede llamarlo "Ventas",
// "Casos", "Proyectos", etc. — la URL /dashboard/oportunidades NUNCA
// cambia (Fase 5: "mantener URLs internas estables"), sólo el texto.
function buildNavGroups(opportunityLabel: ModuleLabel): { label: string | null; items: NavItem[] }[] {
  return [
    { label: null, items: [{ href: "/dashboard", label: "Inicio", icon: <HomeIcon /> }] },
    {
      label: "CRM",
      items: [
        { href: "/dashboard/empresas", label: "Empresas", icon: <BuildingIcon />, module: "companies" },
        { href: "/dashboard/contactos", label: "Contactos", icon: <UsersIcon />, module: "contacts" },
        { href: "/dashboard/leads", label: "Leads", icon: <TargetIcon />, module: "leads" },
        {
          href: "/dashboard/oportunidades",
          label: opportunityLabel.labelPlural,
          icon: <ModuleIcon icon={opportunityLabel.icon} />,
          module: "opportunities",
        },
      ],
    },
    {
      label: "Trabajo",
      items: [
        { href: "/dashboard/tareas", label: "Tareas", icon: <CheckSquareIcon />, module: "tasks" },
        { href: "/dashboard/calendario", label: "Calendario", icon: <CalendarIcon /> },
        { href: "/dashboard/actividades", label: "Actividad", icon: <ActivityIcon /> },
        { href: "/dashboard/informes", label: "Informes", icon: <BarChartIcon /> },
      ],
    },
    // Lo que hace a Nodo configurable — antes enterrado en Configuración.
    // Cada item solo lo ve quien tiene el permiso administrativo que lo
    // gestiona (un vendedor no ve opciones que no puede usar).
    {
      label: "Construir",
      items: [
        { href: "/dashboard/modulos", label: "Módulos", icon: <BoxIcon />, adminPermission: "fields" },
        { href: "/dashboard/automatizaciones", label: "Automatizaciones", icon: <ZapIcon />, adminPermission: "automations" },
        { href: "/dashboard/integraciones", label: "Integraciones", icon: <WrenchIcon /> },
      ],
    },
    {
      label: "Herramientas",
      items: [
        { href: "/dashboard/buscar", label: "Búsqueda", icon: <SearchIcon /> },
        { href: "/dashboard/importar", label: "Importar", icon: <UploadIcon />, adminPermission: "import" },
      ],
    },
  ];
}

function NavLink({ item, pathname, collapsed }: { item: NavItem; pathname: string; collapsed?: boolean }) {
  const active = item.href === "/dashboard" ? pathname === item.href : pathname.startsWith(item.href);
  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      title={collapsed ? item.label : undefined}
      className={`group relative flex h-9 items-center gap-3 rounded-[11px] px-2.5 text-[13.5px] font-medium transition-[background-color,color] duration-150 collapsed:justify-center collapsed:px-0 ${
        active ? "bg-brand-500/[0.09] text-slate-900" : "text-slate-600 hover:bg-slate-900/[0.045] hover:text-slate-900"
      }`}
    >
      <span
        className={`flex shrink-0 [&>svg]:h-[18px] [&>svg]:w-[18px] transition-colors ${active ? "text-brand-600" : "text-slate-400 group-hover:text-slate-600"}`}
      >
        {item.icon}
      </span>
      <span className="flex-1 truncate collapsed:hidden">{item.label}</span>
      <NavPending />
    </Link>
  );
}

// Indicador discreto mientras carga la sección elegida (aparece solo si la
// navegación tarda más de ~150 ms, así no parpadea en las instantáneas).
function NavPending() {
  const { pending } = useLinkStatus();
  return (
    <span
      aria-hidden
      className={`h-1.5 w-1.5 shrink-0 rounded-full bg-brand-500 transition-opacity duration-200 collapsed:absolute collapsed:right-1 collapsed:top-1 ${
        pending ? "animate-pulse opacity-100 delay-150" : "opacity-0"
      }`}
    />
  );
}

function SidebarContent({
  businessName,
  activeModules,
  opportunityLabel,
  customModules,
  onNavigate,
  collapsed = false,
  onToggleCollapsed,
}: {
  businessName: string;
  activeModules: string[];
  opportunityLabel: ModuleLabel;
  customModules: CustomModuleNav[];
  onNavigate?: () => void;
  collapsed?: boolean;
  onToggleCollapsed?: () => void;
}) {
  const pathname = usePathname();
  const role = useRole();
  const access = useAccess();
  const navGroups = buildNavGroups(opportunityLabel);
  // Módulos creados por el negocio (Productos, Citas…), después del núcleo
  // del CRM. La URL usa la key estable del módulo.
  if (customModules.length > 0) {
    navGroups.splice(2, 0, {
      label: "Módulos",
      items: customModules.map((m) => ({ href: `/dashboard/m/${m.key}`, label: m.label, icon: <CustomModuleIcon iconName={m.icon} /> })),
    });
  }

  return (
    <div className="flex h-full flex-col" onClick={onNavigate}>
      <div className="flex h-16 shrink-0 items-center px-4 collapsed:justify-center collapsed:px-0">
        <Link href="/dashboard" aria-label="Nodo — Inicio" className="rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500">
          <Logo collapsed={collapsed} />
        </Link>
      </div>

      <div className="shrink-0 px-3 pb-1 collapsed:px-2">
        <div
          title={collapsed ? businessName : undefined}
          className="flex items-center gap-2.5 rounded-[14px] border border-slate-200/70 bg-surface/70 px-2.5 py-2 collapsed:justify-center collapsed:border-transparent collapsed:bg-transparent collapsed:px-0"
        >
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[9px] bg-slate-900 text-xs font-semibold text-slate-50">
            {businessName.trim()[0]?.toUpperCase() ?? "·"}
          </span>
          <div className="min-w-0 collapsed:hidden">
            <p className="truncate text-[13px] font-semibold leading-tight text-slate-900">{businessName}</p>
            <p className="truncate text-[11px] leading-tight text-slate-500">{role === "owner" ? ROLE_LABELS[role] : access.roleName}</p>
          </div>
        </div>
      </div>

      <nav aria-label="Principal" className="flex-1 space-y-5 overflow-y-auto overflow-x-hidden px-3 py-4 collapsed:space-y-3 collapsed:px-2">
        {navGroups.map((group, i) => {
          const visibleItems = group.items.filter(
            (item) =>
              (!item.module || activeModules.includes(item.module)) &&
              (!item.minRole || hasRole(role, item.minRole)) &&
              (!item.adminPermission || canAdmin(access.policy, item.adminPermission))
          );
          if (visibleItems.length === 0) return null;
          return (
            <div key={group.label ?? `group-${i}`}>
              {group.label && (
                <>
                  <p className="mb-1.5 px-2.5 text-[10.5px] font-semibold uppercase tracking-[0.14em] text-slate-400 collapsed:hidden">{group.label}</p>
                  <div aria-hidden className="mx-auto mb-3 hidden h-px w-6 bg-slate-200 collapsed:block" />
                </>
              )}
              <div className="space-y-0.5">
                {visibleItems.map((item) => (
                  <NavLink key={item.href} item={item} pathname={pathname} collapsed={collapsed} />
                ))}
              </div>
            </div>
          );
        })}
      </nav>

      <div className="shrink-0 space-y-0.5 border-t border-slate-200/60 p-3 collapsed:px-2">
        <NavLink item={{ href: "/dashboard/configuracion", label: "Configuración", icon: <SettingsIcon /> }} pathname={pathname} collapsed={collapsed} />
        {onToggleCollapsed && (
          <button
            type="button"
            onClick={onToggleCollapsed}
            aria-label={collapsed ? "Expandir menú" : "Contraer menú"}
            title={collapsed ? "Expandir menú" : "Contraer menú"}
            className="group flex h-9 w-full items-center gap-3 rounded-[11px] px-2.5 text-[13.5px] font-medium text-slate-500 transition-colors hover:bg-slate-900/[0.045] hover:text-slate-900 collapsed:justify-center collapsed:px-0"
          >
            <SidebarIcon className="h-[18px] w-[18px] shrink-0 text-slate-400 group-hover:text-slate-600" />
            <span className="collapsed:hidden">Contraer</span>
          </button>
        )}
      </div>
    </div>
  );
}

// Escritorio (lg+): panel flotante de vidrio, contraíble a solo íconos.
// La preferencia es del dispositivo (localStorage "nodo-sidebar") y se
// aplica antes de pintar con el atributo data-sidebar en <html> (ver
// app/layout.tsx), así no hay salto al cargar. Mobile/tablet: drawer
// controlado desde Topbar (components/dashboard/mobile-nav.tsx).
export function Sidebar({
  businessName,
  activeModules,
  opportunityLabel,
  customModules,
}: {
  businessName: string;
  activeModules: string[];
  opportunityLabel: ModuleLabel;
  customModules: CustomModuleNav[];
}) {
  const [collapsed, setCollapsed] = useState(false);
  useEffect(() => {
    setCollapsed(document.documentElement.dataset.sidebar === "collapsed");
    // Si se llegó desde la web pública (siempre clara) sin recargar.
    applyStoredTheme();
  }, []);
  function toggle() {
    const next = !collapsed;
    setCollapsed(next);
    document.documentElement.dataset.sidebar = next ? "collapsed" : "open";
    try {
      localStorage.setItem("nodo-sidebar", next ? "collapsed" : "open");
    } catch {
      /* sin storage: vale para esta pestaña */
    }
  }
  return (
    <aside className="nodo-sidebar hidden w-[264px] shrink-0 p-3 pr-0 transition-[width] duration-300 ease-[var(--ease-out)] collapsed:w-[84px] lg:block">
      <div className="glass sticky top-3 h-[calc(100dvh-1.5rem)] overflow-hidden rounded-[22px]">
        <SidebarContent
          businessName={businessName}
          activeModules={activeModules}
          opportunityLabel={opportunityLabel}
          customModules={customModules}
          collapsed={collapsed}
          onToggleCollapsed={toggle}
        />
      </div>
    </aside>
  );
}

export function MobileSidebarDrawer({
  businessName,
  activeModules,
  opportunityLabel,
  customModules,
  open,
  onClose,
}: {
  businessName: string;
  activeModules: string[];
  opportunityLabel: ModuleLabel;
  customModules: CustomModuleNav[];
  open: boolean;
  onClose: () => void;
}) {
  // Se monta en <body>: el Topbar usa backdrop-filter, y un ancestro con
  // backdrop-filter pasa a ser el bloque contenedor de los hijos fixed (el
  // drawer quedaba encerrado dentro de los 64px de la barra).
  if (!open || typeof document === "undefined") return null;

  return createPortal(
    <div className="fixed inset-0 z-50 lg:hidden">
      <button aria-label="Cerrar menú" onClick={onClose} className="animate-overlay-in absolute inset-0 bg-ink/35 backdrop-blur-[3px]" />
      <div className="glass animate-sheet-in relative m-2 flex h-[calc(100%-1rem)] w-72 max-w-[85vw] flex-col rounded-[var(--radius-glass)]">
        <button
          type="button"
          aria-label="Cerrar menú"
          onClick={onClose}
          className="absolute right-3 top-4 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
        >
          <XIcon className="h-5 w-5" />
        </button>
        <SidebarContent
          businessName={businessName}
          activeModules={activeModules}
          opportunityLabel={opportunityLabel}
          customModules={customModules}
          onNavigate={onClose}
        />
      </div>
    </div>,
    document.body
  );
}
