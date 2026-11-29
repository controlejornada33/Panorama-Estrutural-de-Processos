"use client";

import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  ArrowDown,
  ArrowUp,
  ChevronsUpDown,
  FileSpreadsheet,
  Plus,
  Search,
  Trash2,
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
import { Checkbox } from "@/components/ui/checkbox";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuGroup,
  ContextMenuItem,
  ContextMenuLabel,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from "@/components/ui/context-menu";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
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
import { PanoramaShell } from "@/components/panorama/panorama-shell";
import { ActionDialog } from "@/components/panorama/action-dialog";
import {
  ActionStatusBadge,
  PriorityBadge,
} from "@/components/panorama/status";
import { usePanorama } from "@/lib/panorama/store";
import { exportActionsXlsx } from "@/lib/panorama/export-xlsx";
import { formatDate, todayISO } from "@/lib/panorama/format";
import {
  ACTION_PRIORITIES,
  ACTION_STATUSES,
  ACTION_STATUS_META,
  PRIORITY_META,
  type Action,
  type ActionPriority,
  type ActionStatus,
} from "@/lib/panorama/types";
import { cn } from "@/lib/utils";

type SortKey =
  | "id"
  | "problem"
  | "area"
  | "process"
  | "action"
  | "responsible"
  | "priority"
  | "startDate"
  | "status"
  | "dueDate"
  | "progress";

const COLUMNS: { key: SortKey; label: string; className?: string }[] = [
  { key: "id", label: "ID", className: "w-16" },
  { key: "problem", label: "Problema / oportunidade", className: "min-w-52" },
  { key: "area", label: "Área", className: "w-28" },
  { key: "process", label: "Processo relacionado", className: "w-44" },
  { key: "action", label: "Ação proposta", className: "min-w-56" },
  { key: "responsible", label: "Responsável", className: "w-32" },
  { key: "priority", label: "Prioridade", className: "w-24" },
  { key: "startDate", label: "Início", className: "w-24" },
  { key: "status", label: "Status", className: "w-28" },
  { key: "dueDate", label: "Prazo", className: "w-24" },
  { key: "progress", label: "% concluído", className: "w-32" },
];

type ActionDialogState = { action: Action | null } | null;

export default function PlanoDeAcaoPage() {
  const { areas, processes, actions, removeActions } = usePanorama();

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
  const [sort, setSort] = useState<{
    key: SortKey;
    direction: "asc" | "desc";
  }>({ key: "id", direction: "asc" });
  const [dialog, setDialog] = useState<ActionDialogState>(null);
  const [selectedRows, setSelectedRows] = useState<Set<string>>(new Set());
  const [deleteTargets, setDeleteTargets] = useState<Action[]>([]);

  const areaById = useMemo(
    () => new Map(areas.map((area) => [area.id, area])),
    [areas],
  );
  const processById = useMemo(
    () => new Map(processes.map((process) => [process.id, process])),
    [processes],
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

    const rows = actions.filter((action) => {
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
      return [action.id, action.problem, action.action, action.responsible, areaName, processName]
        .join(" ")
        .toLowerCase()
        .includes(term);
    });

    function value(action: Action, key: SortKey): string | number {
      switch (key) {
        case "area":
          return areaById.get(action.areaId)?.name ?? "";
        case "process":
          return processById.get(action.processId)?.name ?? "";
        case "priority":
          return ACTION_PRIORITIES.indexOf(action.priority);
        case "status":
          return ACTION_STATUSES.indexOf(action.status);
        case "progress":
          return action.progress;
        case "startDate":
        case "dueDate":
          return action[key];
        default:
          return action[key];
      }
    }

    return [...rows].sort((a, b) => {
      const left = value(a, sort.key);
      const right = value(b, sort.key);
      const result =
        typeof left === "number" && typeof right === "number"
          ? left - right
          : String(left).localeCompare(String(right), "pt-BR");
      return sort.direction === "asc" ? result : -result;
    });
  }, [
    actions,
    areaById,
    areaFilter,
    priorityFilter,
    processById,
    processFilter,
    search,
    sort,
    statusFilter,
  ]);

  const filtersActive =
    search.trim() !== "" ||
    areaFilter !== "todas" ||
    processFilter !== "todos" ||
    statusFilter !== "todos" ||
    priorityFilter !== "todas";

  const selectedActions = actions.filter((action) =>
    selectedRows.has(action.id),
  );
  const allSelected =
    filtered.length > 0 && filtered.every((action) => selectedRows.has(action.id));
  const someSelected = filtered.some((action) => selectedRows.has(action.id));

  function handleSelectAll(checked: boolean) {
    setSelectedRows(
      checked ? new Set(filtered.map((action) => action.id)) : new Set(),
    );
  }

  function handleSelectRow(id: string, checked: boolean) {
    setSelectedRows((previous) => {
      const next = new Set(previous);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  function handleExport(items: Action[]) {
    void exportActionsXlsx(items, areaById, processById);
  }

  function handleContextExport(action: Action) {
    if (selectedRows.has(action.id) && selectedActions.length > 0) {
      handleExport(selectedActions);
      return;
    }
    setSelectedRows(new Set([action.id]));
    handleExport([action]);
  }

  function toggleSort(key: SortKey) {
    setSort((previous) =>
      previous.key === key
        ? {
            key,
            direction: previous.direction === "asc" ? "desc" : "asc",
          }
        : { key, direction: "asc" },
    );
  }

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
          <SelectTrigger
            aria-label="Filtrar por status"
            className="w-full"
          >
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
        <Table className="min-w-280">
          <TableHeader className="bg-navy text-navy-foreground [&_tr]:border-0">
            <TableRow className="hover:bg-transparent">
              <TableHead className="w-10 px-2.5 first:pl-4">
                <Checkbox
                  aria-label="Selecionar todas as ações visíveis"
                  checked={allSelected}
                  indeterminate={!allSelected && someSelected}
                  onCheckedChange={(checked) => handleSelectAll(checked === true)}
                  disabled={filtered.length === 0}
                  onClick={(event) => event.stopPropagation()}
                />
              </TableHead>
              {COLUMNS.map((column) => {
                const active = sort.key === column.key;
                const Icon = active
                  ? sort.direction === "asc"
                    ? ArrowUp
                    : ArrowDown
                  : ChevronsUpDown;

                return (
                  <TableHead
                    key={column.key}
                    className={cn(
                      "px-2.5 py-2 text-[10px] font-bold tracking-wide text-navy-foreground uppercase first:pl-4 last:pr-4",
                      column.className,
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => toggleSort(column.key)}
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded outline-none transition-opacity hover:opacity-80 focus-visible:ring-2 focus-visible:ring-white/50",
                        !active && "opacity-90",
                      )}
                      title={`Ordenar por ${column.label}`}
                    >
                      {column.label}
                      <Icon
                        className={cn(
                          "size-3",
                          active ? "opacity-100" : "opacity-50",
                        )}
                      />
                    </button>
                  </TableHead>
                );
              })}
            </TableRow>
          </TableHeader>

          <TableBody>
            {filtered.length === 0 ? (
              <TableRow className="hover:bg-transparent">
                <TableCell colSpan={COLUMNS.length + 1} className="p-0">
                  <div className="flex flex-col items-center gap-3 px-4 py-16 text-center">
                    <p className="text-base font-bold">
                      {actions.length === 0
                        ? "Nenhuma ação registrada para o filtro selecionado."
                        : "Nenhuma ação encontrada para os filtros aplicados."}
                    </p>
                    <p className="max-w-2xl text-sm text-muted-foreground">
                      Utilize o botão Nova Ação para cadastrar uma nova
                      iniciativa.
                    </p>

                    {actions.length === 0 ? (
                      <Button variant="outline" onClick={clearFilters}>
                        Limpar filtros
                      </Button>
                    ) : null}
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              filtered.map((action) => {
                const area = areaById.get(action.areaId);
                const process = processById.get(action.processId);
                const overdue =
                  action.status !== "concluida" &&
                  action.dueDate < todayISO();

                return (
                  <ContextMenu key={action.id}>
                    <ContextMenuTrigger
                      render={
                        <TableRow
                          onClick={() => setDialog({ action })}
                          data-state={
                            selectedRows.has(action.id) ? "selected" : undefined
                          }
                          className="cursor-pointer hover:bg-muted/40"
                          title={`Editar ${action.id}`}
                        />
                      }
                    >
                      <TableCell
                      className="px-2.5 py-2.5 pl-4"
                      onClick={(event) => event.stopPropagation()}
                    >
                      <Checkbox
                        aria-label={`Selecionar ação ${action.id}`}
                        checked={selectedRows.has(action.id)}
                        onCheckedChange={(checked) =>
                          handleSelectRow(action.id, checked === true)
                        }
                      />
                    </TableCell>
                    <TableCell className="px-2.5 py-2.5 text-xs font-bold whitespace-nowrap">
                      <button
                        type="button"
                        aria-label={`Editar ação ${action.id}`}
                        onClick={(event) => {
                          event.stopPropagation();
                          setDialog({ action });
                        }}
                        className="rounded font-bold text-primary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring/50"
                      >
                        {action.id}
                      </button>
                    </TableCell>
                    <TableCell className="max-w-64 px-2.5 py-2.5">
                      <span className="block truncate" title={action.problem}>
                        {action.problem}
                      </span>
                    </TableCell>
                    <TableCell className="px-2.5 py-2.5 whitespace-nowrap">
                      <span className="flex items-center gap-1.5">
                        <span
                          aria-hidden="true"
                          className="size-2 shrink-0 rounded-full"
                          style={{ backgroundColor: area?.color ?? "#94a3b8" }}
                        />
                        {area?.name ?? "—"}
                      </span>
                    </TableCell>
                    <TableCell className="max-w-44 px-2.5 py-2.5">
                      <span
                        className="block truncate"
                        title={process?.name ?? "—"}
                      >
                        {process?.name ?? "—"}
                      </span>
                    </TableCell>
                    <TableCell className="max-w-72 px-2.5 py-2.5">
                      <span className="block truncate" title={action.action}>
                        {action.action}
                      </span>
                    </TableCell>
                    <TableCell className="max-w-32 px-2.5 py-2.5">
                      <span
                        className="block truncate"
                        title={action.responsible}
                      >
                        {action.responsible || "—"}
                      </span>
                    </TableCell>
                    <TableCell className="px-2.5 py-2.5">
                      <PriorityBadge priority={action.priority} />
                    </TableCell>
                    <TableCell className="px-2.5 py-2.5 text-xs whitespace-nowrap">
                      {formatDate(action.startDate)}
                    </TableCell>
                    <TableCell className="px-2.5 py-2.5">
                      <ActionStatusBadge status={action.status} />
                    </TableCell>
                    <TableCell
                      className={cn(
                        "px-2.5 py-2.5 text-xs whitespace-nowrap",
                        overdue && "font-semibold text-red-600",
                      )}
                    >
                      {formatDate(action.dueDate)}
                    </TableCell>
                    <TableCell className="px-2.5 py-2.5 pr-4">
                      <div className="flex items-center gap-2">
                        <div className="h-2 w-16 overflow-hidden rounded-full bg-muted">
                          <div
                            className={cn(
                              "h-full rounded-full",
                              ACTION_STATUS_META[action.status].barClass,
                            )}
                            style={{ width: `${action.progress}%` }}
                          />
                        </div>
                        <span className="w-9 text-right text-xs font-semibold tabular-nums">
                          {action.progress}%
                        </span>
                      </div>
                    </TableCell>
                    </ContextMenuTrigger>

                    <ContextMenuContent>
                      <ContextMenuGroup>
                        <ContextMenuLabel>
                          Ação {action.id}
                        </ContextMenuLabel>
                      </ContextMenuGroup>
                      <ContextMenuItem
                        onClick={() => handleContextExport(action)}
                        className="gap-2"
                      >
                        <FileSpreadsheet className="size-4" />
                        Exportar para Excel
                        {selectedRows.has(action.id) && selectedActions.length > 1
                          ? ` (${selectedActions.length} selecionadas)`
                          : ""}
                      </ContextMenuItem>
                      <ContextMenuItem
                        onClick={() => handleExport(filtered)}
                        className="gap-2"
                      >
                        <FileSpreadsheet className="size-4" />
                        Exportar todas as visíveis ({filtered.length})
                      </ContextMenuItem>
                      <ContextMenuSeparator />
                      <ContextMenuItem
                        onClick={() => setSelectedRows(new Set())}
                        disabled={selectedRows.size === 0}
                      >
                        Limpar seleção
                      </ContextMenuItem>
                      <ContextMenuSeparator />
                      <ContextMenuItem
                        variant="destructive"
                        className="gap-2"
                        onClick={() =>
                          setDeleteTargets(
                            selectedRows.has(action.id) &&
                              selectedActions.length > 1
                              ? selectedActions
                              : [action],
                          )
                        }
                      >
                        <Trash2 className="size-4" />
                        {selectedRows.has(action.id) && selectedActions.length > 1
                          ? `Excluir ${selectedActions.length} selecionadas`
                          : "Excluir ação"}
                      </ContextMenuItem>
                    </ContextMenuContent>
                  </ContextMenu>
                );
              })
            )}
          </TableBody>
        </Table>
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
                setSelectedRows((previous) => {
                  const next = new Set(previous);
                  ids.forEach((id) => next.delete(id));
                  return next;
                });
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
