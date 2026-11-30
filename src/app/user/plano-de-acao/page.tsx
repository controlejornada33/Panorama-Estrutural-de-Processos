"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";
import { useSearchParams } from "next/navigation";
import type { ColumnDef } from "@tanstack/react-table";
import {
  FileSpreadsheet,
  Plus,
  Search,
  SignalHigh,
  SignalLow,
  SignalMedium,
  Trash2,
  X,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogClose,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Combobox,
  createComboboxItems,
  ComboboxInput,
  ComboboxContent,
  ComboboxList,
  ComboboxItem,
  ComboboxEmpty,
} from "@/components/ui/combobox";
import { DataGrid } from "@/components/data-grid/data-grid";
import { DataGridKeyboardShortcuts } from "@/components/data-grid/data-grid-keyboard-shortcuts";
import { DataGridRowHeightMenu } from "@/components/data-grid/data-grid-row-height-menu";
import { DataGridSortMenu } from "@/components/data-grid/data-grid-sort-menu";
import { DataGridViewMenu } from "@/components/data-grid/data-grid-view-menu";
import { getDataGridActionsColumn } from "@/components/data-grid/data-grid-actions-column";
import { getDataGridSelectColumn } from "@/components/data-grid/data-grid-select-column";
import { useDataGrid } from "@/hooks/use-data-grid";
import type { DataGridFeatures } from "@/lib/data-grid-features";
import { PanoramaShell } from "@/components/panorama/panorama-shell";
import { ActionDialog } from "@/components/panorama/action-dialog";
import { usePanorama } from "@/lib/panorama/store";
import { exportActionsXlsx } from "@/lib/panorama/export-xlsx";
import type { DataChangeDetails } from "@/lib/data-grid-types";
import {
  ACTION_PRIORITIES,
  ACTION_STATUSES,
  ACTION_STATUS_META,
  PRIORITY_META,
  type Action,
  type ActionInput,
  type ActionPriority,
  type ActionStatus,
} from "@/lib/panorama/types";

type ActionDialogState = { action: Action | null } | null;

// Ícone de "sinal" por nível (padrão Linear/Jira): a prioridade fica legível
// mesmo sem depender só da cor.
const PRIORITY_ICONS: Record<ActionPriority, LucideIcon> = {
  alta: SignalHigh,
  media: SignalMedium,
  baixa: SignalLow,
};

function toActionInput(action: Action): ActionInput {
  return {
    processId: action.processId,
    areaId: action.areaId,
    problem: action.problem,
    action: action.action,
    responsible: action.responsible,
    priority: action.priority,
    status: action.status,
    startDate: action.startDate,
    dueDate: action.dueDate,
    progress: Math.min(100, Math.max(0, Math.round(action.progress || 0))),
    notes: action.notes,
  };
}

function getSelectedActions(
  rowSelection: Record<string, boolean>,
  actionById: Map<string, Action>,
): Action[] {
  return Object.entries(rowSelection)
    .filter(([, selected]) => selected)
    .map(([id]) => actionById.get(id))
    .filter((action): action is Action => action !== undefined);
}

export default function PlanoDeAcaoPage() {
  const { areas, processes, actions, removeActions, updateAction } =
    usePanorama();

  const searchParams = useSearchParams();

  const [search, setSearch] = useState("");
  const [areaFilter, setAreaFilter] = useState("todas");
  const requestedArea = searchParams.get("area");

  useEffect(() => {
    setAreaFilter(
      requestedArea && requestedArea !== "todas" ? requestedArea : "todas",
    );
  }, [requestedArea]);
  const [processFilter, setProcessFilter] = useState("todos");
  const [statusFilter, setStatusFilter] = useState<"todos" | ActionStatus>(
    "todos",
  );
  const [priorityFilter, setPriorityFilter] = useState<
    "todas" | ActionPriority
  >("todas");
  const [dialog, setDialog] = useState<ActionDialogState>(null);
  const [deleteTargets, setDeleteTargets] = useState<Action[]>([]);

  const areaById = useMemo(
    () => new Map(areas.map((area) => [area.id, area])),
    [areas],
  );
  const processById = useMemo(
    () => new Map(processes.map((process) => [process.id, process])),
    [processes],
  );
  const actionById = useMemo(
    () => new Map(actions.map((action) => [action.id, action])),
    [actions],
  );

  const concluded = actions.filter(
    (action) => action.status === "concluida",
  ).length;
  const inProgress = actions.filter(
    (action) => action.status === "em-andamento",
  ).length;
  const late = actions.filter((action) => action.status === "atrasada").length;

  const processOptions = processes.filter(
    (process) => areaFilter === "todas" || process.areaId === areaFilter,
  );

  const areaItems = useMemo(
    () =>
      createComboboxItems(
        [
          { value: "todas", label: `Todas as Áreas (${areas.length})` },
          ...areas.map((area) => ({ value: area.id, label: area.name })),
        ],
        { getValue: (option) => option.value, getLabel: (option) => option.label },
      ),
    [areas],
  );

  const processItems = useMemo(
    () =>
      createComboboxItems(
        [
          {
            value: "todos",
            label: `Todos os Processos (${processOptions.length})`,
          },
          ...processOptions.map((process) => ({
            value: process.id,
            label: process.name,
          })),
        ],
        { getValue: (option) => option.value, getLabel: (option) => option.label },
      ),
    [processOptions],
  );

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();

    return actions.filter((action) => {
      if (areaFilter !== "todas" && action.areaId !== areaFilter) return false;
      if (processFilter !== "todos" && action.processId !== processFilter) {
        return false;
      }
      if (statusFilter !== "todos" && action.status !== statusFilter) {
        return false;
      }
      if (priorityFilter !== "todas" && action.priority !== priorityFilter) {
        return false;
      }
      if (!term) return true;

      const areaName = areaById.get(action.areaId)?.name ?? "";
      const processName = processById.get(action.processId)?.name ?? "";
      return [
        action.id,
        action.problem,
        action.action,
        action.responsible,
        areaName,
        processName,
      ]
        .join(" ")
        .toLowerCase()
        .includes(term);
    });
  }, [
    actions,
    areaById,
    areaFilter,
    priorityFilter,
    processById,
    processFilter,
    search,
    statusFilter,
  ]);

  const filtersActive =
    search.trim() !== "" ||
    areaFilter !== "todas" ||
    processFilter !== "todos" ||
    statusFilter !== "todos" ||
    priorityFilter !== "todas";

  const handleExport = useCallback(
    (items: Action[]) => {
      void exportActionsXlsx(items, areaById, processById);
    },
    [areaById, processById],
  );

  const handleDataChange = useCallback(
    (nextData: Action[], details: DataChangeDetails<Action>) => {
      if (details.reason === "add-rows" || details.reason === "delete-rows") {
        return;
      }

      const changedColumns = new Map<string, Set<string>>();
      for (const change of details.changes) {
        const columns = changedColumns.get(change.rowId) ?? new Set<string>();
        columns.add(change.columnId);
        changedColumns.set(change.rowId, columns);
      }

      for (const [id, columns] of changedColumns) {
        const current = actionById.get(id);
        const next = nextData.find((action) => action.id === id);
        if (!current || !next) continue;

        const input = toActionInput(next);

        if (columns.has("processId")) {
          // Ao trocar o processo, a área acompanha a área do processo escolhido.
          const process = processes.find((item) => item.id === input.processId);
          if (process) input.areaId = process.areaId;
        } else if (columns.has("areaId")) {
          // Ao trocar a área, mantém o processo só se ele pertencer à nova área.
          const process = processes.find((item) => item.id === input.processId);
          if (!process || process.areaId !== input.areaId) {
            input.processId =
              processes.find((item) => item.areaId === input.areaId)?.id ?? "";
          }
        }

        if (columns.has("status") && input.status === "concluida") {
          input.progress = 100;
        }
        if (columns.has("progress")) {
          if (input.progress === 100) input.status = "concluida";
          else if (current.status === "concluida") input.status = "em-andamento";
        }

        updateAction(id, input);
      }
    },
    [actionById, processes, updateAction],
  );

  const columns = useMemo<ColumnDef<DataGridFeatures, Action>[]>(
    () => [
      getDataGridSelectColumn<Action>({ size: 44 }),
      {
        id: "id",
        accessorKey: "id",
        header: "ID",
        size: 92,
        minSize: 80,
        meta: { label: "ID" },
        cell: ({ row }) => (
          <button
            type="button"
            data-slot="data-grid-cell-content"
            title={`Editar ação ${row.original.id}`}
            onClick={(event) => {
              event.stopPropagation();
              setDialog({ action: row.original });
            }}
            className="rounded text-xs font-bold text-primary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring/50"
          >
            {row.original.id}
          </button>
        ),
      },
      {
        id: "problem",
        accessorKey: "problem",
        header: "Problema / oportunidade",
        size: 260,
        minSize: 180,
        meta: { label: "Problema / oportunidade", variant: "long-text" },
      },
      {
        // O id precisa ser igual à chave do dado: a grade grava a edição em row[id].
        id: "areaId",
        accessorKey: "areaId",
        header: "Área",
        size: 150,
        minSize: 110,
        meta: {
          label: "Área",
          variant: "select",
          options: areas.map((area) => ({
            label: area.name,
            value: area.id,
            color: area.color,
          })),
        },
      },
      {
        id: "processId",
        accessorKey: "processId",
        header: "Processo relacionado",
        size: 220,
        minSize: 150,
        meta: {
          label: "Processo relacionado",
          variant: "select",
          options: processes.map((process) => ({
            label: process.name,
            value: process.id,
            color: areaById.get(process.areaId)?.color,
          })),
          // Só lista os processos da área da ação (se houver área definida).
          filterOption: (option, row) => {
            const areaId = (row as Action).areaId;
            if (!areaId) return true;
            return processById.get(option.value)?.areaId === areaId;
          },
        },
      },
      {
        id: "action",
        accessorKey: "action",
        header: "Ação proposta",
        size: 280,
        minSize: 180,
        meta: { label: "Ação proposta", variant: "long-text" },
      },
      {
        id: "responsible",
        accessorKey: "responsible",
        header: "Responsável",
        size: 160,
        minSize: 120,
        meta: { label: "Responsável", variant: "text" },
      },
      {
        id: "priority",
        accessorKey: "priority",
        header: "Prioridade",
        size: 110,
        minSize: 90,
        meta: {
          label: "Prioridade",
          variant: "select",
          options: ACTION_PRIORITIES.map((priority) => ({
            label: PRIORITY_META[priority].label,
            value: priority,
            color: PRIORITY_META[priority].color,
            icon: PRIORITY_ICONS[priority],
          })),
        },
      },
      {
        id: "startDate",
        accessorKey: "startDate",
        header: "Início",
        size: 110,
        minSize: 100,
        meta: { label: "Início", variant: "date" },
      },
      {
        id: "status",
        accessorKey: "status",
        header: "Status",
        size: 130,
        minSize: 110,
        meta: {
          label: "Status",
          variant: "select",
          options: ACTION_STATUSES.map((status) => ({
            label: ACTION_STATUS_META[status].label,
            value: status,
            color: ACTION_STATUS_META[status].color,
          })),
        },
      },
      {
        id: "dueDate",
        accessorKey: "dueDate",
        header: "Prazo",
        size: 110,
        minSize: 100,
        meta: { label: "Prazo", variant: "date" },
      },
      {
        id: "progress",
        accessorKey: "progress",
        header: "% concluído",
        size: 140,
        minSize: 110,
        meta: {
          label: "% concluído",
          variant: "number",
          min: 0,
          max: 100,
          step: 1,
          format: { maximumFractionDigits: 0 },
        },
      },
      getDataGridActionsColumn<Action>({
        actions: ({ row, table }) => {
          const selected = getSelectedActions(
            table.atoms.rowSelection.get(),
            actionById,
          );
          const targets =
            selected.length > 1 && selected.some((item) => item.id === row.original.id)
              ? selected
              : [row.original];

          return (
            <>
              <DropdownMenuItem onClick={() => setDialog({ action: row.original })}>
                Editar ação
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => handleExport([row.original])}
                className="gap-2"
              >
                <FileSpreadsheet className="size-4" />
                Exportar esta ação
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => handleExport(selected)}
                disabled={selected.length === 0}
                className="gap-2"
              >
                <FileSpreadsheet className="size-4" />
                Exportar selecionadas
                {selected.length > 0 ? ` (${selected.length})` : ""}
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => handleExport(filtered)}
                className="gap-2"
              >
                <FileSpreadsheet className="size-4" />
                Exportar visíveis ({filtered.length})
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={() => table.setRowSelection({})}
                disabled={selected.length === 0}
              >
                Limpar seleção
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                variant="destructive"
                className="gap-2"
                onClick={() => setDeleteTargets(targets)}
              >
                <Trash2 className="size-4" />
                {targets.length > 1
                  ? `Excluir ${targets.length} selecionadas`
                  : "Excluir ação"}
              </DropdownMenuItem>
            </>
          );
        },
        getAriaLabel: (row) => `Ações da ação ${row.original.id}`,
      }),
    ],
    [actionById, areaById, areas, filtered, handleExport, processById, processes],
  );

  const { table, ...dataGridProps } = useDataGrid({
    data: filtered,
    columns,
    onDataChange: handleDataChange,
    getRowId: (row) => row.id,
    initialState: {
      sorting: [{ id: "id", desc: false }],
      columnPinning: { start: ["select"], end: ["actions"] },
    },
  });

  const subscribeRowSelection = useCallback(
    (onStoreChange: () => void) => {
      const subscription = table.atoms.rowSelection.subscribe(onStoreChange);
      return () => subscription.unsubscribe();
    },
    [table],
  );
  const getRowSelection = useCallback(
    () => table.atoms.rowSelection.get(),
    [table],
  );
  const rowSelection = useSyncExternalStore(
    subscribeRowSelection,
    getRowSelection,
    getRowSelection,
  );
  const selectedActions = getSelectedActions(rowSelection, actionById);

  const actionBar =
    selectedActions.length > 0 ? (
      <div
        role="toolbar"
        aria-label="Ações para as linhas selecionadas"
        className="fixed inset-x-0 bottom-6 z-50 mx-auto flex w-fit max-w-[calc(100vw-2rem)] items-center gap-1 rounded-xl bg-navy p-1.5 text-navy-foreground shadow-2xl ring-1 ring-white/10 animate-in fade-in-0 slide-in-from-bottom-4 duration-200"
      >
        <div className="flex items-center gap-2 py-1 pr-1 pl-3">
          <span className="flex h-6 min-w-6 items-center justify-center rounded-md bg-white/15 px-1.5 text-xs font-bold tabular-nums">
            {selectedActions.length}
          </span>
          <span className="text-sm font-medium whitespace-nowrap">
            {selectedActions.length === 1 ? "selecionada" : "selecionadas"}
          </span>
          <button
            type="button"
            aria-label="Limpar seleção"
            title="Limpar seleção"
            onClick={() => table.setRowSelection({})}
            className="flex size-6 items-center justify-center rounded-md text-navy-foreground/70 transition-colors outline-none hover:bg-white/10 hover:text-navy-foreground focus-visible:ring-2 focus-visible:ring-white/40"
          >
            <X className="size-3.5" />
          </button>
        </div>

        <span aria-hidden="true" className="mx-1 h-6 w-px bg-white/15" />

        <Button
          size="sm"
          variant="ghost"
          className="gap-1.5 text-navy-foreground hover:bg-white/10 hover:text-navy-foreground"
          onClick={() => handleExport(selectedActions)}
        >
          <FileSpreadsheet className="size-4" />
          Exportar Excel
        </Button>
        <Button
          size="sm"
          variant="ghost"
          className="gap-1.5 text-red-300 hover:bg-red-500/20 hover:text-red-200"
          onClick={() => setDeleteTargets(selectedActions)}
        >
          <Trash2 className="size-4" />
          Excluir
        </Button>
      </div>
    ) : null;

  function clearFilters() {
    setSearch("");
    setAreaFilter("todas");
    setProcessFilter("todos");
    setStatusFilter("todos");
    setPriorityFilter("todas");
  }

  function handleAreaChange(nextArea: string) {
    setAreaFilter(nextArea);
    if (nextArea === "todas") return;
    const selected = processes.find((process) => process.id === processFilter);
    if (!selected || selected.areaId !== nextArea) {
      setProcessFilter("todos");
    }
  }

  return (
    <PanoramaShell
      title="Plano de Ação | Gestão e Acompanhamento"
      subtitle="Registre cada iniciativa, defina responsáveis e prazos e acompanhe a execução"
    >
      <div className="flex flex-wrap items-center gap-3 rounded-xl bg-card px-4 py-3 ring-1 ring-foreground/10">
        <p className="min-w-64 flex-1 text-sm text-muted-foreground italic">
          Registre cada iniciativa, defina responsáveis e prazos e acompanhe a
          execução. Os indicadores são refletidos automaticamente no Dashboard.
        </p>

        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
          <span>
            Cadastradas: <strong>{actions.length}</strong>
          </span>
          <span>
            Concluídas: <strong>{concluded}</strong>
          </span>
          <span>
            Em andamento: <strong>{inProgress}</strong>
          </span>
          <span>
            Atrasadas: <strong>{late}</strong>
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            onClick={() => handleExport(selectedActions)}
            disabled={selectedActions.length === 0}
            className="gap-1.5"
            title="Exportar as ações selecionadas como Excel"
          >
            <FileSpreadsheet className="size-4" />
            Exportar Excel
            {selectedActions.length > 0 ? ` (${selectedActions.length})` : ""}
          </Button>

          <Button
            onClick={() => setDialog({ action: null })}
            className="gap-1.5 bg-navy text-navy-foreground hover:bg-navy/90"
          >
            <Plus className="size-4" />
            Nova Ação
          </Button>
        </div>
      </div>

      <div className="grid gap-2 rounded-xl bg-card p-3 ring-1 ring-foreground/10 sm:grid-cols-2 xl:grid-cols-[1.8fr_1fr_1fr_1fr_1fr]">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Buscar por ID, problema, ação, responsável…"
            className="pl-9"
            aria-label="Buscar ações"
          />
        </div>

        <Combobox
          items={areaItems}
          value={areaFilter}
          onValueChange={(nextValue) => handleAreaChange(nextValue ?? "todas")}
        >
          <ComboboxInput
            aria-label="Filtrar por área"
            placeholder="Todas as Áreas"
            className="w-full"
          />
          <ComboboxContent>
            <ComboboxList>
              {(option: { value: string; label: string }) => (
                <ComboboxItem key={option.value} value={option.value}>
                  {option.label}
                </ComboboxItem>
              )}
            </ComboboxList>
            <ComboboxEmpty>Nenhuma área encontrada.</ComboboxEmpty>
          </ComboboxContent>
        </Combobox>

        <Combobox
          items={processItems}
          value={processFilter}
          onValueChange={(nextValue) => setProcessFilter(nextValue ?? "todos")}
        >
          <ComboboxInput
            aria-label="Filtrar por processo"
            placeholder="Todos os Processos"
            className="w-full"
          />
          <ComboboxContent>
            <ComboboxList>
              {(option: { value: string; label: string }) => (
                <ComboboxItem key={option.value} value={option.value}>
                  {option.label}
                </ComboboxItem>
              )}
            </ComboboxList>
            <ComboboxEmpty>Nenhum processo encontrado.</ComboboxEmpty>
          </ComboboxContent>
        </Combobox>

        <Select
          items={[
            { value: "todos", label: "Todos os Status" },
            ...ACTION_STATUSES.map((status) => ({
              value: status,
              label: ACTION_STATUS_META[status].label,
            })),
          ]}
          value={statusFilter}
          onValueChange={(nextValue) =>
            setStatusFilter((nextValue ?? "todos") as "todos" | ActionStatus)
          }
        >
          <SelectTrigger aria-label="Filtrar por status" className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="todos">Todos os Status</SelectItem>
            {ACTION_STATUSES.map((status) => (
              <SelectItem key={status} value={status}>
                {ACTION_STATUS_META[status].label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select
          items={[
            { value: "todas", label: "Todas as prioridades" },
            ...ACTION_PRIORITIES.map((priority) => ({
              value: priority,
              label: PRIORITY_META[priority].label,
            })),
          ]}
          value={priorityFilter}
          onValueChange={(nextValue) =>
            setPriorityFilter(
              (nextValue ?? "todas") as "todas" | ActionPriority,
            )
          }
        >
          <SelectTrigger
            aria-label="Filtrar por prioridade"
            className="w-full"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="todas">Todas as prioridades</SelectItem>
            {ACTION_PRIORITIES.map((priority) => (
              <SelectItem key={priority} value={priority}>
                {PRIORITY_META[priority].label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {filtersActive ? (
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <span>
            {filtered.length}{" "}
            {filtered.length === 1 ? "ação encontrada" : "ações encontradas"}.
          </span>
          <button
            type="button"
            onClick={clearFilters}
            className="font-semibold text-primary hover:underline"
          >
            Limpar filtros
          </button>
        </div>
      ) : null}

      <div className="overflow-hidden rounded-xl bg-card shadow-xs ring-1 ring-foreground/10">
        <div
          role="toolbar"
          aria-orientation="horizontal"
          className="flex items-center justify-end gap-2 border-b p-2"
        >
          <DataGridSortMenu table={table} />
          <DataGridRowHeightMenu table={table} />
          <DataGridViewMenu table={table} />
        </div>

        <DataGridKeyboardShortcuts />

        {filtered.length === 0 ? (
          <div className="flex flex-col items-center gap-3 px-4 py-16 text-center">
            <p className="text-base font-bold">
              {actions.length === 0
                ? "Nenhuma ação registrada para o filtro selecionado."
                : "Nenhuma ação encontrada para os filtros aplicados."}
            </p>
            <p className="max-w-2xl text-sm text-muted-foreground">
              Utilize o botão Nova Ação para cadastrar uma nova iniciativa.
            </p>

            {actions.length === 0 ? (
              <Button variant="outline" onClick={clearFilters}>
                Limpar filtros
              </Button>
            ) : null}
          </div>
        ) : (
          <DataGrid
            {...dataGridProps}
            table={table}
            aria-label="Planos de ação"
            height={600}
            actionBar={actionBar}
            className="rounded-none border-0"
          />
        )}
      </div>

      <ActionDialog
        open={dialog !== null}
        onOpenChange={(open) => {
          if (!open) setDialog(null);
        }}
        action={dialog?.action ?? null}
      />

      <AlertDialog
        open={deleteTargets.length > 0}
        onOpenChange={(open) => {
          if (!open) setDeleteTargets([]);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {deleteTargets.length > 1 ? "Excluir ações?" : "Excluir ação?"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {deleteTargets.length > 1 ? (
                <>
                  As <strong>{deleteTargets.length} iniciativas</strong>{" "}
                  selecionadas serão removidas do Plano de Ação. Esta ação não
                  pode ser desfeita.
                </>
              ) : (
                <>
                  A iniciativa{" "}
                  <strong>
                    {deleteTargets[0]
                      ? `${deleteTargets[0].id} · ${deleteTargets[0].problem}`
                      : ""}
                  </strong>{" "}
                  será removida do Plano de Ação. Esta ação não pode ser
                  desfeita.
                </>
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="flex flex-wrap justify-end gap-2">
            <AlertDialogClose>Cancelar</AlertDialogClose>
            <AlertDialogClose
              onClick={() => {
                if (deleteTargets.length === 0) return;
                const ids = deleteTargets.map((action) => action.id);
                removeActions(ids);
                table.setRowSelection({});
                setDeleteTargets([]);
              }}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Excluir
            </AlertDialogClose>
          </div>
        </AlertDialogContent>
      </AlertDialog>
    </PanoramaShell>
  );
}
