"use client";

import { cn } from "@/lib/utils";
import { getIcon } from "@/lib/panorama/icons";
import { dimensionInfo, statusInfo } from "@/lib/panorama/lookup";
import { usePanorama } from "@/lib/panorama/store";
import {
  ACTION_STATUS_META,
  PRIORITY_META,
  STATUS_META,
  type ActionPriority,
  type ActionStatus,
} from "@/lib/panorama/types";

/** Ícone e cor sempre vêm do catálogo salvo no admin. */
function useStatusInfo(status: string) {
  const { statuses } = usePanorama();
  return statusInfo(status, statuses);
}

export function StatusIcon({
  status,
  className,
  size = "md",
}: {
  status: string;
  className?: string;
  size?: "sm" | "md" | "lg";
}) {
  const info = useStatusInfo(status);
  const Icon = getIcon(info.icon);
  const sizeClass =
    size === "sm" ? "size-4" : size === "lg" ? "size-7" : "size-5";

  return (
    <Icon
      aria-hidden="true"
      className={cn(sizeClass, className)}
      style={{ color: info.hex }}
    />
  );
}

export function StatusBadge({
  status,
  className,
  showIcon = true,
}: {
  status: string;
  className?: string;
  showIcon?: boolean;
}) {
  const info = useStatusInfo(status);
  const fallbackClass = STATUS_META[status]?.chipClass;

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] leading-none font-semibold whitespace-nowrap ring-1 ring-inset",
        fallbackClass ?? "bg-muted text-muted-foreground ring-border",
        className,
      )}
      style={
        fallbackClass
          ? undefined
          : {
              backgroundColor: `${info.hex}1a`,
              color: info.hex,
              boxShadow: `inset 0 0 0 1px ${info.hex}55`,
            }
      }
    >
      {showIcon ? <StatusIcon status={status} size="sm" className="size-3" /> : null}
      {info.label}
    </span>
  );
}

export function StatusDot({
  status,
  className,
}: {
  status: string;
  className?: string;
}) {
  const info = useStatusInfo(status);

  return (
    <span
      aria-hidden="true"
      className={cn("inline-block size-2.5 rounded-full", className)}
      style={{ backgroundColor: info.hex }}
    />
  );
}

export function DimensionChip({
  dimension,
  className,
}: {
  dimension: string;
  className?: string;
}) {
  const { dimensionsCatalog } = usePanorama();
  const info = dimensionInfo(dimension, dimensionsCatalog);

  return (
    <span
      title={info.description}
      className={cn(
        "inline-flex items-center rounded border border-border bg-muted/70 px-1 py-0.5 text-[10px] leading-none font-semibold text-muted-foreground",
        className,
      )}
    >
      {info.shortLabel}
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
