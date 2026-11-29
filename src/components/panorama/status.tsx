import {
  CircleCheck,
  CircleX,
  Info,
  TriangleAlert,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import {
  ACTION_STATUS_META,
  DIMENSION_META,
  PRIORITY_META,
  STATUS_META,
  type ActionPriority,
  type ActionStatus,
  type Dimension,
  type ProcessStatus,
} from "@/lib/panorama/types";

const STATUS_ICON: Record<ProcessStatus, LucideIcon> = {
  critico: CircleX,
  alerta: TriangleAlert,
  estruturando: Info,
  funcionando: CircleCheck,
};

const STATUS_COLOR: Record<ProcessStatus, string> = {
  critico: "text-red-600",
  alerta: "text-amber-500",
  estruturando: "text-sky-600",
  funcionando: "text-emerald-600",
};

export function StatusIcon({
  status,
  className,
  size = "md",
}: {
  status: ProcessStatus;
  className?: string;
  size?: "sm" | "md" | "lg";
}) {
  const Icon = STATUS_ICON[status];
  const sizeClass =
    size === "sm" ? "size-4" : size === "lg" ? "size-7" : "size-5";

  return (
    <Icon
      aria-hidden="true"
      className={cn(STATUS_COLOR[status], sizeClass, className)}
    />
  );
}

export function StatusBadge({
  status,
  className,
  showIcon = true,
}: {
  status: ProcessStatus;
  className?: string;
  showIcon?: boolean;
}) {
  const meta = STATUS_META[status];

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] leading-none font-semibold whitespace-nowrap ring-1 ring-inset",
        meta.chipClass,
        className,
      )}
    >
      {showIcon ? <StatusIcon status={status} size="sm" className="size-3" /> : null}
      {meta.label}
    </span>
  );
}

export function StatusDot({
  status,
  className,
}: {
  status: ProcessStatus;
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={cn("inline-block size-2.5 rounded-full", className)}
      style={{ backgroundColor: STATUS_META[status].hex }}
    />
  );
}

export function DimensionChip({
  dimension,
  className,
}: {
  dimension: Dimension;
  className?: string;
}) {
  return (
    <span
      title={DIMENSION_META[dimension].description}
      className={cn(
        "inline-flex items-center rounded border border-border bg-muted/70 px-1 py-0.5 text-[10px] leading-none font-semibold text-muted-foreground",
        className,
      )}
    >
      {DIMENSION_META[dimension].shortLabel}
    </span>
  );
}

export function PriorityBadge({
  priority,
  className,
}: {
  priority: ActionPriority;
  className?: string;
}) {
  const meta = PRIORITY_META[priority];

  return (
    <span
      className={cn(
        "inline-flex items-center rounded-md px-1.5 py-0.5 text-[11px] leading-none font-semibold ring-1 ring-inset",
        meta.className,
        className,
      )}
    >
      {meta.label}
    </span>
  );
}

export function ActionStatusBadge({
  status,
  className,
}: {
  status: ActionStatus;
  className?: string;
}) {
  const meta = ACTION_STATUS_META[status];

  return (
    <span
      className={cn(
        "inline-flex items-center rounded-md px-1.5 py-0.5 text-[11px] leading-none font-semibold whitespace-nowrap ring-1 ring-inset",
        meta.className,
        className,
      )}
    >
      {meta.label}
    </span>
  );
}
