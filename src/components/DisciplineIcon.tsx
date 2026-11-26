import {
  CircleHelp,
  DoorOpen,
  Droplets,
  Flame,
  Hammer,
  Paintbrush,
  Refrigerator,
  ShowerHead,
  Snowflake,
  Wrench,
  Zap,
  type LucideIcon,
} from "lucide-react";

const ICONS: Record<string, LucideIcon> = {
  droplets: Droplets,
  snowflake: Snowflake,
  "shower-head": ShowerHead,
  zap: Zap,
  refrigerator: Refrigerator,
  "door-open": DoorOpen,
  paintbrush: Paintbrush,
  "circle-help": CircleHelp,
  wrench: Wrench,
  flame: Flame,
  hammer: Hammer,
};

export function DisciplineIcon({ icon, className, style }: { icon: string; className?: string; style?: React.CSSProperties }) {
  const I = ICONS[icon] || CircleHelp;
  return <I className={className} style={style} aria-hidden />;
}

/** Ícono dentro de un cuadrito con el color de la disciplina. */
export function DisciplineBadge({ icon, color, size = "md" }: { icon: string; color: string; size?: "sm" | "md" | "lg" }) {
  const box = size === "sm" ? "h-7 w-7 rounded-lg" : size === "lg" ? "h-12 w-12 rounded-2xl" : "h-9 w-9 rounded-xl";
  const ic = size === "sm" ? "h-3.5 w-3.5" : size === "lg" ? "h-6 w-6" : "h-[18px] w-[18px]";
  return (
    <span className={`inline-flex shrink-0 items-center justify-center ${box}`} style={{ background: `${color}22`, color }}>
      <DisciplineIcon icon={icon} className={ic} />
    </span>
  );
}
