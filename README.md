# Garantías Turquoise · Sistema de reclamos post-venta

Formulario para clientes + panel para la administración + portal por contratista.
Next.js 16 · Supabase (base de datos y fotos) · Vercel (hosting y tarea diaria) · Resend (correos).

```
Cliente (QR / enlace)             Administración (panel)              Contratista (enlace propio)
─────────────────────             ──────────────────────              ───────────────────────────
Reporta: apto, tipo, fotos  ──▶   Ve el reclamo con semáforo   ──▶    Recibe correo + WhatsApp
Recibe enlace de seguimiento      Asigna en 1 clic (sugerido)         Programa visita  → avisa al cliente
                                  o va DIRECTO al contratista         Marca resuelto + fotos → avisa al cliente
Confirma "quedó resuelto"   ◀──   (opción por disciplina)        ◀──
o lo reabre → vuelve al contratista

Todos los días (lun–sáb 8:00 a.m.): recordatorio a contratistas con vencidos, resumen a la administración,
cierre automático de los "resueltos" que el cliente no confirmó en 5 días.
```

## Rutas

| Ruta | Quién | Para qué |
|---|---|---|
| `/reclamo` | Cliente | Formulario (móvil). `?u=A-301` lo abre con el apto ya elegido |
| `/seguimiento/<token>` | Cliente | Estado, historial, confirmar o reabrir |
| `/contratista/<token>` | Contratista | Sus reclamos: fotos, contacto, visita, resuelto, objetar |
| `/panel` | Administración | Panel del condominio: portada con una tarjeta por sección |
| `/panel/reclamos` | Administración | Sección Reclamos: tablero con KPIs, semáforo, “requieren atención”, tablero/lista |
| `/panel/reclamos/<id>` | Administración | Detalle, asignar, cambiar estado, notas, garantía |
| `/panel/contratistas` | Administración | Contratista y meses de garantía por disciplina, envío directo |
| `/panel/unidades` | Administración | Directorio por torres (capas: entrega, reclamos, ocupación, datos incompletos), ficha de cada unidad con contactos y garantía, importar desde Excel, exportar CSV, vista de lista |
| `/panel/ajustes` | Administración | Equipo con acceso, estado de correos, plazos |
| `/panel/tv` | Administración | Modo TV para pantalla en la oficina (se refresca solo) |
| `/panel/qr` | Administración | Afiche con QR para el lobby y etiquetas QR por apartamento |

---

## Puesta en marcha (≈ 30 minutos)

### 1. Supabase
1. Cree un proyecto en [supabase.com](https://supabase.com) (región: East US).
2. **SQL Editor** → pegue todo `supabase/migrations/0001_garantias.sql` → **Run**.
   Crea las tablas, el almacenamiento privado de fotos y las 8 disciplinas.
   Luego, en una consulta nueva, `supabase/migrations/0002_directorio.sql` → **Run** (directorio de unidades y contactos).
3. **Authentication → Sign In / Providers → Email**: desactive *Allow new users to sign up*
   (nadie se puede registrar solo; usted da los accesos desde el panel).
4. **Authentication → Users → Add user**: su correo y contraseña, marcando *Auto confirm*.
5. **SQL Editor**: dese acceso al panel:
   ```sql
   insert into staff (email, name) values ('su-correo@dominio.com', 'Daniel');
   ```
6. **Project Settings → API Keys**: copie la *Project URL*, la clave *publishable* y la *secret*.

### 2. Resend (correos automáticos)
1. Cree cuenta en [resend.com](https://resend.com) → **Domains** → agregue su dominio y los registros DNS que le indique.
   *(Para probar sin dominio puede usar `onboarding@resend.dev`, pero solo envía a su propio correo.)*
2. **API Keys** → cree una.

### 3. Vercel
1. Suba esta carpeta a un repositorio de GitHub e impórtelo en [vercel.com](https://vercel.com) → *Add New Project*.
2. En **Environment Variables** agregue (ver `.env.example`):

| Variable | Valor |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Project URL de Supabase |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | clave publishable |
| `SUPABASE_SECRET_KEY` | clave secret (**nunca** la comparta) |
| `NEXT_PUBLIC_SITE_URL` | la URL final, p. ej. `https://garantias-turquoise.vercel.app` |
| `NEXT_PUBLIC_PROJECT_NAME` | `Turquoise Las Canas` |
| `NEXT_PUBLIC_ADMIN_WHATSAPP` | WhatsApp de la administración, p. ej. `18095550000` |
| `RESEND_API_KEY` | clave de Resend |
| `EMAIL_FROM` | `Garantías Turquoise <garantias@sudominio.com>` |
| `ADMIN_NOTIFY_EMAILS` | correos que reciben avisos y el resumen diario, separados por coma |
| `CRON_SECRET` | una clave larga al azar (Vercel la usa para la tarea diaria) |

3. **Deploy.** Si luego cambia una variable `NEXT_PUBLIC_…`, haga *Redeploy* para que tome efecto.

> El plan gratuito (Hobby) de Vercel es para uso personal no comercial según sus términos; para la empresa conviene el plan Pro.
> La tarea diaria también mantiene activo el proyecto gratuito de Supabase (que se pausa tras días sin uso).

---

## Primer día de uso

1. **Unidades** → *Cargar desde Excel*: copie las columnas **con la fila de títulos** y péguelas. Se reconocen en cualquier orden:
   **Unidad · Propietario · Teléfono · Correo · Fecha de entrega · Estado de entrega · Ocupación · Llave en oficina · Notas de acceso · Notas**
   (solo *Unidad* es obligatoria). La fecha de entrega de llaves es el inicio de la garantía. Puede repetirlo cuando quiera: actualiza sin borrar.
   *Exportar CSV* descarga esas mismas columnas. La torre, el piso y la posición salen del código (`A-305` → torre A, piso 3, posición 5).
2. **Contratistas** → agregue cada empresa (con correo y WhatsApp) y asígnela a su disciplina con los **meses de garantía** del contrato.
   Active **Directo** en las disciplinas que no necesitan revisión (p. ej. A/A, electrodomésticos): el reclamo le llega al contratista al instante.
3. En cada contratista toque **Enviar portal** (WhatsApp) para que guarde su enlace.
4. **Ajustes → Equipo**: dé acceso al administrador del condominio (se crea su usuario con contraseña inicial).
5. **QR** → imprima el afiche para el lobby/ascensor; **Etiquetas por apartamento** para pegar dentro de cada unidad.
6. Registre los reclamos que ya tiene pendientes con **Registrar reclamo** (mismo formulario, marcado como “registrado por admin”).

## Semáforo de tiempos

| Etapa | Responsable | Normal | Urgente |
|---|---|---|---|
| Asignar contratista | Administración | 24 h | 4 h |
| Programar visita | Contratista | 48 h | 12 h |
| Actualizar después de la visita | Contratista | 24 h | 12 h |
| Terminar reparación | Contratista | 5 días | 2 días |
| Confirmar (si no, se cierra solo) | Cliente | 5 días | 5 días |

Amarillo cuando queda el 25 % del plazo, rojo cuando se pasa. Se cambian en `src/lib/sla.ts`.

## Qué es automático

- **Cliente**: acuse con enlace, aviso cuando se asigna, fecha de visita, “¿quedó resuelto?”, no procede y cierre.
- **Contratista**: correo con cada asignación (con enlace al portal), recordatorio diario de lo vencido, aviso si el cliente reabre.
- **Administración**: correo por cada reclamo nuevo (marcado URGENTE si aplica), aviso de reaperturas y objeciones del contratista, resumen diario.
- **Garantía**: cada reclamo se compara con la fecha de entrega + meses de su disciplina y se marca “Sin garantía” si venció.
- **WhatsApp**: botones con el mensaje ya escrito (al contratista, al cliente) — un toque y se envía desde su teléfono.

## Seguridad

- Las tablas tienen RLS activado sin políticas: nada se lee desde el navegador. Todo pasa por el servidor con la clave secreta,
  después de validar la sesión del personal o el token del enlace.
- Los enlaces de cliente y contratista son tokens aleatorios. Si un contratista sale, desactívelo o use *Cambiar enlace del portal*.
- Las fotos están en un bucket privado y se muestran con enlaces temporales.

## Desarrollo local

```bash
npm install
cp .env.example .env.local   # complete los valores
npm run dev                  # http://localhost:3000/reclamo  y  /panel
```

Probar la tarea diaria: `curl -H "Authorization: Bearer $CRON_SECRET" http://localhost:3000/api/cron/diario`

## Estructura

```
supabase/migrations/0001_garantias.sql   esquema completo
supabase/migrations/0002_directorio.sql  directorio: torres, entrega, ocupación, contactos por unidad
src/app/reclamo                          formulario del cliente
src/app/seguimiento/[token]              seguimiento del cliente
src/app/contratista/[token]              portal del contratista
src/app/panel                            panel (login, tablero, detalle, contratistas, unidades, ajustes, tv, qr)
src/app/api/cron/diario                  tarea diaria
src/lib/sla.ts                           plazos del semáforo
src/lib/notify.ts                        plantillas de correo
src/lib/links.ts                         mensajes de WhatsApp
src/lib/workflow.ts                      cambios de estado + historial
```
