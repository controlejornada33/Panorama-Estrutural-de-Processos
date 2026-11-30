import type { SortingState } from "@tanstack/react-table";

import type { PasteResult } from "@/lib/data-grid-types";

type Assertiveness = "polite" | "assertive";

export interface AnnounceOptions {
  assertiveness?: Assertiveness;
  delay?: number;
}

interface LiveRegion {
  element: HTMLElement;
  pending: string | null;
  timer: ReturnType<typeof setTimeout> | null;
}

interface Announcer {
  root: HTMLElement;
  regions: Record<Assertiveness, LiveRegion>;
  clearTimers: Set<ReturnType<typeof setTimeout>>;
}

export interface SortDescription {
  label: string;
  desc: boolean;
}

export interface RowSelectionChange {
  selectedCount: number;
  isAllSelected: boolean;
  changedCount: number;
  changedRowNumber: number | null;
  isChangedRowSelected: boolean;
}

export interface HistoryChange {
  cellCount: number;
  columnLabel: string | null;
  addedRowCount: number;
  removedRowCount: number;
}

export interface DataGridMessages {
  sorted: (sorting: SortDescription[]) => string;
  rowSelected: (rowNumber: number) => string;
  rowDeselected: (rowNumber: number) => string;
  rowsSelected: (count: number) => string;
  allRowsSelected: (count: number) => string;
  cellsEdited: (count: number, columnLabel: string | null) => string;
  rowsAdded: (count: number) => string;
  rowsDeleted: (count: number) => string;
  undone: (change: string) => string;
  redone: (change: string) => string;
  cellsPasted: (result: PasteResult) => string;
}

const ANNOUNCE_DELAY_MS = 150;
const CLEAR_DELAY_MS = 5000;

let announcer: Announcer | null = null;

export function announce(
  message: string,
  { assertiveness = "polite", delay = ANNOUNCE_DELAY_MS }: AnnounceOptions = {},
) {
  if (!message) return;
  const current = getAnnouncer();
  if (!current) return;

  const region = current.regions[assertiveness];
  region.pending = message;
  if (region.timer !== null) clearTimeout(region.timer);
  region.timer = setTimeout(() => flush(current, region), delay);
}

export function destroyAnnouncer() {
  if (!announcer) return;
  for (const region of Object.values(announcer.regions)) {
    if (region.timer !== null) clearTimeout(region.timer);
  }
  for (const timer of announcer.clearTimers) clearTimeout(timer);
  announcer.root.remove();
  announcer = null;
}

export const defaultDataGridMessages: DataGridMessages = {
  sorted: getSortedMessage,
  rowSelected: (rowNumber) => `Linha ${rowNumber} selecionada`,
  rowDeselected: (rowNumber) => `Linha ${rowNumber} desmarcada`,
  rowsSelected: (count) =>
    count === 0 ? "Nenhuma linha selecionada" : `${pluralize(count, "linha")} selecionada${count === 1 ? "" : "s"}`,
  allRowsSelected: () => "Todas as linhas selecionadas",
  cellsEdited: (count, columnLabel) =>
    count === 1 && columnLabel
      ? `${columnLabel} atualizado`
      : `${pluralize(count, "célula")} atualizada${count === 1 ? "" : "s"}`,
  rowsAdded: (count) => `${pluralize(count, "linha")} adicionada${count === 1 ? "" : "s"}`,
  rowsDeleted: (count) => `${pluralize(count, "linha")} excluída${count === 1 ? "" : "s"}`,
  undone: (change) => `Desfeito: ${change}`,
  redone: (change) => `Refeito: ${change}`,
  cellsPasted: ({ cellCount, addedRowCount, skippedCount }) =>
    [
      `${pluralize(cellCount, "célula")} colada${cellCount === 1 ? "" : "s"}`,
      skippedCount > 0 ? `${skippedCount.toLocaleString("pt-BR")} ignorada${skippedCount === 1 ? "" : "s"}` : "",
      addedRowCount > 0 ? `${pluralize(addedRowCount, "linha")} adicionada${addedRowCount === 1 ? "" : "s"}` : "",
    ]
      .filter(Boolean)
      .join(", "),
};

export function getHistoryMessage(
  messages: DataGridMessages,
  reason: "undo" | "redo",
  { cellCount, columnLabel, addedRowCount, removedRowCount }: HistoryChange,
) {
  const change = [
    cellCount > 0 ? messages.cellsEdited(cellCount, columnLabel) : "",
    addedRowCount > 0 ? messages.rowsAdded(addedRowCount) : "",
    removedRowCount > 0 ? messages.rowsDeleted(removedRowCount) : "",
  ]
    .filter(Boolean)
    .join(", ");
  if (!change) return null;
  return reason === "undo" ? messages.undone(change) : messages.redone(change);
}

export function getRowSelectionMessage(
  messages: DataGridMessages,
  {
    selectedCount,
    isAllSelected,
    changedCount,
    changedRowNumber,
    isChangedRowSelected,
  }: RowSelectionChange,
) {
  if (changedCount === 0) return null;
  if (isAllSelected) return messages.allRowsSelected(selectedCount);
  if (changedCount === 1 && changedRowNumber !== null) {
    return isChangedRowSelected
      ? messages.rowSelected(changedRowNumber)
      : messages.rowDeselected(changedRowNumber);
  }
  return messages.rowsSelected(selectedCount);
}

export function getIsSameCellValue(a: unknown, b: unknown) {
  if (Object.is(a, b)) return true;
  if (getIsEmptyCellValue(a) && getIsEmptyCellValue(b)) return true;
  if (!Array.isArray(a) || !Array.isArray(b)) return false;
  return (
    a.length === b.length && a.every((item, index) => Object.is(item, b[index]))
  );
}

export function getSortingKey(sorting: SortingState) {
  return sorting.map(({ id, desc }) => `${id}:${desc ? "d" : "a"}`).join(",");
}

const visuallyHiddenStyle: Partial<CSSStyleDeclaration> = {
  border: "0",
  clip: "rect(0 0 0 0)",
  clipPath: "inset(50%)",
  height: "1px",
  margin: "-1px",
  overflow: "hidden",
  padding: "0",
  position: "absolute",
  width: "1px",
  whiteSpace: "nowrap",
};

function getAnnouncer() {
  if (typeof document === "undefined") return null;
  if (announcer?.root.isConnected) return announcer;

  const root = document.createElement("div");
  root.dataset.liveAnnouncer = "";
  Object.assign(root.style, visuallyHiddenStyle);
  document.body.prepend(root);

  announcer = {
    root,
    regions: {
      polite: createRegion(root, "polite"),
      assertive: createRegion(root, "assertive"),
    },
    clearTimers: new Set(),
  };
  return announcer;
}

function createRegion(root: HTMLElement, assertiveness: Assertiveness) {
  const element = document.createElement("div");
  element.setAttribute("role", "log");
  element.setAttribute("aria-live", assertiveness);
  element.setAttribute("aria-relevant", "additions");
  element.dataset.liveAnnouncer = assertiveness;
  root.appendChild(element);
  return { element, pending: null, timer: null };
}

function flush(current: Announcer, region: LiveRegion) {
  region.timer = null;
  const message = region.pending;
  region.pending = null;
  if (!message) return;

  const node = document.createElement("div");
  node.textContent = message;
  region.element.appendChild(node);

  const clearTimer = setTimeout(() => {
    current.clearTimers.delete(clearTimer);
    node.remove();
  }, CLEAR_DELAY_MS);
  current.clearTimers.add(clearTimer);
}

function getSortedMessage(sorting: SortDescription[]) {
  if (sorting.length === 0) return "Ordenação removida";
  return `Ordenado por ${sorting
    .map(({ label, desc }) => `${label}, ${desc ? "decrescente" : "crescente"}`)
    .join(", depois por ")}`;
}

function pluralize(count: number, noun: string) {
  return `${count.toLocaleString("pt-BR")} ${noun}${count === 1 ? "" : "s"}`;
}

function getIsEmptyCellValue(value: unknown) {
  return (
    value === null ||
    value === undefined ||
    value === "" ||
    (Array.isArray(value) && value.length === 0)
  );
}
