"use client";

import { useEffect, useId, useRef, useState } from "react";
import {
  CalendarClock,
  ListChecks,
  MessageSquarePlus,
  MessageSquareText,
  Plus,
  Trash2,
  TriangleAlert,
  UserRound,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { DatePicker } from "@/components/ui/date-picker";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { daysUntil, deadlineLabel, todayISO } from "@/lib/panorama/format";
import { DUE_SOON_DAYS } from "@/lib/panorama/steps";
import { uid } from "@/lib/panorama/store";
import type { ActionStep } from "@/lib/panorama/types";
import { cn } from "@/lib/utils";

/**
 * Campo que cresce com o texto. O CSS `field-sizing: content` já faz isso no
 * Chrome/Edge/Safari; no Firefox (sem suporte) ajusta a altura aqui.
 */
function autosize(element: HTMLTextAreaElement | null) {
  if (!element || CSS.supports("field-sizing", "content")) return;
  element.style.height = "auto";
  element.style.height = `${element.scrollHeight + 2}px`;
}

function newStep(): ActionStep {
  return {
    id: uid("step"),
    title: "",
    responsible: "",
    dueDate: "",
    done: false,
    notes: "",
  };
}

/** Situação do prazo da etapa em aberto: atrasada, perto de vencer ou nada. */
function deadlineTone(step: ActionStep, today: string) {
  if (step.done || !step.dueDate) return null;
  const days = daysUntil(step.dueDate, today);
  if (days < 0) return { tone: "late" as const, label: deadlineLabel(days) };
  if (days <= DUE_SOON_DAYS)
    return { tone: "soon" as const, label: deadlineLabel(days) };
  return null;
}

/**
 * Etapas da ação em formato de checklist: uma linha por etapa (concluir, nome,
 * responsável, prazo), com observações sob demanda. Enter no nome cria a
 * próxima etapa, para dividir a ação sem tirar a mão do teclado.
 */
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
  /** Etapa recém-criada que deve receber o foco no nome. */
  const focusIdRef = useRef<string | null>(null);
  const done = steps.filter((step) => step.done).length;
  const percent = steps.length ? Math.round((done / steps.length) * 100) : 0;
  const hasLocked =
    !canChangeSaved && steps.some((step) => savedIds.has(step.id));
  const canAdd = !readOnly && steps.length < 100;
  const titleId = useId();

  // Depois de renderizar a etapa nova, leva o foco ao nome dela.
  useEffect(() => {
    const id = focusIdRef.current;
    if (!id) return;
    focusIdRef.current = null;
    document
      .querySelector<HTMLInputElement>(`[data-step-title="${id}"]`)
      ?.focus();
  });

  function update(id: string, patch: Partial<ActionStep>) {
    onChange(
      steps.map((step) => (step.id === id ? { ...step, ...patch } : step)),
    );
  }

  function addAfter(index: number) {
    if (!canAdd) return;
    const step = newStep();
    onChange([...steps.slice(0, index + 1), step, ...steps.slice(index + 1)]);
    focusIdRef.current = step.id;
  }

  function remove(id: string) {
    onChange(steps.filter((item) => item.id !== id));
  }

  function showNotes(id: string) {
    setOpenNotes((current) =>
      current.has(id) ? current : new Set(current).add(id),
    );
  }

  return (
    <div
      role="group"
      aria-labelledby={titleId}
      className="grid min-w-0 gap-2.5"
    >
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
        <h3
          id={titleId}
          className="flex items-center gap-1.5 text-sm font-medium"
        >
          <ListChecks
            aria-hidden="true"
            className="size-4 text-muted-foreground"
          />
          Etapas
        </h3>
        {steps.length > 0 ? (
          <div className="ml-auto flex min-w-40 flex-1 items-center gap-2 sm:max-w-64">
            <span
              aria-hidden="true"
              className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted"
            >
              <span
                className={cn(
                  "block h-full rounded-full transition-[width] duration-300 ease-out",
                  done === steps.length ? "bg-emerald-500" : "bg-primary",
                )}
                style={{ width: `${percent}%` }}
              />
            </span>
            <span className="text-xs whitespace-nowrap text-muted-foreground tabular-nums">
              <strong className="font-semibold text-foreground">{done}</strong>{" "}
              de {steps.length} concluídas
            </span>
          </div>
        ) : null}
      </div>

      {steps.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed px-4 py-5 text-center">
          <p className="max-w-md text-xs text-muted-foreground">
            {readOnly
              ? "Esta ação não tem etapas."
              : "Divida a ação em etapas, cada uma com responsável e prazo. Com etapas, o % concluído passa a ser calculado automaticamente."}
          </p>
          {canAdd ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => addAfter(-1)}
            >
              <Plus data-icon="inline-start" />
              Adicionar primeira etapa
            </Button>
          ) : null}
        </div>
      ) : (
        <div className="overflow-hidden rounded-lg border bg-muted/30">
          <ol className="divide-y">
            {steps.map((step, index) => {
              const locked =
                readOnly || (savedIds.has(step.id) && !canChangeSaved);
              const label = `etapa ${index + 1}`;
              const error = errors[step.id];
              const errorId = `${step.id}-error`;
              const deadline = deadlineTone(step, today);
              const notesOpen = Boolean(step.notes) || openNotes.has(step.id);

              return (
                <li
                  key={step.id}
                  className={cn(
                    "grid gap-2 bg-card px-3 py-3 transition-colors",
                    step.done && "bg-card/60",
                    error && "bg-destructive/5",
                  )}
                >
                  {/* Linha 1: concluir · nome (cresce com o texto) · remover */}
                  <div className="flex items-start gap-2">
                    <Checkbox
                      className="mt-2.5"
                      checked={step.done}
                      disabled={readOnly}
                      onCheckedChange={(checked) =>
                        update(step.id, { done: checked })
                      }
                      aria-label={`Concluir ${label}`}
                    />
                    <Textarea
                      data-step-title={step.id}
                      rows={1}
                      value={step.title}
                      maxLength={500}
                      disabled={readOnly}
                      ref={autosize}
                      onChange={(event) => {
                        autosize(event.currentTarget);
                        update(step.id, { title: event.target.value });
                      }}
                      onKeyDown={(event) => {
                        // Enter cria a próxima etapa logo abaixo; o texto
                        // longo quebra a linha sozinho.
                        if (
                          event.key === "Enter" &&
                          !event.shiftKey &&
                          !event.nativeEvent.isComposing
                        ) {
                          event.preventDefault();
                          addAfter(index);
                        }
                      }}
                      placeholder={`Etapa ${index + 1}: o que será feito`}
                      aria-label={`Nome da ${label}`}
                      aria-invalid={Boolean(error)}
                      aria-describedby={error ? errorId : undefined}
                      className={cn(
                        "min-h-9 flex-1 resize-none py-1.5 leading-snug font-medium",
                        step.done && "text-muted-foreground line-through",
                      )}
                    />
                    {locked ? null : (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        className="mt-1 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                        onClick={() => remove(step.id)}
                        aria-label={`Remover ${label}`}
                        title="Remover etapa"
                      >
                        <Trash2 />
                      </Button>
                    )}
                  </div>

                  {/* Linha 2: responsável · prazo · situação do prazo */}
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-2 pl-7">
                    <label className="flex min-w-0 flex-[1_1_12rem] items-center gap-2 sm:max-w-64">
                      <span className="flex shrink-0 items-center gap-1 text-xs text-muted-foreground">
                        <UserRound aria-hidden="true" className="size-3.5" />
                        Responsável
                      </span>
                      <Input
                        value={step.responsible}
                        maxLength={200}
                        disabled={readOnly}
                        onChange={(event) =>
                          update(step.id, { responsible: event.target.value })
                        }
                        placeholder={actionResponsible.trim() || "Responsável"}
                        title="Vazio = o responsável da ação"
                        aria-label={`Responsável da ${label} (vazio = o da ação)`}
                        className="h-8 min-w-0 flex-1"
                      />
                    </label>
                    <div className="flex min-w-0 flex-[1_1_12rem] items-center gap-2 sm:max-w-60">
                      <span className="flex shrink-0 items-center gap-1 text-xs text-muted-foreground">
                        <CalendarClock
                          aria-hidden="true"
                          className="size-3.5"
                        />
                        Prazo
                      </span>
                      <div className="min-w-0 flex-1">
                        <DatePicker
                          value={step.dueDate}
                          min={minDate}
                          max={maxDate}
                          disabled={locked}
                          onValueChange={(dueDate) =>
                            update(step.id, { dueDate })
                          }
                          aria-label={`Prazo da ${label}`}
                          aria-invalid={Boolean(error)}
                          aria-describedby={error ? errorId : undefined}
                          className={cn(
                            deadline?.tone === "late" &&
                              "font-semibold text-destructive",
                          )}
                        />
                      </div>
                    </div>
                    {deadline && !error ? (
                      <span
                        className={cn(
                          "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset",
                          deadline.tone === "late"
                            ? "bg-red-500/10 text-red-700 ring-red-500/25 dark:text-red-300"
                            : "bg-amber-500/10 text-amber-800 ring-amber-500/30 dark:text-amber-300",
                        )}
                      >
                        <CalendarClock aria-hidden="true" className="size-3" />
                        {deadline.label}
                      </span>
                    ) : null}
                  </div>

                  {error ? (
                    <p
                      id={errorId}
                      className="flex items-center gap-1 pl-7 text-xs text-destructive"
                    >
                      <TriangleAlert aria-hidden="true" className="size-3.5" />
                      {error}
                    </p>
                  ) : null}

                  {/* Observações: sempre à vista quando há texto; senão, um botão claro. */}
                  {notesOpen ? (
                    <label className="grid gap-1 pl-7">
                      <span className="flex items-center gap-1 text-xs text-muted-foreground">
                        <MessageSquareText
                          aria-hidden="true"
                          className="size-3.5"
                        />
                        Observações
                      </span>
                      <Textarea
                        value={step.notes}
                        maxLength={2000}
                        disabled={readOnly}
                        // Recém-aberto pelo botão: já começa a digitar.
                        autoFocus={!step.notes}
                        ref={autosize}
                        onBlur={() => {
                          // Vazio ao sair: volta a ser o botão.
                          if (!step.notes.trim()) {
                            setOpenNotes((current) => {
                              const next = new Set(current);
                              next.delete(step.id);
                              return next;
                            });
                          }
                        }}
                        onChange={(event) => {
                          autosize(event.currentTarget);
                          update(step.id, { notes: event.target.value });
                        }}
                        placeholder="Observações ou evidências desta etapa"
                        aria-label={`Observações da ${label}`}
                        className="min-h-14"
                      />
                    </label>
                  ) : readOnly ? null : (
                    <div className="pl-7">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="-ml-2 h-7 text-primary hover:bg-primary/10 hover:text-primary"
                        onClick={() => showNotes(step.id)}
                        aria-label={`Adicionar observação à ${label}`}
                      >
                        <MessageSquarePlus data-icon="inline-start" />
                        Adicionar observação
                      </Button>
                    </div>
                  )}
                </li>
              );
            })}
          </ol>

          {canAdd ? (
            <button
              type="button"
              onClick={() => addAfter(steps.length - 1)}
              className="flex w-full items-center gap-2 border-t bg-card px-3 py-2 text-left text-sm text-muted-foreground outline-none transition-colors hover:bg-muted/50 hover:text-foreground focus-visible:bg-muted/50 focus-visible:text-foreground"
            >
              <Plus aria-hidden="true" className="size-4" />
              Adicionar etapa
              <span className="ml-auto hidden text-[11px] sm:inline">
                ou Enter no nome da etapa
              </span>
            </button>
          ) : null}
        </div>
      )}

      {hasLocked && !readOnly ? (
        <p className="text-xs text-muted-foreground">
          Seu perfil não altera o prazo nem exclui etapas já cadastradas.
        </p>
      ) : null}
    </div>
  );
}
