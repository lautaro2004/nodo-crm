"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";

import { signOut, useSession } from "@/lib/auth/auth-client";
import { Spinner } from "@/components/ui/primitives";
import { LogOutIcon, SettingsIcon } from "@/components/ui/icons";
import { ThemeToggle } from "@/components/ui/theme-toggle";

// Menú de la cuenta: identidad, tema de la interfaz, configuración y
// cierre de sesión (mismo flujo de signOut de siempre).
export function UserMenu() {
  const { data } = useSession();
  const [open, setOpen] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const email = data?.user.email ?? "";
  const name = data?.user.name?.trim() || "";
  const initial = (name || email)[0]?.toUpperCase() ?? "?";

  useEffect(() => {
    if (!open) return;
    function onDoc(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    }
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  async function handleSignOut() {
    if (leaving) return;
    setLeaving(true);
    setFailed(false);
    try {
      const res = await signOut();
      if (res?.error) throw new Error(res.error.message);
      // Navegación completa: descarta todo el estado en memoria de la sesión.
      window.location.assign("/login");
    } catch {
      setLeaving(false);
      setFailed(true);
    }
  }

  return (
    <div ref={ref} className="relative">
      <button
        ref={buttonRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Cuenta"
        onClick={() => setOpen((o) => !o)}
        className="flex h-9 items-center gap-2 rounded-full p-0.5 pr-0.5 transition-[background-color,transform] hover:bg-slate-900/[0.05] active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 md:pr-3"
      >
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-900 text-xs font-semibold text-slate-50 ring-2 ring-surface">{initial}</span>
        <span className="hidden max-w-40 truncate text-sm font-medium text-slate-700 md:inline">{name || email}</span>
      </button>

      {open && (
        <div role="menu" className="glass animate-pop-in absolute right-0 top-11 z-50 w-72 max-w-[calc(100vw-2rem)] rounded-2xl p-2">
          <div className="flex items-center gap-3 px-2 pb-3 pt-2">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-slate-900 text-sm font-semibold text-slate-50">{initial}</span>
            <div className="min-w-0">
              {name && <p className="truncate text-sm font-semibold text-slate-900">{name}</p>}
              <p className="truncate text-xs text-slate-500">{email}</p>
            </div>
          </div>
          <div className="px-2 pb-2">
            <p className="mb-1.5 text-[10.5px] font-semibold uppercase tracking-[0.12em] text-slate-400">Apariencia</p>
            <ThemeToggle />
          </div>
          <div className="my-1 h-px bg-slate-200/70" />
          <Link
            role="menuitem"
            href="/dashboard/configuracion"
            onClick={() => setOpen(false)}
            className="flex h-9 items-center gap-2.5 rounded-xl px-2 text-sm text-slate-700 hover:bg-slate-900/[0.05] hover:text-slate-900"
          >
            <SettingsIcon className="h-4 w-4 text-slate-400" />
            Configuración
          </Link>
          <button
            role="menuitem"
            type="button"
            onClick={handleSignOut}
            disabled={leaving}
            aria-busy={leaving || undefined}
            className="flex h-9 w-full items-center gap-2.5 rounded-xl px-2 text-left text-sm text-slate-700 hover:bg-slate-900/[0.05] hover:text-slate-900 disabled:opacity-70"
          >
            {leaving ? <Spinner className="h-4 w-4 text-slate-400" /> : <LogOutIcon className="h-4 w-4 text-slate-400" />}
            {leaving ? "Cerrando sesión…" : "Cerrar sesión"}
          </button>
          {failed && (
            <p role="alert" className="px-2 pb-1 pt-1 text-xs text-red-600">
              No se pudo cerrar la sesión. Probá de nuevo.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
