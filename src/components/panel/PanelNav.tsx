"use client";

import { Building2, ClipboardList, HardHat, Home, LayoutGrid, LogOut, Monitor, Plus, QrCode, Settings, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "@/app/panel/login/actions";

interface NavLink {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Rutas que también marcan este enlace como activo. */
  match?: string[];
  exact?: boolean;
  external?: boolean;
}

/** Secciones del condominio. */
const SECTIONS: NavLink[] = [
  { href: "/panel", label: "Inicio", icon: Home, exact: true },
  { href: "/panel/reclamos", label: "Reclamos", icon: ClipboardList, match: ["/panel/reclamos", "/panel/contratistas"] },
  { href: "/panel/unidades", label: "Unidades", icon: Building2 },
  { href: "/panel/ajustes", label: "Ajustes", icon: Settings },
];

/** Submenú de la sección Reclamos. */
const RECLAMOS: NavLink[] = [
  { href: "/panel/reclamos", label: "Tablero", icon: LayoutGrid, match: ["/panel/reclamos"] },
  { href: "/panel/contratistas", label: "Contratistas", icon: HardHat },
  { href: "/panel/tv", label: "Modo TV", icon: Monitor, external: true },
  { href: "/panel/qr", label: "QR", icon: QrCode, external: true },
];

const isActive = (path: string, l: NavLink) =>
  l.exact ? path === l.href : (l.match ?? [l.href]).some((m) => path === m || path.startsWith(`${m}/`));

function Item({ l, path, small = false }: { l: NavLink; path: string; small?: boolean }) {
  const active = !l.external && isActive(path, l);
  const cls = `flex shrink-0 items-center gap-2 rounded-xl font-medium transition ${small ? "px-2.5 py-1.5 text-[13px]" : "px-3 py-2 text-sm"} ${
    active ? "bg-white/10 text-white" : "text-white/55 hover:bg-white/5 hover:text-white"
  }`;
  const body = (
    <>
      <l.icon className={small ? "h-3.5 w-3.5" : "h-4 w-4"} /> {l.label}
    </>
  );
  return l.external ? (
    <a href={l.href} target="_blank" className={cls}>
      {body}
    </a>
  ) : (
    <Link href={l.href} className={cls} aria-current={active ? "page" : undefined}>
      {body}
    </Link>
  );
}

export function PanelNav({ project, user }: { project: string; user: string }) {
  const path = usePathname();
  const inReclamos = isActive(path, SECTIONS[1]);
  return (
    <header className="no-print sticky top-0 z-30 border-b border-white/[0.06] bg-ink-950/70 backdrop-blur-xl">
      <div className="mx-auto flex max-w-[1600px] items-center gap-3 px-4 py-3 sm:px-6">
        <Link href="/panel" className="mr-2 flex shrink-0 items-center gap-2.5">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-brand-300 to-brand-600 text-sm font-black text-ink-950">T</span>
          <span className="hidden leading-tight sm:block">
            <span className="block text-[13px] font-semibold text-white">{project}</span>
            <span className="block text-[11px] text-white/45">Panel del condominio</span>
          </span>
        </Link>
        <nav className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto">
          {SECTIONS.map((l) => (
            <Item key={l.href} l={l} path={path} />
          ))}
        </nav>
        <form action={signOut} className="shrink-0">
          <button className="flex items-center gap-2 rounded-xl px-2.5 py-2 text-sm text-white/45 hover:bg-white/5 hover:text-white" title={`Salir (${user})`}>
            <LogOut className="h-4 w-4" />
          </button>
        </form>
      </div>
      {inReclamos && (
        <div className="border-t border-white/[0.04]">
          <div className="mx-auto flex max-w-[1600px] items-center gap-1 px-4 py-1.5 sm:px-6">
            <nav className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto">
              {RECLAMOS.map((l) => (
                <Item key={l.href} l={l} path={path} small />
              ))}
            </nav>
            <a href="/reclamo?origen=panel" target="_blank" className="btn-brand shrink-0 px-3 py-1.5 text-[13px]">
              <Plus className="h-4 w-4" /> <span className="hidden md:inline">Registrar reclamo</span>
            </a>
          </div>
        </div>
      )}
    </header>
  );
}
