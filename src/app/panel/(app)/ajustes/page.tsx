import { Bell, CheckCircle2, Link2, Timer, Users, XCircle } from "lucide-react";
import type { Metadata } from "next";
import { toggleStaffAction } from "@/app/panel/actions";
import { CopyButton, SubmitButton } from "@/components/client-bits";
import { requireStaff } from "@/lib/auth";
import { AUTO_CLOSE_DAYS } from "@/lib/constants";
import { formUrl } from "@/lib/links";
import { SLA_HOURS, VISIT_GRACE_HOURS } from "@/lib/sla";
import { db } from "@/lib/supabase/admin";
import { AddStaffForm, TestEmailButton } from "./forms";

export const metadata: Metadata = { title: "Ajustes" };

export default async function AjustesPage() {
  const me = await requireStaff();
  const { data: staff } = await db().from("staff").select("*").order("created_at");
  const email = !!process.env.RESEND_API_KEY;
  const cron = !!process.env.CRON_SECRET;
  const admins = (process.env.ADMIN_NOTIFY_EMAILS || "").split(",").filter(Boolean);

  return (
    <div className="mx-auto max-w-4xl space-y-5 px-4 py-6 sm:px-6">
      <h1 className="text-2xl font-semibold tracking-tight">Ajustes</h1>

      <section className="glass rounded-2xl p-5">
        <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold">
          <Link2 className="h-4 w-4 text-brand-300" /> Enlace del formulario para clientes
        </h2>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <code className="flex-1 truncate rounded-xl bg-black/30 px-3 py-2.5 text-sm text-brand-200">{formUrl()}</code>
          <CopyButton text={formUrl()} className="btn-ghost py-2" />
          <a href="/panel/qr" target="_blank" className="btn-ghost py-2">
            Afiche con QR
          </a>
        </div>
      </section>

      <section className="glass rounded-2xl p-5">
        <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold">
          <Users className="h-4 w-4 text-brand-300" /> Equipo con acceso al panel
        </h2>
        <ul className="mb-4 divide-y divide-white/[0.05]">
          {(staff || []).map((s) => (
            <li key={s.email} className="flex items-center gap-3 py-2.5 text-sm">
              <span className={`h-2 w-2 rounded-full ${s.active ? "bg-emerald-400" : "bg-white/20"}`} />
              <span className="flex-1 truncate">
                <b className="text-white">{s.name || s.email}</b> <span className="text-white/45">{s.name ? s.email : ""}</span>
              </span>
              {s.email !== me.email && (
                <form action={toggleStaffAction}>
                  <input type="hidden" name="email" value={s.email} />
                  <input type="hidden" name="active" value={String(!s.active)} />
                  <SubmitButton className="text-xs text-white/45 hover:text-white" pendingText="…">
                    {s.active ? "Quitar acceso" : "Reactivar"}
                  </SubmitButton>
                </form>
              )}
            </li>
          ))}
        </ul>
        <AddStaffForm />
        <p className="mt-2 text-xs text-white/40">Se crea el usuario con esa contraseña. Compártala por privado y pídale cambiarla.</p>
      </section>

      <section className="glass rounded-2xl p-5">
        <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold">
          <Bell className="h-4 w-4 text-brand-300" /> Notificaciones automáticas
        </h2>
        <ul className="space-y-2 text-sm">
          <Check ok={email} label="Correo (Resend)" detail={email ? `Remitente: ${process.env.EMAIL_FROM || "onboarding@resend.dev (solo pruebas)"}` : "Falta RESEND_API_KEY en Vercel"} />
          <Check ok={admins.length > 0} label="Avisos a la administración" detail={admins.length ? admins.join(", ") : "Falta ADMIN_NOTIFY_EMAILS (se usará el correo del equipo)"} />
          <Check ok={cron} label="Tarea diaria (recordatorios, resumen, cierre automático)" detail={cron ? "Lunes a sábado, 8:00 a.m." : "Falta CRON_SECRET en Vercel"} />
        </ul>
        <div className="mt-4">
          <TestEmailButton />
        </div>
      </section>

      <section className="glass rounded-2xl p-5">
        <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold">
          <Timer className="h-4 w-4 text-brand-300" /> Plazos del semáforo
        </h2>
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-[11px] uppercase tracking-wider text-white/40">
              <th className="pb-2 font-medium">Etapa</th>
              <th className="pb-2 font-medium">Quién</th>
              <th className="pb-2 text-right font-medium">Normal</th>
              <th className="pb-2 text-right font-medium">Urgente</th>
            </tr>
          </thead>
          <tbody className="text-white/75">
            <SlaRow etapa="Asignar contratista" quien="Administración" n={SLA_HOURS.nuevo.normal} u={SLA_HOURS.nuevo.urgente} />
            <SlaRow etapa="Programar visita" quien="Contratista" n={SLA_HOURS.asignado.normal} u={SLA_HOURS.asignado.urgente} />
            <SlaRow etapa="Actualizar después de la visita" quien="Contratista" n={VISIT_GRACE_HOURS.normal} u={VISIT_GRACE_HOURS.urgente} />
            <SlaRow etapa="Terminar reparación" quien="Contratista" n={SLA_HOURS.en_proceso.normal} u={SLA_HOURS.en_proceso.urgente} />
            <SlaRow etapa="Confirmar (si no, cierre automático)" quien="Cliente" n={AUTO_CLOSE_DAYS * 24} u={AUTO_CLOSE_DAYS * 24} />
          </tbody>
        </table>
        <p className="mt-3 text-xs text-white/40">Amarillo cuando queda el 25 % del plazo; rojo cuando se pasa. Se ajustan en src/lib/sla.ts.</p>
      </section>
    </div>
  );
}

function Check({ ok, label, detail }: { ok: boolean; label: string; detail: string }) {
  return (
    <li className="flex items-start gap-2.5">
      {ok ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" /> : <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />}
      <span>
        <span className="text-white">{label}</span>
        <span className="block text-xs text-white/45">{detail}</span>
      </span>
    </li>
  );
}

function SlaRow({ etapa, quien, n, u }: { etapa: string; quien: string; n: number; u: number }) {
  const f = (h: number) => (h >= 48 ? `${h / 24} días` : `${h} h`);
  return (
    <tr className="border-t border-white/[0.05]">
      <td className="py-2">{etapa}</td>
      <td className="py-2 text-white/50">{quien}</td>
      <td className="tabular py-2 text-right">{f(n)}</td>
      <td className="tabular py-2 text-right text-red-200/80">{f(u)}</td>
    </tr>
  );
}
