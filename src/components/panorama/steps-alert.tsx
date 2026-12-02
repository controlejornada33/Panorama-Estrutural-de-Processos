"use client";

import Link from "next/link";
import { useId } from "react";
import { CalendarClock, TriangleAlert } from "lucide-react";
import { daysUntil, deadlineLabel, pluralize } from "@/lib/panorama/format";
import {
  DUE_SOON_DAYS,
  dueSoonSteps,
  lateSteps,
  type StepFilter,
} from "@/lib/panorama/steps";
import type { Action, ActionStep } from "@/lib/panorama/types";
import { cn } from "@/lib/utils";

/** Quantas etapas listar em cada aviso. */
const STEP_LIMIT = 6;

type StepRow = { action: Action; step: ActionStep };

/** Avisos de etapas vencidas (vermelho) e perto de vencer (amarelo). */
export function StepsAlert({
  actions,
  today,
  onOpenAction,
  onShowAll,
  scrollOnMobile = false,
}: {
  actions: Action[];
  today: string;
  onOpenAction: (action: Action) => void;
  /** No celular, uma linha que rola para o lado em vez de várias linhas. */
  scrollOnMobile?: boolean;
  /** Filtra na própria tela; sem ele, um link leva ao Plano de Ação filtrado. */
  onShowAll?: (filter: StepFilter) => void;
}) {
  const late = lateSteps(actions, today);
  const soon = dueSoonSteps(actions, today);

  return (
    <>
      <AlertSection
        tone="late"
        title={`${late.length} ${pluralize(late.length, "etapa vencida", "etapas vencidas")}`}
        rows={late}
        today={today}
        onOpenAction={onOpenAction}
        onShowAll={onShowAll}
        scrollOnMobile={scrollOnMobile}
      />
      <AlertSection
        tone="soon"
        title={`${soon.length} ${pluralize(soon.length, "etapa vence", "etapas vencem")} em até ${DUE_SOON_DAYS} dias`}
        rows={soon}
        today={today}
        onOpenAction={onOpenAction}
        onShowAll={onShowAll}
        scrollOnMobile={scrollOnMobile}
      />
    </>
  );
}

function AlertSection({
  tone,
  title,
  rows,
  today,
  onOpenAction,
  onShowAll,
  scrollOnMobile,
}: {
  scrollOnMobile: boolean;
  tone: "late" | "soon";
  title: string;
  rows: StepRow[];
  today: string;
  onOpenAction: (action: Action) => void;
  onShowAll?: (filter: StepFilter) => void;
}) {
  const titleId = useId();
  if (rows.length === 0) return null;

  const late = tone === "late";
  const filter: StepFilter = late ? "vencidas" : "a-vencer";
  const Icon = late ? TriangleAlert : CalendarClock;
  const textColor = late ? "text-destructive" : "text-amber-700 dark:text-amber-400";

  return (
    <section
      aria-labelledby={titleId}
      className={cn(
        "rounded-xl border p-3 sm:p-4",
        late
          ? "border-destructive/30 bg-destructive/5"
          : "border-amber-500/40 bg-amber-500/5",
      )}
    >
      <div className="flex items-start gap-2.5">
        <Icon aria-hidden="true" className={cn("mt-0.5 size-5 shrink-0", textColor)} />
        <div className="min-w-0 flex-1">
          <h2 id={titleId} className={cn("text-sm font-bold", textColor)}>
            {title}
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Clique em uma etapa para abrir a ação.
          </p>
          <ul
            className={cn(
              "mt-2.5 flex flex-wrap gap-1.5",
              scrollOnMobile &&
                "max-md:flex-nowrap max-md:overflow-x-auto max-md:pb-1 max-md:*:max-w-none max-md:*:shrink-0",
            )}
          >
            {rows.slice(0, STEP_LIMIT).map(({ action, step }) => {
              const responsible = step.responsible || action.responsible;
              return (
                <li key={`${action.id}:${step.id}`} className="max-w-full">
                  <button
                    type="button"
                    title={`${step.title} — ${action.action || action.problem}`}
                    onClick={() => onOpenAction(action)}
                    className={cn(
                      "flex max-w-full items-center gap-1.5 rounded-md border border-border bg-card px-2 py-1 text-xs font-semibold transition-colors",
                      late
                        ? "hover:border-destructive/40 hover:bg-destructive/5"
                        : "hover:border-amber-500/50 hover:bg-amber-500/5",
                    )}
                  >
                    <span className="shrink-0 text-primary">{action.id}</span>
                    <span className="max-w-60 truncate">{step.title}</span>
                    {responsible ? (
                      <span className="max-w-32 truncate font-normal text-muted-foreground">
                        · {responsible}
                      </span>
                    ) : null}
                    <span className={cn("shrink-0", textColor)}>
                      {deadlineLabel(daysUntil(step.dueDate, today))}
                    </span>
                  </button>
                </li>
              );
            })}
            {rows.length > STEP_LIMIT ? (
              <li className="self-center text-xs text-muted-foreground">
                e mais {rows.length - STEP_LIMIT}
              </li>
            ) : null}
            <li className="self-center text-xs font-semibold text-primary">
              {onShowAll ? (
                <button
                  type="button"
                  onClick={() => onShowAll(filter)}
                  className="px-1 hover:underline"
                >
                  Filtrar na lista
                </button>
              ) : (
                <Link
                  href={`/user/plano-de-acao?etapas=${filter}`}
                  className="px-1 no-underline hover:underline"
                >
                  Ver no plano de ação →
                </Link>
              )}
            </li>
          </ul>
        </div>
      </div>
    </section>
  );
}
