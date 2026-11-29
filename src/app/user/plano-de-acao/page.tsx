"use client";

import { useMemo, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  ChevronsUpDown,
  Plus,
  Search,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { PanoramaShell } from "@/components/panorama/panorama-shell";
import { ActionDialog } from "@/components/panorama/action-dialog";
import {
  ActionStatusBadge,
  PriorityBadge,
} from "@/components/panorama/status";
import { usePanorama } from "@/lib/panorama/store";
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
  const {
    areas,
    processes,
    actions,
    exportActionsCsv,
    loadRecommendedActions,
  } = usePanorama();

  const [search, setSearch] = useState("");
  const [areaFilter, setAreaFilter] = useState("todas");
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
  const [feedback, setFeedback] = useState<string | null>(null);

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

  const recommendedCount = processes.filter(
    (process) =>
      (process.status === "critico" || process.status === "alerta") &&
      !actions.some((action) => action.processId === process.id),
  ).length;

  const processOptions = processes.filter(
    (process) => areaFilter === "todas" || process.areaId === areaFilter,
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

  function handleLoadRecommended() {
    const loaded = loadRecommendedActions();
    setFeedback(
      loaded > 0
        ? `${loaded} ${loaded === 1 ? "ação recomendada carregada" : "ações recomendadas carregadas"}.`
        : "Todas as ações recomendadas já foram carregadas.",
    );
  }

  return (
    <PanoramaShell
      title="Plano de Ação | Gestão e Acompanhamento"
      subtitle="Registre cada iniciativa, defina responsáveis e prazos e acompanhe a execução"
      onExport={exportActionsCsv}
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

        <Button
          onClick={() => setDialog({ action: null })}
          className="gap-1.5 bg-navy text-navy-foreground hover:bg-navy/90"
        >
          <Plus className="size-4" />
          Nova Ação
        </Button>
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

        <Select
          value={areaFilter}
          onChange={(event) => handleAreaChange(event.target.value)}
          aria-label="Filtrar por área"
        >
          <option value="todas">Todas as Áreas ({areas.length})</option>
          {areas.map((area) => (
            <option key={area.id} value={area.id}>
              {area.name}
            </option>
          ))}
        </Select>

        <Select
          value={processFilter}
          onChange={(event) => setProcessFilter(event.target.value)}
          aria-label="Filtrar por processo"
        >
          <option value="todos">
            Todos os Processos ({processOptions.length})
          </option>
          {processOptions.map((process) => (
            <option key={process.id} value={process.id}>
              {process.name}
            </option>
          ))}
        </Select>

        <Select
          value={statusFilter}
          onChange={(event) =>
            setStatusFilter(event.target.value as "todos" | ActionStatus)
          }
          aria-label="Filtrar por status"
        >
          <option value="todos">Todos os Status</option>
          {ACTION_STATUSES.map((status) => (
            <option key={status} value={status}>
              {ACTION_STATUS_META[status].label}
            </option>
          ))}
        </Select>

        <Select
          value={priorityFilter}
          onChange={(event) =>
            setPriorityFilter(event.target.value as "todas" | ActionPriority)
          }
          aria-label="Filtrar por prioridade"
        >
          <option value="todas">Prioridades</option>
          {ACTION_PRIORITIES.map((priority) => (
            <option key={priority} value={priority}>
              {PRIORITY_META[priority].label}
            </option>
          ))}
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
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1120px] text-sm">
            <thead className="bg-navy text-navy-foreground">
              <tr>
                {COLUMNS.map((column) => {
                  const active = sort.key === column.key;
                  const Icon = active
                    ? sort.direction === "asc"
                      ? ArrowUp
                      : ArrowDown
                    : ChevronsUpDown;

                  return (
                    <th
                      key={column.key}
                      className={cn(
                        "px-2.5 py-2 text-left text-[10px] font-bold tracking-wide uppercase whitespace-nowrap first:pl-4 last:pr-4",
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
                    </th>
                  );
                })}
              </tr>
            </thead>

            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={COLUMNS.length} className="p-0">
                    <div className="flex flex-col items-center gap-3 px-4 py-16 text-center">
                      <p className="text-base font-bold">
                        {actions.length === 0
                          ? "Nenhuma ação registrada para o filtro selecionado."
                          : "Nenhuma ação encontrada para os filtros aplicados."}
                      </p>
                      <p className="max-w-2xl text-sm text-muted-foreground">
                        Utilize o botão Nova Ação para cadastrar uma nova
                        iniciativa ou carregue os planos de ação estratégicos
                        baseados nos processos Críticos e Em alerta.
                      </p>

                      {actions.length === 0 && recommendedCount > 0 ? (
                        <Button
                          variant="outline"
                          onClick={handleLoadRecommended}
                          className="gap-1.5"
                        >
                          <Sparkles className="size-3.5" />
                          {`Carregar Plano de Ação Recomendado (${recommendedCount} ${
                            recommendedCount === 1 ? "Ação" : "Ações"
                          })`}
                        </Button>
                      ) : (
                        <Button variant="outline" onClick={clearFilters}>
                          Limpar filtros
                        </Button>
                      )}

                      {feedback ? (
                        <p className="text-xs font-medium text-primary">
                          {feedback}
                        </p>
                      ) : null}
                    </div>
                  </td>
                </tr>
              ) : (
                filtered.map((action) => {
                  const area = areaById.get(action.areaId);
                  const process = processById.get(action.processId);
                  const overdue =
                    action.status !== "concluida" &&
                    action.dueDate < todayISO();

                  return (
                    <tr
                      key={action.id}
                      onClick={() => setDialog({ action })}
                      className="cursor-pointer border-b border-border transition-colors last:border-0 hover:bg-muted/40"
                      title={`Editar ${action.id}`}
                    >
                      <td className="px-2.5 py-2.5 pl-4 text-xs font-bold whitespace-nowrap">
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
                      </td>
                      <td className="max-w-64 px-2.5 py-2.5">
                        <span className="block truncate" title={action.problem}>
                          {action.problem}
                        </span>
                      </td>
                      <td className="px-2.5 py-2.5 whitespace-nowrap">
                        <span className="flex items-center gap-1.5">
                          <span
                            aria-hidden="true"
                            className="size-2 shrink-0 rounded-full"
                            style={{ backgroundColor: area?.color ?? "#94a3b8" }}
                          />
                          {area?.name ?? "—"}
                        </span>
                      </td>
                      <td className="max-w-44 px-2.5 py-2.5">
                        <span
                          className="block truncate"
                          title={process?.name ?? "—"}
                        >
                          {process?.name ?? "—"}
                        </span>
                      </td>
                      <td className="max-w-72 px-2.5 py-2.5">
                        <span className="block truncate" title={action.action}>
                          {action.action}
                        </span>
                      </td>
                      <td className="max-w-32 px-2.5 py-2.5">
                        <span
                          className="block truncate"
                          title={action.responsible}
                        >
                          {action.responsible || "—"}
                        </span>
                      </td>
                      <td className="px-2.5 py-2.5">
                        <PriorityBadge priority={action.priority} />
                      </td>
                      <td className="px-2.5 py-2.5 text-xs whitespace-nowrap">
                        {formatDate(action.startDate)}
                      </td>
                      <td className="px-2.5 py-2.5">
                        <ActionStatusBadge status={action.status} />
                      </td>
                      <td
                        className={cn(
                          "px-2.5 py-2.5 text-xs whitespace-nowrap",
                          overdue && "font-semibold text-red-600",
                        )}
                      >
                        {formatDate(action.dueDate)}
                      </td>
                      <td className="px-2.5 py-2.5 pr-4">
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
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {feedback && filtered.length > 0 ? (
        <p className="text-xs font-medium text-primary">{feedback}</p>
      ) : null}

      <ActionDialog
        open={dialog !== null}
        onOpenChange={(open) => {
          if (!open) setDialog(null);
        }}
        action={dialog?.action ?? null}
      />
    </PanoramaShell>
  );
}
