import { ArrowRight, Building2, ClipboardList, Settings, type LucideIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { PROJECT_NAME } from "@/lib/constants";
import { listClaims } from "@/lib/data";
import { computeStats } from "@/lib/stats";
import { db } from "@/lib/supabase/admin";

export const metadata: Metadata = { title: "Inicio" };

/** Portada del panel del condominio: una tarjeta por sección. */
export default async function PanelHome() {
  const user = await requireStaff();
  const now = new Date();
  const [claims, units, undated] = await Promise.all([
    listClaims(),
    db().from("units").select("id", { count: "exact", head: true }),
    db().from("units").select("id", { count: "exact", head: true }).is("delivered_at", null),
  ]);
  const s = computeStats(claims, now);
  const hour = Number(new Intl.DateTimeFormat("es-DO", { timeZone: "America/Santo_Domingo", hour: "numeric", hour12: false }).format(now));
  const greet = hour < 12 ? "Buenos días" : hour < 19 ? "Buenas tardes" : "Buenas noches";

  return (
    <div className="mx-auto max-w-[1600px] space-y-6 px-4 py-6 sm:px-6">
      <div>
        <div className="text-[11px] font-semibold uppercase tracking-[0.22em] text-brand-300/80">{PROJECT_NAME}</div>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-white sm:text-3xl">
          {greet}, {user.name}
        </h1>
        <p className="mt-1 text-sm text-white/50">Panel del condominio. Elija una sección.</p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <Section
          href="/panel/reclamos"
          icon={ClipboardList}
          title="Reclamos"
          desc="Reclamos de garantía post-venta: asignación, contratistas y seguimiento."
          stats={[
            { label: "Abiertos", value: s.open.length },
            { label: "Vencidos", value: s.overdue.length, color: "#ef4444" },
            { label: "Por asignar", value: s.unassigned.length, color: "#a78bfa" },
          ]}
        />
        <Section
          href="/panel/unidades"
          icon={Building2}
          title="Unidades"
          desc="Apartamentos, propietarios y fecha de entrega (inicio de la garantía)."
          stats={[
            { label: "Unidades", value: units.count ?? 0 },
            { label: "Sin fecha de entrega", value: undated.count ?? 0, color: "#fbbf24" },
          ]}
        />
        <Section href="/panel/ajustes" icon={Settings} title="Ajustes" desc="Equipo con acceso al panel, correos automáticos y plazos." />
      </div>
    </div>
  );
}

function Section({
  href,
  icon: Icon,
  title,
  desc,
  stats = [],
}: {
  href: string;
  icon: LucideIcon;
  title: string;
  desc: string;
  stats?: { label: string; value: number; color?: string }[];
}) {
  return (
    <Link href={href} className="glass group flex flex-col rounded-2xl p-5 transition hover:bg-white/[0.06]">
      <div className="flex items-center gap-3">
        <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-brand-400/15 text-brand-300">
          <Icon className="h-5 w-5" />
        </span>
        <span className="text-lg font-semibold text-white">{title}</span>
        <ArrowRight className="ml-auto h-4 w-4 text-white/30 transition group-hover:translate-x-0.5 group-hover:text-white" />
      </div>
      <p className="mt-3 text-sm text-white/50">{desc}</p>
      {stats.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 border-t border-white/[0.06] pt-4">
          {stats.map((st) => (
            <div key={st.label}>
              <div className="tabular text-2xl font-semibold" style={{ color: st.color && st.value > 0 ? st.color : "white" }}>
                {st.value}
              </div>
              <div className="text-xs text-white/45">{st.label}</div>
            </div>
          ))}
        </div>
      )}
    </Link>
  );
}
