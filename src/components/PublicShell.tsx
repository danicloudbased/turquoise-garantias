import { PROJECT_NAME } from "@/lib/constants";

export function PublicShell({
  title,
  subtitle,
  children,
  eyebrow,
}: {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  eyebrow?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-dvh bg-[#eef3f3] text-slate-900">
      <header className="relative overflow-hidden bg-[#0b4f4a] text-white">
        <div
          className="pointer-events-none absolute inset-0 opacity-70"
          style={{
            background:
              "radial-gradient(600px 300px at 85% -20%, rgba(94,234,212,.45), transparent 60%), radial-gradient(500px 260px at -10% 120%, rgba(20,184,166,.5), transparent 60%)",
          }}
        />
        <div className="relative mx-auto max-w-xl px-5 pb-20 pt-8">
          <div className="text-[11px] font-semibold uppercase tracking-[0.22em] text-brand-100/80">{eyebrow || `${PROJECT_NAME} · Garantías`}</div>
          <h1 className="mt-2 text-[28px] font-semibold leading-tight tracking-tight">{title}</h1>
          {subtitle && <p className="mt-2 max-w-md text-[15px] leading-relaxed text-brand-50/85">{subtitle}</p>}
        </div>
      </header>
      <main className="relative mx-auto -mt-12 max-w-xl px-4 pb-16">{children}</main>
    </div>
  );
}

export function PublicCard({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <section className={`rounded-3xl bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,.04),0_8px_28px_-12px_rgba(15,23,42,.12)] ring-1 ring-slate-900/5 sm:p-6 ${className}`}>{children}</section>;
}

export function Step({ n, title, hint }: { n: number; title: string; hint?: string }) {
  return (
    <div className="mb-4 flex items-start gap-3">
      <span className="mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-600 text-sm font-bold text-white">{n}</span>
      <div>
        <h2 className="text-lg font-semibold leading-tight">{title}</h2>
        {hint && <p className="mt-0.5 text-sm text-slate-500">{hint}</p>}
      </div>
    </div>
  );
}
