import type { LucideIcon } from "lucide-react";
import Link from "next/link";

export function Kpi({
  label,
  value,
  sub,
  color,
  icon: Icon,
  href,
  big = false,
}: {
  label: string;
  value: string | number;
  sub?: string;
  color?: string;
  icon?: LucideIcon;
  href?: string;
  big?: boolean;
}) {
  const body = (
    <div className={`glass relative h-full overflow-hidden rounded-2xl ${big ? "p-6" : "p-4"} transition ${href ? "hover:bg-white/[0.06]" : ""}`}>
      {color && <div className="pointer-events-none absolute -right-8 -top-10 h-28 w-28 rounded-full opacity-25 blur-2xl" style={{ background: color }} />}
      <div className={`flex items-center gap-2 font-medium uppercase tracking-wider text-white/50 ${big ? "text-sm" : "text-xs"}`}>
        {Icon && <Icon className="h-3.5 w-3.5" style={{ color }} />} {label}
      </div>
      <div className={`tabular mt-2 font-semibold tracking-tight ${big ? "text-7xl" : "text-4xl"}`} style={{ color: color && value !== 0 && value !== "0" ? color : "white" }}>
        {value}
      </div>
      {sub && <div className={`mt-1 text-white/40 ${big ? "text-base" : "text-xs"}`}>{sub}</div>}
    </div>
  );
  return href ? (
    <Link href={href} className="block">
      {body}
    </Link>
  ) : (
    body
  );
}
