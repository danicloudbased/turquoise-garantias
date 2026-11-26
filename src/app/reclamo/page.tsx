import type { Metadata } from "next";
import { connection } from "next/server";
import { PublicShell } from "@/components/PublicShell";
import { listDisciplines, listUnits } from "@/lib/data";
import { ClaimForm } from "./ClaimForm";

export const metadata: Metadata = { title: "Reportar un problema" };

export default async function ReclamoPage({ searchParams }: { searchParams: Promise<{ u?: string; origen?: string }> }) {
  await connection();
  const sp = await searchParams;
  const [units, disciplines] = await Promise.all([listUnits(), listDisciplines(true)]);

  return (
    <PublicShell
      title="Reportar un problema en su apartamento"
      subtitle="Complete este formulario y su reclamo de garantía llega directo a la administración. Toma 2 minutos."
    >
      <ClaimForm
        units={units.map((u) => ({ id: u.id, code: u.code }))}
        disciplines={disciplines.map(({ id, name, description, icon, color }) => ({ id, name, description, icon, color }))}
        presetUnit={sp.u}
        source={sp.origen === "panel" ? "panel" : undefined}
      />
    </PublicShell>
  );
}
