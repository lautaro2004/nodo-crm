"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { Logo } from "@/components/ui/logo";
import { MenuIcon, XIcon } from "@/components/ui/icons";

const LINKS = [
  { href: "#producto", label: "Producto" },
  { href: "#como-funciona", label: "Cómo funciona" },
  { href: "#nexo", label: "Con Elio" },
  { href: "#planes", label: "Planes" },
];

// Navegación flotante de vidrio: se despega del borde y gana sombra al
// hacer scroll. Links en etiqueta monoespaciada (lenguaje Kodexa).
export function LandingNavbar() {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 8);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);

  return (
    <header className="sticky top-0 z-50 px-3 pt-3 sm:px-5">
      <div
        className={`mx-auto max-w-6xl rounded-2xl transition-[background-color,box-shadow,border-color] duration-300 ${
          scrolled || open ? "glass" : "border border-transparent"
        }`}
      >
        <div className="flex h-14 items-center justify-between px-3 sm:px-4">
          <Link href="/" aria-label="Nodo, inicio" className="rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500">
            <Logo showTagline={false} />
          </Link>
          <nav aria-label="Secciones" className="hidden items-center gap-7 md:flex">
            {LINKS.map((l) => (
              <a key={l.href} href={l.href} className="mono-label text-slate-500 transition-colors hover:text-slate-900">
                {l.label}
              </a>
            ))}
          </nav>
          <div className="hidden items-center gap-3 md:flex">
            <Link href="/login" className="mono-label rounded-lg px-2 py-2 text-slate-600 transition-colors hover:text-slate-900">
              Ingresar
            </Link>
            <Link
              href="/registro"
              className="mono-label inline-flex h-9 items-center rounded-[10px] border border-slate-900/15 bg-surface px-4 text-slate-900 shadow-[var(--shadow-card)] transition-[border-color,background-color,color] hover:border-slate-900 hover:bg-slate-900 hover:text-white"
            >
              Crear cuenta
            </Link>
          </div>
          <button
            type="button"
            aria-label={open ? "Cerrar menú" : "Abrir menú"}
            aria-expanded={open}
            onClick={() => setOpen(!open)}
            className="rounded-lg p-2 text-slate-600 transition-colors hover:bg-slate-900/[0.05] md:hidden"
          >
            {open ? <XIcon className="h-5 w-5" /> : <MenuIcon className="h-5 w-5" />}
          </button>
        </div>
        {open && (
          <div className="animate-pop-in border-t border-slate-900/[0.06] px-3 pb-4 md:hidden">
            <nav className="flex flex-col py-2">
              {LINKS.map((l) => (
                <a key={l.href} href={l.href} onClick={() => setOpen(false)} className="rounded-lg px-2 py-3 text-base font-medium text-slate-800 hover:bg-slate-900/[0.04]">
                  {l.label}
                </a>
              ))}
            </nav>
            <div className="flex gap-2">
              <Link href="/login" className="flex-1 rounded-xl border border-slate-200 bg-surface py-2.5 text-center text-sm font-medium text-slate-800">
                Ingresar
              </Link>
              <Link href="/registro" className="flex-1 rounded-xl bg-slate-900 py-2.5 text-center text-sm font-medium text-white">
                Crear mi cuenta
              </Link>
            </div>
          </div>
        )}
      </div>
    </header>
  );
}
