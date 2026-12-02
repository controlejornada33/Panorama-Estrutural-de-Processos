"use client";

import { useState } from "react";
import { MessageSquarePlus, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { DatePicker } from "@/components/ui/date-picker";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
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
  /** Etapas com o campo de observações aberto, mesmo que vazio. */
  const [openNotes, setOpenNotes] = useState<Set<string>>(new Set());
  const done = steps.filter((step) => step.done).length;
  const hasLocked = !canChangeSaved && steps.some((step) => savedIds.has(step.id));

  function update(id: string, patch: Partial<ActionStep>) {
    onChange(steps.map((step) => (step.id === id ? { ...step, ...patch } : step)));
  }

  function showNotes(id: string) {
    setOpenNotes((current) => (current.has(id) ? current : new Set(current).add(id)));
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
                <div className="flex flex-wrap items-end gap-2">
                  <Checkbox
                    className="mb-2"
                    checked={step.done}
                    disabled={readOnly}
                    onCheckedChange={(checked) => update(step.id, { done: checked })}
                    aria-label={`Concluir ${label}`}
                  />
                  <label className="grid min-w-40 flex-1 gap-1 max-sm:order-1">
                    <span className="text-xs text-muted-foreground">Etapa {index + 1}</span>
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
                        step.done && "text-muted-foreground line-through",
                      )}
                    />
                  </label>
                  <label className="grid w-36 gap-1 max-sm:order-3 max-sm:w-auto max-sm:min-w-0 max-sm:flex-[1_1_40%]">
                    <span className="text-xs text-muted-foreground">Responsável</span>
                    <Input
                      value={step.responsible}
                      maxLength={200}
                      disabled={readOnly}
                      onChange={(event) =>
                        update(step.id, { responsible: event.target.value })
                      }
                      placeholder={actionResponsible.trim() || "Responsável"}
                      aria-label={`Responsável da ${label} (vazio = o da ação)`}
                    />
                  </label>
                  <div className="grid w-36 gap-1 max-sm:order-3 max-sm:w-auto max-sm:min-w-0 max-sm:flex-[1_1_40%]">
                    <span className="text-xs text-muted-foreground">Prazo da etapa</span>
                    <DatePicker
                      value={step.dueDate}
                      min={minDate}
                      max={maxDate}
                      disabled={locked}
                      onValueChange={(dueDate) => update(step.id, { dueDate })}
                      aria-label={`Prazo da ${label}`}
                      aria-invalid={Boolean(error)}
                      aria-describedby={error ? errorId : undefined}
                      className={cn(late && "font-semibold text-destructive")}
                    />
                  </div>
                  {locked ? null : (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      className="max-sm:order-2"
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
                {step.notes || openNotes.has(step.id) ? (
                  <label className="mt-2 grid gap-1">
                    <span className="text-xs text-muted-foreground">Observações</span>
                    <Textarea
                      value={step.notes}
                      maxLength={2000}
                      disabled={readOnly}
                      // Recém-aberto pelo botão: já começa a digitar.
                      autoFocus={!step.notes}
                      // Mantém o campo visível se o texto for apagado.
                      onFocus={() => showNotes(step.id)}
                      onChange={(event) => update(step.id, { notes: event.target.value })}
                      placeholder="Observações ou evidências desta etapa"
                      aria-label={`Observações da ${label}`}
                    />
                  </label>
                ) : readOnly ? null : (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="mt-1 text-muted-foreground"
                    onClick={() => showNotes(step.id)}
                    aria-label={`Adicionar observação à ${label}`}
                  >
                    <MessageSquarePlus data-icon="inline-start" />
                    Adicionar observação
                  </Button>
                )}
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
              {
                id: uid("step"),
                title: "",
                responsible: "",
                dueDate: "",
                done: false,
                notes: "",
              },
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
