import "server-only";
import { PROJECT_NAME, STATUS } from "./constants";
import { claimCode, fmtDate, fmtDateTime, prettyPhone } from "./format";
import { panelClaimUrl, portalUrl, siteUrl, trackingUrl } from "./links";
import { getSla, slaLabel } from "./sla";
import { db } from "./supabase/admin";
import type { ClaimFull, Contractor } from "./types";

// ─── Envío (Resend) ─────────────────────────────────────────────────

type SendResult = { ok: boolean; skipped?: string };

export async function sendEmail(to: string | string[], subject: string, html: string): Promise<SendResult> {
  const list = (Array.isArray(to) ? to : [to]).map((e) => e?.trim()).filter(Boolean) as string[];
  if (!list.length) return { ok: false, skipped: "sin destinatario" };
  const key = process.env.RESEND_API_KEY;
  if (!key) {
    console.warn(`[email omitido – falta RESEND_API_KEY] ${subject} → ${list.join(", ")}`);
    return { ok: false, skipped: "correo no configurado" };
  }
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: process.env.EMAIL_FROM || `Garantías ${PROJECT_NAME} <onboarding@resend.dev>`,
        to: list,
        subject,
        html,
      }),
    });
    if (!res.ok) {
      console.error("[email] error", res.status, await res.text());
      return { ok: false, skipped: `error ${res.status}` };
    }
    return { ok: true };
  } catch (e) {
    console.error("[email] excepción", e);
    return { ok: false, skipped: "error de red" };
  }
}

export async function adminEmails(): Promise<string[]> {
  const env = (process.env.ADMIN_NOTIFY_EMAILS || "").split(",").map((s) => s.trim()).filter(Boolean);
  if (env.length) return env;
  const { data } = await db().from("staff").select("email").eq("active", true);
  return (data || []).map((s) => s.email as string);
}

async function logNotification(claimId: string, summary: string) {
  await db().from("claim_events").insert({
    claim_id: claimId,
    actor: "sistema",
    type: "notificacion",
    message: summary,
    public: false,
  });
}

// ─── Plantilla ──────────────────────────────────────────────────────

const esc = (s: string | null | undefined) =>
  (s ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]!);

function layout(title: string, body: string, cta?: { label: string; url: string }) {
  return `<!doctype html><html><body style="margin:0;background:#f1f5f5;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#0f172a">
<div style="max-width:560px;margin:0 auto;padding:24px 16px">
  <div style="background:#0f766e;color:#fff;border-radius:14px 14px 0 0;padding:14px 20px;font-size:13px;letter-spacing:.08em;text-transform:uppercase;font-weight:600">${esc(PROJECT_NAME)} · Garantías</div>
  <div style="background:#fff;border-radius:0 0 14px 14px;padding:24px 20px;border:1px solid #e2e8f0;border-top:0">
    <h1 style="margin:0 0 14px;font-size:20px;line-height:1.3">${title}</h1>
    ${body}
    ${cta ? `<div style="margin:24px 0 4px"><a href="${cta.url}" style="background:#0d9488;color:#fff;text-decoration:none;padding:13px 22px;border-radius:10px;font-weight:600;display:inline-block">${esc(cta.label)}</a></div>` : ""}
  </div>
  <p style="font-size:12px;color:#64748b;text-align:center;margin:16px 0 0">Mensaje automático del sistema de garantías de ${esc(PROJECT_NAME)}.</p>
</div></body></html>`;
}

function rows(items: [string, string | null | undefined][]) {
  return `<table style="width:100%;border-collapse:collapse;font-size:14px;margin:8px 0">${items
    .filter(([, v]) => v)
    .map(
      ([k, v]) =>
        `<tr><td style="padding:7px 0;color:#64748b;width:38%;vertical-align:top">${esc(k)}</td><td style="padding:7px 0;font-weight:500">${esc(v)}</td></tr>`,
    )
    .join("")}</table>`;
}

const p = (t: string) => `<p style="margin:0 0 12px;font-size:15px;line-height:1.55">${t}</p>`;

function claimRows(c: ClaimFull) {
  return rows([
    ["Reclamo", claimCode(c.number)],
    ["Apartamento", c.unit.code],
    ["Tipo", c.discipline.name],
    ["Lugar", c.area],
    ["Prioridad", c.priority === "urgente" ? "URGENTE" : null],
    ["Descripción", c.description],
  ]);
}

// ─── Notificaciones del flujo ───────────────────────────────────────

/** Cliente: acuse de recibo. Administración: aviso de reclamo nuevo. */
export async function notifyNewClaim(c: ClaimFull) {
  const done: string[] = [];
  const clientEmail = c.reporter_email || c.unit.owner_email;
  if (clientEmail) {
    const r = await sendEmail(
      clientEmail,
      `Recibimos su reclamo ${claimCode(c.number)}`,
      layout(
        `Recibimos su reclamo, ${esc(c.reporter_name.split(" ")[0])}`,
        p("Gracias por reportarlo. Lo canalizaremos con el contratista responsable de la garantía y le avisaremos cada avance.") +
          claimRows(c) +
          p("Guarde el enlace de abajo: ahí puede ver el estado en cualquier momento."),
        { label: "Ver mi reclamo", url: trackingUrl(c.public_token) },
      ),
    );
    if (r.ok) done.push(`acuse al cliente (${clientEmail})`);
  }
  const admins = await adminEmails();
  if (admins.length) {
    const r = await sendEmail(
      admins,
      `${c.priority === "urgente" ? "⚠️ URGENTE · " : ""}Nuevo reclamo ${claimCode(c.number)} · Apto ${c.unit.code} · ${c.discipline.name}`,
      layout(
        `Nuevo reclamo ${claimCode(c.number)}`,
        claimRows(c) +
          rows([
            ["Reportado por", `${c.reporter_name} · ${prettyPhone(c.reporter_phone)}`],
            ["Disponibilidad", c.availability],
            ["Estado", STATUS[c.status].label + (c.contractor ? ` (${c.contractor.name})` : "")],
          ]),
        { label: "Abrir en el panel", url: panelClaimUrl(c.id) },
      ),
    );
    if (r.ok) done.push("aviso a administración");
  }
  if (done.length) await logNotification(c.id, `Correo enviado: ${done.join(", ")}`);
}

/** Contratista: nuevo reclamo asignado. Cliente: ya está con el contratista. */
export async function notifyAssigned(c: ClaimFull) {
  const done: string[] = [];
  if (c.contractor?.email) {
    const r = await sendEmail(
      c.contractor.email,
      `${c.priority === "urgente" ? "⚠️ URGENTE · " : ""}Reclamo de garantía ${claimCode(c.number)} · Apto ${c.unit.code}`,
      layout(
        `Nuevo reclamo asignado: ${claimCode(c.number)}`,
        p(`${esc(c.contractor.contact_name || c.contractor.name)}, la administración de ${esc(PROJECT_NAME)} le asignó este reclamo de garantía.`) +
          claimRows(c) +
          rows([
            ["Cliente", `${c.reporter_name} · ${prettyPhone(c.reporter_phone)}`],
            ["Disponibilidad", c.availability],
          ]) +
          p("<b>Siguiente paso:</b> contacte al cliente y registre la fecha de visita en su portal. El sistema avisa al cliente automáticamente."),
        { label: "Abrir mi portal de reclamos", url: portalUrl(c.contractor.access_token) },
      ),
    );
    if (r.ok) done.push(`contratista (${c.contractor.email})`);
  }
  const clientEmail = c.reporter_email || c.unit.owner_email;
  if (clientEmail && c.contractor) {
    const r = await sendEmail(
      clientEmail,
      `Su reclamo ${claimCode(c.number)} fue enviado al contratista`,
      layout(
        "Su reclamo ya está con el contratista",
        p(`Asignamos su reclamo a <b>${esc(c.contractor.name)}</b>. Le contactarán para coordinar la visita.`) + claimRows(c),
        { label: "Ver seguimiento", url: trackingUrl(c.public_token) },
      ),
    );
    if (r.ok) done.push("cliente");
  }
  if (done.length) await logNotification(c.id, `Correo de asignación: ${done.join(", ")}`);
}

/** Cliente: cambios de estado relevantes. */
export async function notifyClientStatus(c: ClaimFull) {
  const clientEmail = c.reporter_email || c.unit.owner_email;
  if (!clientEmail) return;
  const code = claimCode(c.number);
  const url = trackingUrl(c.public_token);
  let subject = "";
  let html = "";
  switch (c.status) {
    case "visita_programada":
      subject = `Visita programada · ${code}`;
      html = layout(
        "Su visita está programada",
        p(`<b>${esc(c.contractor?.name || "El contratista")}</b> visitará su apartamento <b>${esc(c.unit.code)}</b>:`) +
          `<p style="font-size:20px;font-weight:700;margin:4px 0 16px;color:#0f766e">${esc(fmtDateTime(c.visit_at))}</p>` +
          p("Si no puede recibirles en ese horario, responda por WhatsApp al contratista o a la administración."),
        { label: "Ver seguimiento", url },
      );
      break;
    case "resuelto":
      subject = `¿Quedó resuelto? · ${code}`;
      html = layout(
        "El contratista reporta que ya quedó resuelto",
        (c.resolution_note ? p(`<i>“${esc(c.resolution_note)}”</i>`) : "") +
          p("Por favor confírmenos en el enlace si todo funciona bien, o avísenos si el problema sigue. Si no recibimos respuesta en 5 días, el reclamo se cerrará automáticamente."),
        { label: "Confirmar", url },
      );
      break;
    case "no_procede":
      subject = `Actualización de su reclamo ${code}`;
      html = layout(
        "Su reclamo no aplica a la garantía",
        p(esc(c.rejection_reason || "Después de revisarlo, este caso no está cubierto por la garantía.")) +
          p("Si tiene dudas, comuníquese con la administración del condominio."),
        { label: "Ver detalle", url },
      );
      break;
    case "cerrado":
      subject = `Reclamo ${code} cerrado`;
      html = layout("Reclamo cerrado", p("Gracias por confirmarlo. Si aparece otro problema, puede reportarlo en el mismo formulario."), {
        label: "Reportar otro problema",
        url: `${siteUrl()}/reclamo?u=${encodeURIComponent(c.unit.code)}`,
      });
      break;
    default:
      return;
  }
  const r = await sendEmail(clientEmail, subject, html);
  if (r.ok) await logNotification(c.id, `Correo al cliente: ${STATUS[c.status].client}`);
}

/** El cliente dice que el problema sigue. */
export async function notifyReopened(c: ClaimFull, reason: string) {
  const admins = await adminEmails();
  const to = [...admins, c.contractor?.email].filter(Boolean) as string[];
  const r = await sendEmail(
    to,
    `↩︎ Reabierto ${claimCode(c.number)} · Apto ${c.unit.code} – el cliente dice que sigue el problema`,
    layout(
      `El cliente reabrió ${claimCode(c.number)}`,
      p(`<i>“${esc(reason)}”</i>`) + claimRows(c) + p(`Veces reabierto: <b>${c.reopen_count}</b>`),
      c.contractor ? { label: "Abrir portal", url: portalUrl(c.contractor.access_token) } : { label: "Abrir en el panel", url: panelClaimUrl(c.id) },
    ),
  );
  if (r.ok) await logNotification(c.id, "Aviso de reapertura a administración y contratista");
}

/** El contratista marca que el caso no corresponde a garantía (la administración decide). */
export async function notifyContractorFlag(c: ClaimFull, note: string) {
  const admins = await adminEmails();
  await sendEmail(
    admins,
    `Contratista objeta ${claimCode(c.number)} · Apto ${c.unit.code}`,
    layout(
      `${esc(c.contractor?.name || "El contratista")} indica que no corresponde a garantía`,
      p(`<i>“${esc(note)}”</i>`) + claimRows(c) + p("Revise y decida en el panel: reasignar, mantener o marcar <b>No procede</b>."),
      { label: "Revisar en el panel", url: panelClaimUrl(c.id) },
    ),
  );
}

// ─── Correos del cron diario ────────────────────────────────────────

export async function sendContractorReminder(contractor: Pick<Contractor, "name" | "email" | "contact_name" | "access_token">, claims: ClaimFull[]) {
  if (!contractor.email) return { ok: false, skipped: "sin email" };
  const list = claims
    .map((c) => {
      const s = getSla(c);
      return `<tr><td style="padding:9px 0;border-bottom:1px solid #eef2f2"><b>${claimCode(c.number)}</b> · Apto ${esc(c.unit.code)}<br><span style="color:#64748b;font-size:13px">${esc(c.discipline.name)} · ${esc(STATUS[c.status].label)} · <span style="color:#dc2626">${esc(slaLabel(s))}</span></span></td></tr>`;
    })
    .join("");
  return sendEmail(
    contractor.email,
    `Recordatorio: ${claims.length} reclamo(s) de garantía con tiempo vencido · ${PROJECT_NAME}`,
    layout(
      `Tiene ${claims.length} reclamo(s) pendiente(s) de actualizar`,
      p(`${esc(contractor.contact_name || contractor.name)}, estos reclamos superaron el tiempo acordado. Por favor actualícelos hoy en su portal (fecha de visita, en reparación o resuelto).`) +
        `<table style="width:100%;border-collapse:collapse;font-size:14px">${list}</table>`,
      { label: "Actualizar en mi portal", url: portalUrl(contractor.access_token) },
    ),
  );
}

export async function sendAdminDigest(data: {
  open: number;
  overdue: ClaimFull[];
  unassigned: number;
  newToday: number;
  autoClosed: number;
  remindersSent: number;
}) {
  const admins = await adminEmails();
  const kpi = (label: string, value: number, color = "#0f172a") =>
    `<td style="padding:10px;text-align:center;background:#f8fafa;border-radius:10px"><div style="font-size:26px;font-weight:700;color:${color}">${value}</div><div style="font-size:12px;color:#64748b">${label}</div></td>`;
  const overdueRows = data.overdue
    .slice(0, 25)
    .map(
      (c) =>
        `<tr><td style="padding:8px 0;border-bottom:1px solid #eef2f2"><a href="${panelClaimUrl(c.id)}" style="color:#0f766e;font-weight:600;text-decoration:none">${claimCode(c.number)}</a> · Apto ${esc(c.unit.code)} · ${esc(c.discipline.name)}<br><span style="font-size:13px;color:#64748b">${esc(c.contractor?.name || "Sin contratista")} · ${esc(STATUS[c.status].label)} · <span style="color:#dc2626">${esc(slaLabel(getSla(c)))}</span></span></td></tr>`,
    )
    .join("");
  return sendEmail(
    admins,
    `Resumen de garantías ${fmtDate(new Date())}: ${data.overdue.length} vencidos, ${data.open} abiertos`,
    layout(
      "Resumen diario de garantías",
      `<table style="width:100%;border-spacing:6px;margin:0 -6px 12px"><tr>${kpi("Abiertos", data.open)}${kpi("Vencidos", data.overdue.length, "#dc2626")}${kpi("Por asignar", data.unassigned, "#7c3aed")}${kpi("Nuevos 24 h", data.newToday)}</tr></table>` +
        p(`Automático hoy: ${data.remindersSent} recordatorio(s) a contratistas · ${data.autoClosed} cierre(s) automático(s).`) +
        (overdueRows ? `<h3 style="font-size:15px;margin:18px 0 4px">Vencidos</h3><table style="width:100%;border-collapse:collapse;font-size:14px">${overdueRows}</table>` : p("✅ No hay reclamos vencidos.")),
      { label: "Abrir los reclamos", url: `${siteUrl()}/panel/reclamos` },
    ),
  );
}
