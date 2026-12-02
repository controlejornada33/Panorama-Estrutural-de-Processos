import { formatDate } from "./format";
import type { Action, ActionStep } from "./types";

/**
 * Regras puras das etapas de uma ação, usadas pelas telas e pelo servidor.
 */

type WithProgress = Pick<Action, "steps" | "progress" | "status">;

/**
 * Com etapas, o % e a conclusão da ação vêm delas. Sem etapas, nada muda
 * (preenchimento manual).
 */
export function applySteps<T extends WithProgress>(action: T): T {
  const total = action.steps.length;
  if (total === 0) return action;
  const done = action.steps.filter((step) => step.done).length;
  // Arredonda para baixo: 100% só com todas as etapas concluídas.
  const progress = Math.floor((done / total) * 100);
  let status = action.status;
  if (done === total) status = "concluida";
  else if (status === "concluida") status = "em-andamento";
  else if (status === "pendente" && done > 0) status = "em-andamento";
  return { ...action, progress, status };
}

/** Motivo de o prazo da etapa não caber na ação, ou `null`. Data vazia na ação não limita. */
export function stepDueDateError(
  step: Pick<ActionStep, "dueDate">,
  action: Pick<Action, "startDate" | "dueDate">,
): string | null {
  if (!step.dueDate) return "Informe o prazo da etapa.";
  if (action.startDate && step.dueDate < action.startDate) {
    return `O prazo da etapa não pode ser antes do início da ação (${formatDate(action.startDate)}).`;
  }
  if (action.dueDate && step.dueDate > action.dueDate) {
    return `O prazo da etapa não pode passar do prazo limite da ação (${formatDate(action.dueDate)}).`;
  }
  return null;
}

/** Primeiro problema de prazo entre as etapas da ação, ou `null`. */
export function stepsError(
  action: Pick<Action, "steps" | "startDate" | "dueDate">,
): string | null {
  for (const step of action.steps) {
    const error = stepDueDateError(step, action);
    if (error) return `Etapa "${step.title}": ${error}`;
  }
  return null;
}

export function isStepLate(step: ActionStep, today: string) {
  return !step.done && step.dueDate < today;
}

/** Etapa em aberto com o prazo mais próximo. */
export function nextStep(steps: ActionStep[]): ActionStep | undefined {
  return steps
    .filter((step) => !step.done)
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))[0];
}
