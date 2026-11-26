"use client";

import { Building2, HardHat, LayoutGrid, LogOut, Monitor, Plus, QrCode, Settings } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "@/app/panel/login/actions";

const LINKS = [
  { href: "/panel", label: "Tablero", icon: LayoutGrid, exact: true },
  { href: "/panel/contratistas", label: "Contratistas", icon: HardHat },
  { href: "/panel/unidades", label: "Unidades", icon: Building2 },
  { href: "/panel/ajustes", label: "Ajustes", icon: Settings },
];

export function PanelNav({ project, user }: { project: string; user: string }) {
  const path = usePathname();
  return (
    <header className="no-print sticky top-0 z-30 border-b border-white/[0.06] bg-ink-950/70 backdrop-blur-xl">
      <div className="mx-auto flex max-w-[1600px] items-center gap-3 px-4 py-3 sm:px-6">
        <Link href="/panel" className="mr-2 flex shrink-0 items-center gap-2.5">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-brand-300 to-brand-600 text-sm font-black text-ink-950">T</span>
          <span className="hidden leading-tight sm:block">
            <span className="block text-[13px] font-semibold text-white">{project}</span>
            <span className="block text-[11px] text-white/45">Post-venta · Garantías</span>
          </span>
        </Link>
        <nav className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto">
          {LINKS.map(({ href, label, icon: I, exact }) => {
            const active = exact ? path === href : path.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                className={`flex shrink-0 items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium transition ${active ? "bg-white/10 text-white" : "text-white/55 hover:bg-white/5 hover:text-white"}`}
              >
                <I className="h-4 w-4" /> {label}
              </Link>
            );
          })}
          <a href="/panel/tv" target="_blank" className="flex shrink-0 items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium text-white/55 hover:bg-white/5 hover:text-white">
            <Monitor className="h-4 w-4" /> Modo TV
          </a>
          <a href="/panel/qr" target="_blank" className="flex shrink-0 items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium text-white/55 hover:bg-white/5 hover:text-white">
            <QrCode className="h-4 w-4" /> QR
          </a>
        </nav>
        <a href="/reclamo?origen=panel" target="_blank" className="btn-brand shrink-0 px-3 py-2">
          <Plus className="h-4 w-4" /> <span className="hidden md:inline">Registrar reclamo</span>
        </a>
        <form action={signOut} className="shrink-0">
          <button className="flex items-center gap-2 rounded-xl px-2.5 py-2 text-sm text-white/45 hover:bg-white/5 hover:text-white" title={`Salir (${user})`}>
            <LogOut className="h-4 w-4" />
          </button>
        </form>
      </div>
    </header>
  );
}
