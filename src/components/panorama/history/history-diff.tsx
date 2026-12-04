"use client";

import { ArrowRight } from "lucide-react";
import { formatDate } from "@/lib/panorama/format";
import {
  changedFields,
  FIELD_LABELS,
  type HistoryEntity,
  type HistoryEntry,
} from "@/lib/panorama/history";
import { statusInfo } from "@/lib/panorama/lookup";
import { usePanorama } from "@/lib/panorama/store";
import {
  ACTION_STATUS_META,
  PRIORITY_META,
  type ActionStep,
} from "@/lib/panorama/types";
import { cn } from "@/lib/utils";

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Valor de um campo, em texto legível (nomes, rótulos, datas). */
function useFormatValue() {
  const { areas, processes, statuses } = usePanorama();
  return (entity: HistoryEntity, key: string, value: unknown): string => {
    if (value === null || value === undefined || value === "") return "—";
    if (key === "areaId") return areas.find((area) => area.id === value)?.name ?? String(value);
    if (key === "processId") {
      return processes.find((process) => process.id === value)?.name ?? String(value);
    }
    if (entity === "action" && key === "status") {
      return ACTION_STATUS_META[value as keyof typeof ACTION_STATUS_META]?.label ?? String(value);
    }
    if (entity === "process" && key === "status") {
      return statusInfo(String(value), statuses).label;
    }
    if (key === "priority") {
      return PRIORITY_META[value as keyof typeof PRIORITY_META]?.label ?? String(value);
    }
    if (key === "progress") return `${value}%`;
    if (key === "steps" && Array.isArray(value)) {
      const steps = value as ActionStep[];
      if (steps.length === 0) return "Sem etapas";
      const done = steps.filter((step) => step.done).length;
      return `${steps.length} ${steps.length === 1 ? "etapa" : "etapas"} (${done} concluída${done === 1 ? "" : "s"}): ${steps
        .map((step) => `${step.done ? "✓" : "○"} ${step.title || "sem nome"}`)
        .join("; ")}`;
    }
    if (Array.isArray(value)) return value.join(", ") || "—";
    if (typeof value === "string" && ISO_DATE.test(value)) return formatDate(value);
    return String(value);
  };
}

/**
 * O que mudou numa linha do histórico: campo, antes → depois. Na criação e na
 * exclusão, mostra os campos principais da versão que existe.
 */
export function HistoryDiff({
  entry,
  className,
}: {
  entry: HistoryEntry;
  className?: string;
}) {
  const format = useFormatValue();
  const labels = FIELD_LABELS[entry.entity];
  const before = (entry.before ?? null) as Record<string, unknown> | null;
  const after = (entry.after ?? null) as Record<string, unknown> | null;

  const keys =
    entry.kind === "update"
      ? changedFields(entry.entity, before, after)
      : Object.keys(labels).filter((key) => {
          const value = (after ?? before)?.[key];
          return value !== undefined && value !== "" && !(Array.isArray(value) && value.length === 0);
        });

  if (keys.length === 0) {
    return (
      <p className={cn("text-xs text-muted-foreground", className)}>
        Sem diferença nos campos visíveis.
      </p>
    );
  }

  return (
    <dl className={cn("grid gap-2 text-xs", className)}>
      {keys.map((key) => (
        <div key={key} className="grid min-w-0 gap-0.5">
          <dt className="font-medium text-muted-foreground">{labels[key] ?? key}</dt>
          {entry.kind === "update" ? (
            <dd className="flex min-w-0 flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
              <span className="min-w-0 text-muted-foreground line-through decoration-muted-foreground/50 [overflow-wrap:anywhere]">
                {format(entry.entity, key, before?.[key])}
              </span>
              <ArrowRight aria-label="para" className="size-3 shrink-0 self-center text-muted-foreground" />
              <span className="min-w-0 font-medium text-foreground [overflow-wrap:anywhere]">
                {format(entry.entity, key, after?.[key])}
              </span>
            </dd>
          ) : (
            <dd className="min-w-0 text-foreground [overflow-wrap:anywhere]">
              {format(entry.entity, key, (after ?? before)?.[key])}
            </dd>
          )}
        </div>
      ))}
    </dl>
  );
}
