"use client";

import { cn } from "cn";
import {
  ACTION_STATUS_META,
  type ActionStatus,
} from "@/lib/panorama/types";

/** Ordem de urgência, igual nos tiles do celular e nos chips do desktop. */
const SUMMARY_ORDER = [
  { status: "atrasada", label: "Atrasadas", shortLabel: "Atrasadas" },
  { status: "em-andamento", label: "Em andamento", shortLabel: "Andamento" },
  { status: "pendente", label: "Pendentes", shortLabel: "Pendentes" },
  { status: "concluida", label: "Concluídas", shortLabel: "Concluídas" },
] as const satisfies readonly {
  status: ActionStatus;
  label: string;
  shortLabel: string;
}[];

/**
 * Resumo por status que também filtra: cada botão liga/desliga o status no
 * filtro. Tiles no celular, chips a partir de lg; cores do ACTION_STATUS_META.
 */
export function StatusSummary({
  counts,
  value,
  onValueChange,
  className,
}: {
  counts: Record<ActionStatus, number>;
  value: ActionStatus[];
  onValueChange: (value: ActionStatus[]) => void;
  className?: string;
}) {
  return (
    <div
      role="group"
      aria-label="Filtrar por status"
      className={cn("grid grid-cols-4 gap-2 lg:flex lg:flex-wrap", className)}
    >
      {SUMMARY_ORDER.map((item) => {
        const meta = ACTION_STATUS_META[item.status];
        const active = value.includes(item.status);
        const count = counts[item.status];
        return (
          <button
            key={item.status}
            type="button"
            aria-pressed={active}
            aria-label={`${item.label}: ${count}`}
            onClick={() =>
              onValueChange(
                active
                  ? value.filter((status) => status !== item.status)
                  : [...value, item.status],
              )
            }
            className={cn(
              "flex min-w-0 items-center rounded-xl bg-card ring-1 ring-foreground/10 outline-none transition-[background-color,box-shadow,color] duration-150 ease-out focus-visible:ring-2 focus-visible:ring-ring",
              // Celular/tablet: tile com número em cima.
              "flex-col gap-0.5 px-1 py-2",
              // Desktop: chip compacto em linha.
              "lg:h-8 lg:flex-row lg:gap-1.5 lg:rounded-lg lg:px-2.5 lg:py-0",
              active
                ? cn(meta.className, "ring-2 ring-inset lg:ring-1")
                : "hover:bg-muted",
            )}
          >
            <span className="flex items-center gap-1.5 text-lg leading-tight font-bold tabular-nums lg:order-last lg:text-sm lg:font-semibold">
              <span
                aria-hidden="true"
                className="size-2 rounded-full lg:hidden"
                style={{ backgroundColor: meta.color }}
              />
              {count}
            </span>
            <span
              className={cn(
                "flex max-w-full items-center gap-1.5 truncate text-[11px] lg:text-sm lg:font-medium",
                active ? undefined : "text-muted-foreground",
              )}
            >
              <span
                aria-hidden="true"
                className="size-2 shrink-0 rounded-full max-lg:hidden"
                style={{ backgroundColor: meta.color }}
              />
              <span className="lg:hidden">{item.shortLabel}</span>
              <span className="max-lg:hidden">{item.label}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
