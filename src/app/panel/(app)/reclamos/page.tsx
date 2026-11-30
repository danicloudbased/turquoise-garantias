import type { Metadata } from "next";
import { Dashboard, type Filters, type SetupItem } from "@/components/panel/Dashboard";
import { requireStaff } from "@/lib/auth";
import { listClaims, listContractors, listDisciplines } from "@/lib/data";
import { db } from "@/lib/supabase/admin";

export const metadata: Metadata = { title: "Reclamos" };

export default async function ReclamosPage({ searchParams }: { searchParams: Promise<Filters> }) {
  await requireStaff();
  const filters = await searchParams;
  const [claims, disciplines, contractors, unitsCount, undated] = await Promise.all([
    listClaims(),
    listDisciplines(),
    listContractors(),
    db().from("units").select("id", { count: "exact", head: true }),
    db().from("units").select("id", { count: "exact", head: true }).is("delivered_at", null),
  ]);

  const setup: SetupItem[] = [];
  if (!unitsCount.count) setup.push({ label: "Cargar las unidades", href: "/panel/unidades" });
  else if (undated.count) setup.push({ label: `${undated.count} unidad(es) sin fecha de entrega`, href: "/panel/unidades" });
  const noContractor = disciplines.filter((d) => d.active && !d.contractor_id && d.id !== "otro").length;
  if (noContractor) setup.push({ label: `${noContractor} disciplina(s) sin contratista`, href: "/panel/contratistas" });
  if (!process.env.RESEND_API_KEY) setup.push({ label: "Activar correos automáticos", href: "/panel/ajustes" });

  const photoCounts = Object.fromEntries(claims.map((c) => [c.id, c.photos?.length ?? 0]));

  return (
    <Dashboard
      claims={claims}
      photoCounts={photoCounts}
      filters={filters}
      disciplines={disciplines}
      contractors={contractors.filter((c) => c.active)}
      setup={setup}
      now={new Date()}
    />
  );
}
