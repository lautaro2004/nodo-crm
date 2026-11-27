"use client";

import { useEffect } from "react";

import { applyStoredTheme } from "@/components/ui/theme-toggle";

// La web pública de Nodo va siempre en claro (es la cara comercial de la
// marca). El script de app/layout.tsx ya lo resuelve al cargar; esto cubre
// la navegación del lado del cliente desde/hacia la app.
export function ForceLight() {
  useEffect(() => {
    const root = document.documentElement;
    root.classList.remove("dark");
    return () => applyStoredTheme();
  }, []);
  return null;
}
