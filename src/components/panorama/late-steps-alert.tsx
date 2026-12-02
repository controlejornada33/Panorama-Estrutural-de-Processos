"use client";

import { TriangleAlert } from "lucide-react";
import { daysUntil, pluralize } from "@/lib/panorama/format";
import { lateSteps } from "@/lib/panorama/steps";
import type { Action } from "@/lib/panorama/types";

/** Quantas etapas listar no aviso. */
const STEP_LIMIT = 6;

/** Aviso de etapas vencidas; cada uma abre a ação a que pertence. */
export function LateStepsAlert({
  actions,
  today,
  onOpenAction,
}: {
  actions: Action[];
  today: string;
  onOpenAction: (action: Action) => void;
}) {
  const late = lateSteps(actions, today);
  if (late.length === 0) return null;

  return (
    <section
      aria-labelledby="late-steps-alert-title"
      className="rounded-xl border border-destructive/30 bg-destructive/5 p-3 sm:p-4"
    >
      <div className="flex items-start gap-2.5">
        <TriangleAlert
          aria-hidden="true"
          className="mt-0.5 size-5 shrink-0 text-destructive"
        />
        <div className="min-w-0 flex-1">
          <h2
            id="late-steps-alert-title"
            className="text-sm font-bold text-destructive"
          >
            {late.length} {pluralize(late.length, "etapa vencida", "etapas vencidas")}
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Clique em uma etapa para abrir a ação.
          </p>
          <ul className="mt-2.5 flex flex-wrap gap-1.5">
            {late.slice(0, STEP_LIMIT).map(({ action, step }) => {
              const days = -daysUntil(step.dueDate, today);
              const responsible = step.responsible || action.responsible;
              return (
                <li key={`${action.id}:${step.id}`} className="max-w-full">
                  <button
                    type="button"
                    title={`${step.title} — ${action.action || action.problem}`}
                    onClick={() => onOpenAction(action)}
                    className="flex max-w-full items-center gap-1.5 rounded-md border border-border bg-card px-2 py-1 text-xs font-semibold transition-colors hover:border-destructive/40 hover:bg-destructive/5"
                  >
                    <span className="shrink-0 text-primary">{action.id}</span>
                    <span className="max-w-60 truncate">{step.title}</span>
                    {responsible ? (
                      <span className="max-w-32 truncate font-normal text-muted-foreground">
                        · {responsible}
                      </span>
                    ) : null}
                    <span className="shrink-0 text-destructive">
                      há {days} {pluralize(days, "dia", "dias")}
                    </span>
                  </button>
                </li>
              );
            })}
            {late.length > STEP_LIMIT ? (
              <li className="self-center text-xs text-muted-foreground">
                e mais {late.length - STEP_LIMIT}
              </li>
            ) : null}
          </ul>
        </div>
      </div>
    </section>
  );
}
