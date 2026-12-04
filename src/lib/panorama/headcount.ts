import { z } from "zod";
import { editableScope, type PanoramaAccess } from "./access-rules";
import type { PanoramaData } from "./types";

/**
 * Pessoas: compara as pessoas que cada processo tem (por escala) com o
 * objetivo definido. Regras puras, usadas pela tela e pela rota
 * `/api/demograma`.
 */

/** Escala de trabalho (ex.: 6x1, 12x36). */
export type WorkShift = { id: string; name: string; description: string };

export type HeadcountData = {
  shifts: WorkShift[];
  targets: { processId: string; target: number }[];
  /** A linha é o vínculo da escala com o processo, mesmo com 0 pessoas. */
  counts: { processId: string; shiftId: string; people: number }[];
};

export const MAX_PEOPLE = 99_999;

/** Tamanho do maior valor formatado em pt-BR ("99.999"), para o `maxLength` do campo. */
export const MAX_PEOPLE_INPUT_LENGTH = MAX_PEOPLE.toLocaleString("pt-BR").length;

// ----------------------------------------------------------------- validação

const peopleSchema = z.number().int().min(0).max(MAX_PEOPLE);

/** Um campo da grade por vez, para não sobrescrever o que outra pessoa salvou. */
export const headcountChangeSchema = z.union([
  // `null` apaga o objetivo.
  z.strictObject({ processId: z.string().min(1), target: peopleSchema.nullable() }),
  z.strictObject({
    processId: z.string().min(1),
    shiftId: z.string().min(1),
    // Número vincula a escala ao processo; `null` desvincula.
    people: peopleSchema.nullable(),
  }),
]);

export type HeadcountChange = z.infer<typeof headcountChangeSchema>;

export const workShiftInputSchema = z.object({
  name: z.string().trim().min(1, "Informe o nome da escala.").max(60),
  description: z.string().trim().max(200).default(""),
});

export type WorkShiftInput = z.infer<typeof workShiftInputSchema>;

/**
 * Criação: o `id` gerado pela tela identifica o envio, então repeti-lo não cria
 * outra escala. Ausente em clientes antigos (app desktop).
 */
export const workShiftCreateSchema = workShiftInputSchema.extend({
  id: z.string().min(1).max(100).optional(),
});

/** Sem acentos, minúsculo e aparado: compara nomes e serve para busca. */
export function normalizeName(value: string) {
  return value
    .trim()
    .toLocaleLowerCase("pt-BR")
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "");
}

/** Já existe outra escala com esse nome (ignora acentos e maiúsculas)? */
export function isShiftNameTaken(shifts: WorkShift[], name: string, exceptId?: string) {
  return shifts.some(
    (shift) => shift.id !== exceptId && normalizeName(shift.name) === normalizeName(name),
  );
}

/**
 * Texto digitado na grade → número; vazio = `null`; inválido = `undefined`.
 * Aceita "." como separador de milhar em grupos válidos ("1.000").
 */
export function parsePeople(text: string): number | null | undefined {
  const trimmed = text.trim();
  if (!trimmed) return null;
  if (!/^(\d+|\d{1,3}(\.\d{3})+)$/.test(trimmed)) return undefined;
  const value = Number(trimmed.replaceAll(".", ""));
  return value <= MAX_PEOPLE ? value : undefined;
}

// -------------------------------------------------------------------- acesso

/** Só os processos visíveis para o usuário; as escalas são globais. */
export function scopeHeadcount(data: HeadcountData, visible: PanoramaData): HeadcountData {
  const ids = new Set(visible.processes.map((process) => process.id));
  return {
    shifts: data.shifts,
    targets: data.targets.filter((row) => ids.has(row.processId)),
    counts: data.counts.filter((row) => ids.has(row.processId)),
  };
}

/**
 * Motivo da recusa da alteração, ou `null`. `visible` já vem recortado pelo
 * escopo; `linked` = a escala já está vinculada ao processo.
 */
export function headcountDenied(
  change: HeadcountChange,
  visible: PanoramaData,
  access: PanoramaAccess,
  linked: boolean,
): string | null {
  if (!visible.processes.some((process) => process.id === change.processId)) {
    return "Processo não encontrado ou não liberado para você.";
  }
  if ("target" in change) {
    if (!access.headcount.updateTarget) {
      return "Seu perfil não pode alterar o objetivo do processo.";
    }
  } else if (!access.headcount.update) {
    return "Seu perfil não pode alterar o quadro de pessoas.";
  } else if ((!linked || change.people === null) && !access.headcount.manageShifts) {
    return "Seu perfil não pode vincular ou desvincular escalas do processo.";
  }
  const editable = editableScope(visible, access);
  return !editable || editable.processIds.has(change.processId)
    ? null
    : "Você tem acesso somente para visualizar este processo.";
}

// ------------------------------------------------------------------- cálculo

export type HeadcountSituation = "contratar" | "excedente" | "adequado" | "sem-objetivo";

export const HEADCOUNT_SITUATIONS: HeadcountSituation[] = [
  "contratar",
  "excedente",
  "adequado",
  "sem-objetivo",
];

export function headcountSituation(current: number, target: number | null): HeadcountSituation {
  if (target === null) return "sem-objetivo";
  if (current < target) return "contratar";
  return current > target ? "excedente" : "adequado";
}

export type HeadcountRow = {
  processId: string;
  /** Pessoas por escala vinculada (`shiftId`). */
  byShift: Record<string, number>;
  current: number;
  target: number | null;
  /** Atual − objetivo: negativo = faltam pessoas. `null` sem objetivo. */
  difference: number | null;
  situation: HeadcountSituation;
};

export function headcountRows(processIds: string[], data: HeadcountData): HeadcountRow[] {
  const targets = new Map(data.targets.map((row) => [row.processId, row.target]));
  const shiftIds = new Set(data.shifts.map((shift) => shift.id));
  const counts = new Map<string, Record<string, number>>();
  for (const row of data.counts) {
    if (!shiftIds.has(row.shiftId)) continue;
    const byShift = counts.get(row.processId) ?? {};
    byShift[row.shiftId] = row.people;
    counts.set(row.processId, byShift);
  }

  return processIds.map((processId) => {
    const byShift = counts.get(processId) ?? {};
    const current = Object.values(byShift).reduce((sum, people) => sum + people, 0);
    const target = targets.get(processId) ?? null;
    return {
      processId,
      byShift,
      current,
      target,
      difference: target === null ? null : current - target,
      situation: headcountSituation(current, target),
    };
  });
}

/**
 * Totais. Faltas e sobras são somadas por processo, sem se compensarem: sobrar
 * gente num processo não elimina a necessidade de contratar em outro.
 */
export function headcountTotals(rows: HeadcountRow[]) {
  const totals = {
    current: 0,
    target: 0,
    missing: 0,
    surplus: 0,
    byShift: {} as Record<string, number>,
    bySituation: { contratar: 0, excedente: 0, adequado: 0, "sem-objetivo": 0 } as Record<
      HeadcountSituation,
      number
    >,
  };
  for (const row of rows) {
    totals.current += row.current;
    totals.target += row.target ?? 0;
    totals.missing += Math.max(0, -(row.difference ?? 0));
    totals.surplus += Math.max(0, row.difference ?? 0);
    totals.bySituation[row.situation] += 1;
    for (const [shiftId, people] of Object.entries(row.byShift)) {
      totals.byShift[shiftId] = (totals.byShift[shiftId] ?? 0) + people;
    }
  }
  return totals;
}

/** Aplica a alteração localmente (atualização otimista da tela). */
export function applyHeadcountChange(data: HeadcountData, change: HeadcountChange): HeadcountData {
  const { processId } = change;
  if ("target" in change) {
    const targets = data.targets.filter((row) => row.processId !== processId);
    if (change.target !== null) targets.push({ processId, target: change.target });
    return { ...data, targets };
  }
  const { shiftId, people } = change;
  const counts = data.counts.filter(
    (row) => row.processId !== processId || row.shiftId !== shiftId,
  );
  if (people !== null) counts.push({ processId, shiftId, people });
  return { ...data, counts };
}
