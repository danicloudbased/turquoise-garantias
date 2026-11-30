import type { Metadata } from "next";
import { PROJECT_NAME } from "@/lib/constants";
import { LoginForm } from "./LoginForm";

export const metadata: Metadata = { title: "Entrar al panel" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const sp = await searchParams;
  return (
    <div className="panel-bg flex min-h-dvh items-center justify-center px-4 text-white">
      <div className="glass-strong w-full max-w-sm rounded-3xl p-7">
        <div className="mb-6">
          <div className="text-[11px] font-semibold uppercase tracking-[0.22em] text-brand-300/80">{PROJECT_NAME}</div>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight">Panel del condominio</h1>
          <p className="mt-1 text-sm text-white/50">Acceso para la administración del condominio.</p>
        </div>
        <LoginForm initialError={sp.error === "sin-acceso" ? "Este usuario no tiene acceso al panel." : undefined} />
      </div>
    </div>
  );
}
