import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono, Manrope } from "next/font/google";
import "./globals.css";
import { AppProviders } from "@/components/ui/app-providers";

// Misma tipografía que Elio (Geist) — consistencia de marca entre los
// productos de Kodexa, sin necesidad de compartir código entre repos.
const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });
// Tipografía de títulos y métricas (identidad Kodexa): geométrica, con
// presencia, coherente con el logotipo de Nodo. Solo pesos usados.
const display = Manrope({ variable: "--font-display-face", subsets: ["latin"], weight: ["500", "600", "700", "800"] });

// Tema: se resuelve ANTES de pintar (sin parpadeo). Preferencia guardada
// en localStorage ("light" | "dark" | "system"); por defecto, la del
// sistema operativo. La web pública (/, legales) siempre va en claro.
// Ver components/ui/theme-toggle.tsx y components/landing/force-light.tsx.
const THEME_SCRIPT = `try{var t=localStorage.getItem("nodo-theme");var p=location.pathname;var pub=p==="/"||p.indexOf("/privacidad")===0||p.indexOf("/eliminacion-de-datos")===0;var d=!pub&&(t==="dark"||((!t||t==="system")&&matchMedia("(prefers-color-scheme: dark)").matches));document.documentElement.classList.toggle("dark",d);if(localStorage.getItem("nodo-sidebar")==="collapsed")document.documentElement.dataset.sidebar="collapsed"}catch(e){}`;

export const metadata: Metadata = {
  title: {
    default: "Nodo — CRM de Kodexa",
    template: "%s — Nodo",
  },
  description: "El CRM de Kodexa: empresas, contactos, leads y oportunidades en un solo lugar.",
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "https://nodo.kodexa.ar"),
  applicationName: "Nodo",
  openGraph: {
    type: "website",
    locale: "es_AR",
    siteName: "Nodo — CRM de Kodexa",
    url: "/",
  },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f7f7f5" },
    { media: "(prefers-color-scheme: dark)", color: "#111214" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" className={`${geistSans.variable} ${geistMono.variable} ${display.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="font-sans antialiased">
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
