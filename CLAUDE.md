# Garantías Turquoise — notas para Claude Code

Sistema de reclamos de garantía post-venta (Turquoise Las Canas, Grupo Tinomac). UI y textos en **español (RD)**, trato de “usted” al cliente.

## Stack
- Next.js 16 App Router (Turbopack). `src/proxy.ts` (antes "middleware") refresca la sesión de `/panel`.
- Supabase: Postgres + Storage (bucket privado `reclamos`) + Auth (solo personal del panel).
- Tailwind v4 (`src/app/globals.css`): clases propias en `@layer components` (`glass`, `field-dark`, `btn-brand`, `field`…).
- Resend por `fetch` en `src/lib/notify.ts`. Vercel Cron en `vercel.json`.

## Reglas
- **Todo acceso a datos es del servidor** con `db()` (`src/lib/supabase/admin.ts`, clave secreta). RLS activo sin políticas.
  - Panel: cada página y cada server action llama `requireStaff()` (`src/lib/auth.ts`).
  - Cliente/contratista: validar el token (`getClaimByToken`, `getContractorByToken`) y que el reclamo pertenezca.
- Cambios de estado siempre por `changeStatus` / `assignClaim` (`src/lib/workflow.ts`): registran historial y notifican con `after()`.
- Hora de RD = UTC-4 fija (sin horario de verano). Usar helpers de `src/lib/format.ts`.
- Teléfonos se guardan normalizados (`normalizePhone`, 1809…).
- Panel oscuro (glass, semáforo verde/ámbar/rojo); formulario, seguimiento y portal claros, pensados para móvil.
- Formulario del cliente usa `onSubmit` + `startTransition` (no `action=`) para que React no borre los campos si hay error.

## Comandos
`npm run dev` · `npm run build` · `npm run typecheck`
