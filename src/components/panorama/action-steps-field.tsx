"use client";

import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { todayISO } from "@/lib/panorama/format";
import { isStepLate } from "@/lib/panorama/steps";
import { uid } from "@/lib/panorama/store";
import type { ActionStep } from "@/lib/panorama/types";
import { cn } from "@/lib/utils";

/** Etapas da ação, cada uma com prazo, responsável e conclusão. */
export function ActionStepsField({
  steps,
  onChange,
  savedIds,
  canChangeSaved,
  readOnly,
  minDate,
  maxDate,
  actionResponsible,
  errors,
}: {
  steps: ActionStep[];
  onChange: (steps: ActionStep[]) => void;
  /** Etapas já salvas: prazo e exclusão dependem de `canChangeSaved`. */
  savedIds: Set<string>;
  canChangeSaved: boolean;
  readOnly: boolean;
  minDate: string;
  maxDate: string;
  actionResponsible: string;
  /** Mensagem de erro por ID de etapa. */
  errors: Record<string, string>;
}) {
  const today = todayISO();
  const done = steps.filter((step) => step.done).length;
  const hasLocked = !canChangeSaved && steps.some((step) => savedIds.has(step.id));

  function update(id: string, patch: Partial<ActionStep>) {
    onChange(steps.map((step) => (step.id === id ? { ...step, ...patch } : step)));
  }

  return (
    <fieldset className="grid min-w-0 gap-2">
      <legend className="mb-1.5 text-sm font-medium">
        Etapas
        {steps.length > 0 ? (
          <span className="ml-1.5 font-normal text-muted-foreground">
            ({done} de {steps.length} concluídas)
          </span>
        ) : null}
      </legend>

      {steps.length === 0 ? (
        <p className="text-xs text-muted-foreground">
          {readOnly
            ? "Esta ação não tem etapas."
            : "Divida a ação em etapas com prazo próprio. Com etapas, o % concluído é calculado automaticamente."}
        </p>
      ) : (
        <ul className="grid gap-2">
          {steps.map((step, index) => {
            const locked = readOnly || (savedIds.has(step.id) && !canChangeSaved);
            const late = isStepLate(step, today) && Boolean(step.dueDate);
            const label = `etapa ${index + 1}`;
            const error = errors[step.id];
            const errorId = `${step.id}-error`;
            return (
              <li key={step.id} className="rounded-lg border p-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Checkbox
                    checked={step.done}
                    disabled={readOnly}
                    onCheckedChange={(checked) => update(step.id, { done: checked })}
                    aria-label={`Concluir ${label}`}
                  />
                  <Input
                    value={step.title}
                    maxLength={500}
                    disabled={readOnly}
                    onChange={(event) => update(step.id, { title: event.target.value })}
                    placeholder="O que será feito nesta etapa"
                    aria-label={`Nome da ${label}`}
                    aria-invalid={Boolean(error)}
                    aria-describedby={error ? errorId : undefined}
                    className={cn(
                      "min-w-40 flex-1",
                      step.done && "text-muted-foreground line-through",
                    )}
                  />
                  <Input
                    value={step.responsible}
                    maxLength={200}
                    disabled={readOnly}
                    onChange={(event) =>
                      update(step.id, { responsible: event.target.value })
                    }
                    placeholder={actionResponsible.trim() || "Responsável"}
                    aria-label={`Responsável da ${label} (vazio = o da ação)`}
                    className="w-36"
                  />
                  <Input
                    type="date"
                    value={step.dueDate}
                    min={minDate || undefined}
                    max={maxDate || undefined}
                    disabled={locked}
                    onChange={(event) => update(step.id, { dueDate: event.target.value })}
                    aria-label={`Prazo da ${label}`}
                    aria-invalid={Boolean(error)}
                    aria-describedby={error ? errorId : undefined}
                    className={cn("w-36", late && "font-semibold text-destructive")}
                  />
                  {locked ? null : (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      onClick={() => onChange(steps.filter((item) => item.id !== step.id))}
                      aria-label={`Remover ${label}`}
                    >
                      <Trash2 />
                    </Button>
                  )}
                </div>
                {error ? (
                  <p id={errorId} className="mt-1 text-xs text-destructive">
                    {error}
                  </p>
                ) : late ? (
                  <p className="mt-1 text-xs font-medium text-destructive">
                    Etapa atrasada
                  </p>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}

      {hasLocked && !readOnly ? (
        <p className="text-xs text-muted-foreground">
          Seu perfil não altera o prazo nem exclui etapas já cadastradas.
        </p>
      ) : null}

      {readOnly ? null : (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="w-fit"
          disabled={steps.length >= 100}
          onClick={() =>
            onChange([
              ...steps,
              { id: uid("step"), title: "", responsible: "", dueDate: "", done: false },
            ])
          }
        >
          <Plus data-icon="inline-start" />
          Adicionar etapa
        </Button>
      )}
    </fieldset>
  );
}
