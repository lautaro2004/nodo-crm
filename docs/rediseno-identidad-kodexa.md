# Rediseño visual de Nodo — identidad Kodexa

Rediseño visual y de experiencia. **No cambia** modelos de datos, endpoints,
reglas de negocio, autenticación, permisos ni integraciones.

## Estrategia de migración

Nodo ya tenía una capa de tokens: la UI usa `slate-*` (neutros) y `brand-*`
(acento) en ~1.500 clases. En vez de reescribir cada componente:

1. **Tokens** (`app/globals.css`): se redefinieron las escalas.
   - `slate-*` → neutros Kodexa: fondo `#F7F7F5` (slate-50), texto `#111214`
     (slate-900), secundario `#777B84` (slate-500).
   - `brand-*` → cobalto `#315FE8` (brand-500). Antes naranja.
   - Nuevos: `surface` (tarjetas/inputs, `#FFFFFF`), `ink` (grafito fijo, para
     overlays), `paper`, `--shadow-brand`, variables de vidrio.
2. **Barridos mecánicos** sobre `app/` y `components/`:
   - `bg-white` → `bg-surface` (se invierte en modo oscuro).
   - Botones cobalto: texto blanco (5.3:1, AA) en vez de grafito.
   - Chips/avatares `bg-slate-900` con `text-white` → `text-slate-50` (se
     invierten juntos en oscuro).
   - Overlays `bg-slate-900/30` → `bg-ink/30` (siempre oscuros).
   - Encabezados de tablas, títulos de sección (`display`), `dt`, padding de
     tarjetas de ficha unificados.
3. **Componentes rediseñados a mano**: primitivos (`Button`, `Card`,
   `StatCard` con jerarquía `lg/md/sm`, `PageHeader`, `EmptyState`, `Th`),
   logo, sidebar, topbar, menú de cuenta, Inicio, Kanban.

## Modo oscuro

Clase `.dark` en `<html>` que redefine las mismas variables (neutros
invertidos, superficies grafito, semánticos en tintes oscuros). Los
componentes no usan variantes `dark:`. Preferencia por dispositivo
(`localStorage["nodo-theme"]`: light/dark/system), aplicada antes de pintar
por un script en `app/layout.tsx`. Selector en el menú de la cuenta.

> Regla para código nuevo: usar `bg-surface` (no `bg-white`), `slate-*` para
> neutros y `text-slate-50` sobre `bg-slate-900`. `text-white` solo sobre
> cobalto o colores semánticos sólidos.

## Tipografía

- Texto: Geist (sin cambios).
- Títulos y métricas: Manrope (`font-display`, utilidad `display`), geométrica,
  coherente con el logotipo. Cifras tabulares en números.

## Vidrio

Solo en superficies flotantes: sidebar, topbar, menús, popovers, modales
(`glass`, `glass-bar`, `menu-surface`). Tablas, formularios y tarjetas de
trabajo son sólidas.

## Navegación

- Sidebar flotante de vidrio, contraíble a íconos (`localStorage["nodo-sidebar"]`,
  atributo `data-sidebar` en `<html>`, variante Tailwind `collapsed:`).
- Topbar: contexto de navegación (sección › Nuevo/Detalle/Editar), búsqueda
  global con atajo ⌘K/Ctrl+K (lleva a `/dashboard/buscar`), botón "Crear"
  con los formularios de alta existentes (filtrados por módulo activo y
  permiso de creación), ayuda, notificaciones y cuenta.

## Inicio

Jerarquía: pipeline abierto (monto total, cantidad, etapas) + "Foco de hoy"
(tareas de hoy, vencidas, oportunidades sin movimiento) → volumen del CRM →
agenda, equipo y actividad. Solo métricas que ya existen en
`modules/dashboard/service.ts`; sin tendencias inventadas.

## Movimiento

Duraciones y curvas en tokens (`--duration-*`, `--ease-out`). Solo
transform/opacity. `prefers-reduced-motion` desactiva todo (regla global).

## Pendientes sugeridos

- Revisión visual módulo por módulo con datos reales (claro y oscuro).
- Emails transaccionales: solo se cambió el color del botón de invitación.
- Capturas de `assets/video-nodo` muestran todavía la identidad anterior.
