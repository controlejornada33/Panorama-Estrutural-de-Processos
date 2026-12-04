import { todayISO } from "./format";
import type { Action, ActionStatus } from "./types";

/**
 * Status de ação exibido x status salvo.
 *
 * "Atrasada" não é escolhida por ninguém: vem do prazo. Uma ação está atrasada
 * quando não foi concluída e o prazo (`dueDate`) é anterior a hoje (data local).
 * O banco guarda só o status escolhido (pendente, em andamento ou concluída);
 * registros antigos ainda podem ter "atrasada" salvo e continuam sendo lidos.
 */

/** Status que o usuário pode escolher (diálogo, grade e colunas do quadro). */
export const MANUAL_ACTION_STATUSES = [
  "pendente",
  "em-andamento",
  "concluida",
] as const satisfies readonly ActionStatus[];

export type ManualActionStatus = (typeof MANUAL_ACTION_STATUSES)[number];

export function isManualActionStatus(
  status: string,
): status is ManualActionStatus {
  return (MANUAL_ACTION_STATUSES as readonly string[]).includes(status);
}

/**
 * Status salvo, sem o "atrasada" legado. Quem marcava "atrasada" à mão já tinha
 * começado a ação, então o equivalente mais fiel é "em andamento". Se o prazo
 * continuar vencido, a tela segue mostrando "Atrasada" (ver `effectiveActionStatus`).
 */
export function storedActionStatus(status: ActionStatus): ManualActionStatus {
  return isManualActionStatus(status) ? status : "em-andamento";
}

/** Não concluída e com prazo antes de hoje (`today` no formato AAAA-MM-DD). */
export function isActionOverdue(
  action: Pick<Action, "status" | "dueDate">,
  today: string = todayISO(),
): boolean {
  if (action.status === "concluida" || !action.dueDate) return false;
  return action.dueDate.slice(0, 10) < today;
}

/** Status mostrado em contadores, filtros, selos e colunas do quadro. */
export function effectiveActionStatus(
  action: Pick<Action, "status" | "dueDate">,
  today: string = todayISO(),
): ActionStatus {
  if (action.status === "concluida") return "concluida";
  if (isActionOverdue(action, today)) return "atrasada";
  return storedActionStatus(action.status);
}

/** Quantas ações há em cada status exibido. */
export function countByEffectiveStatus(
  actions: Pick<Action, "status" | "dueDate">[],
  today: string = todayISO(),
): Record<ActionStatus, number> {
  const counts: Record<ActionStatus, number> = {
    pendente: 0,
    "em-andamento": 0,
    concluida: 0,
    atrasada: 0,
  };
  for (const action of actions) counts[effectiveActionStatus(action, today)] += 1;
  return counts;
}
