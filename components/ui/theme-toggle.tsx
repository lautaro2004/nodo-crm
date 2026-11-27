"use client";

import { useEffect, useState } from "react";

import { MonitorIcon, MoonIcon, SunIcon } from "@/components/ui/icons";

// Tema de la interfaz: Claro / Oscuro / Sistema. Preferencia del
// dispositivo (localStorage "nodo-theme"), no de la cuenta: no toca la
// base ni la API. El script de app/layout.tsx aplica la clase `dark`
// antes de pintar; este control solo la cambia en caliente.
export type ThemePref = "light" | "dark" | "system";
const KEY = "nodo-theme";

function apply(pref: ThemePref) {
  const dark = pref === "dark" || (pref === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  const root = document.documentElement;
  // Sin transiciones durante el cambio: evita que cada borde/fondo anime.
  root.classList.add("theme-switching");
  root.classList.toggle("dark", dark);
  window.setTimeout(() => root.classList.remove("theme-switching"), 60);
}

/** Reaplica la preferencia guardada (al volver de la web pública, que va siempre en claro). */
export function applyStoredTheme() {
  apply(read());
}

function read(): ThemePref {
  try {
    const v = localStorage.getItem(KEY);
    return v === "light" || v === "dark" ? v : "system";
  } catch {
    return "system";
  }
}

export function useThemePref(): [ThemePref, (p: ThemePref) => void] {
  const [pref, setPref] = useState<ThemePref>("system");
  useEffect(() => {
    setPref(read());
  }, []);
  // Con "Sistema", seguir los cambios del sistema operativo en vivo.
  useEffect(() => {
    if (pref !== "system") return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const on = () => apply("system");
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, [pref]);
  function set(p: ThemePref) {
    setPref(p);
    try {
      localStorage.setItem(KEY, p);
    } catch {
      /* modo privado: se aplica igual en esta pestaña */
    }
    apply(p);
  }
  return [pref, set];
}

const OPTIONS: { value: ThemePref; label: string; Icon: typeof SunIcon }[] = [
  { value: "light", label: "Claro", Icon: SunIcon },
  { value: "dark", label: "Oscuro", Icon: MoonIcon },
  { value: "system", label: "Sistema", Icon: MonitorIcon },
];

export function ThemeToggle() {
  const [pref, setPref] = useThemePref();
  return (
    <div role="radiogroup" aria-label="Tema" className="grid grid-cols-3 gap-0.5 rounded-xl bg-slate-100 p-0.5">
      {OPTIONS.map(({ value, label, Icon }) => {
        const on = pref === value;
        return (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => setPref(value)}
            className={`flex h-8 items-center justify-center gap-1.5 rounded-[10px] text-xs font-medium transition-[background-color,color,box-shadow] ${
              on ? "bg-surface text-slate-900 shadow-[var(--shadow-card),0_0_0_1px_var(--glass-edge)]" : "text-slate-500 hover:text-slate-800"
            }`}
          >
            <Icon className="h-3.5 w-3.5" />
            {label}
          </button>
        );
      })}
    </div>
  );
}
