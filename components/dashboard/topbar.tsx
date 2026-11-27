import { UserMenu } from "@/components/dashboard/user-menu";
import { MobileNav } from "@/components/dashboard/mobile-nav";
import { NotificationBell } from "@/components/dashboard/notification-bell";
import { HelpButton } from "@/components/support/help-button";
import { QuickCreate, SearchTrigger, TopbarContext } from "@/components/dashboard/topbar-client";
import type { ModuleLabel } from "@/modules/workspace/module-config-shared";
import type { CustomModuleNav } from "@/components/dashboard/sidebar";

// Barra superior: vidrio discreto, contexto de navegación a la izquierda;
// búsqueda global (⌘K), acción rápida "Crear", ayuda, notificaciones y
// cuenta a la derecha.
export function Topbar({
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
  return (
    <header className="glass-bar sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-slate-200/50 px-4 sm:px-6 lg:border-transparent lg:px-8 2xl:px-10">
      <div className="flex min-w-0 items-center gap-2">
        <MobileNav businessName={businessName} activeModules={activeModules} opportunityLabel={opportunityLabel} customModules={customModules} />
        <TopbarContext opportunityLabel={opportunityLabel} customModules={customModules} />
      </div>
      <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
        <SearchTrigger />
        <QuickCreate activeModules={activeModules} opportunityLabel={opportunityLabel} />
        <div className="mx-0.5 hidden h-5 w-px bg-slate-200 sm:block" />
        <HelpButton />
        <NotificationBell />
        <UserMenu />
      </div>
    </header>
  );
}
