import Link from "next/link";
import { PublicCard, PublicShell } from "@/components/PublicShell";

export default function NotFound() {
  return (
    <PublicShell title="Enlace no encontrado" subtitle="Puede que el enlace esté incompleto o haya cambiado.">
      <PublicCard>
        <p className="text-slate-600">Verifique que copió el enlace completo. Si el problema sigue, comuníquese con la administración del condominio.</p>
        <Link href="/reclamo" className="btn mt-4 bg-brand-600 text-white hover:bg-brand-700">
          Ir al formulario de reclamos
        </Link>
      </PublicCard>
    </PublicShell>
  );
}
