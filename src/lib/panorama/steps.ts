import { daysUntil, formatDate } from "./format";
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

/** A etapa está "perto de vencer" de hoje até este número de dias. */
export const DUE_SOON_DAYS = 3;

/** Etapas em aberto das ações em aberto, por prazo. */
function openSteps(actions: Action[]) {
  return actions
    .filter((action) => action.status !== "concluida")
    .flatMap((action) =>
      action.steps.filter((step) => !step.done).map((step) => ({ action, step })),
    )
    .sort((a, b) => a.step.dueDate.localeCompare(b.step.dueDate));
}

/** Etapas vencidas, da mais antiga para a mais recente. */
export function lateSteps(actions: Action[], today: string) {
  return openSteps(actions).filter(({ step }) => isStepLate(step, today));
}

/** Etapas que vencem de hoje até `DUE_SOON_DAYS` dias, das mais próximas em diante. */
export function dueSoonSteps(actions: Action[], today: string) {
  return openSteps(actions).filter(({ step }) => {
    const days = daysUntil(step.dueDate, today);
    return days >= 0 && days <= DUE_SOON_DAYS;
  });
}

/**
 * Etapas das ações em aberto: totais e, por ação, a etapa da vez. Ordenado pelo
 * prazo dessa etapa, então as atrasadas vêm primeiro.
 */
export function stepsOverview(actions: Action[], today: string) {
  const open = actions.filter((action) => action.status !== "concluida");
  const steps = open.flatMap((action) => action.steps);
  return {
    rows: open
      .flatMap((action) => {
        const next = nextStep(action.steps);
        return next ? [{ action, next }] : [];
      })
      .sort((a, b) => a.next.dueDate.localeCompare(b.next.dueDate)),
    total: steps.length,
    done: steps.filter((step) => step.done).length,
    late: steps.filter((step) => isStepLate(step, today)).length,
    withoutSteps: open.filter((action) => action.steps.length === 0).length,
  };
}

/** Filtro do Plano de Ação por situação das etapas (também em `?etapas=`). */
export const STEP_FILTERS = ["vencidas", "a-vencer", "em-aberto", "sem-etapas"] as const;
export type StepFilter = (typeof STEP_FILTERS)[number];

/** Mesmas regras dos avisos e do Dashboard: ações concluídas ficam de fora. */
export function matchesStepFilter(action: Action, filter: StepFilter, today: string) {
  if (action.status === "concluida") return false;
  switch (filter) {
    case "vencidas":
      return lateSteps([action], today).length > 0;
    case "a-vencer":
      return dueSoonSteps([action], today).length > 0;
    case "em-aberto":
      return action.steps.some((step) => !step.done);
    case "sem-etapas":
      return action.steps.length === 0;
  }
}
