"use client";

import {
  useCallback,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";
import { useSearchParams } from "next/navigation";
import { cn } from "cn";
import type { ColumnDef } from "@tanstack/react-table";
import {
  FileSpreadsheet,
  Pencil,
  SquareKanban,
  Table2,
  Plus,
  Search,
  SignalHigh,
  SignalLow,
  SignalMedium,
  SlidersHorizontal,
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
import { Status, StatusIndicator, StatusLabel } from "@/components/ui/status";
import { useToast } from "@/components/ui/toast";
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
import { ActionCards } from "@/components/panorama/action-cards";
import { ActionKanban } from "@/components/panorama/action-kanban";
import { ActionDialog } from "@/components/panorama/action-dialog";
import { StepsAlert } from "@/components/panorama/steps-alert";
import { FacetedFilter } from "@/components/panorama/faceted-filter";
import { SelectFilter } from "@/components/panorama/select-filter";
import { usePanorama } from "@/lib/panorama/store";
import { formatDate, todayISO } from "@/lib/panorama/format";
import {
  applySteps,
  DUE_SOON_DAYS,
  isStepLate,
  matchesStepFilter,
  nextStep,
  STEP_FILTERS,
  stepsError,
  type StepFilter,
} from "@/lib/panorama/steps";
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

/** Visão do plano: grade (padrão) ou quadro por status. Fica salva no navegador. */
type PlanView = "grade" | "quadro";
const VIEW_STORAGE_KEY = "plano-de-acao:visao";
const viewListeners = new Set<() => void>();

function readView(): PlanView {
  try {
    return localStorage.getItem(VIEW_STORAGE_KEY) === "quadro" ? "quadro" : "grade";
  } catch {
    return "grade";
  }
}

function writeView(view: PlanView) {
  try {
    localStorage.setItem(VIEW_STORAGE_KEY, view);
  } catch {
    // Sem armazenamento (modo privado): a troca vale só nesta visita.
  }
  memoryView = view;
  for (const listener of viewListeners) listener();
}

let memoryView: PlanView | null = null;

function subscribeView(listener: () => void) {
  viewListeners.add(listener);
  return () => {
    viewListeners.delete(listener);
  };
}

function usePlanView() {
  return useSyncExternalStore(
    subscribeView,
    () => memoryView ?? readView(),
    () => "grade" as PlanView,
  );
}

const VIEW_OPTIONS = [
  { value: "grade", label: "Tabela", icon: Table2 },
  { value: "quadro", label: "Quadro", icon: SquareKanban },
] as const satisfies readonly { value: PlanView; label: string; icon: LucideIcon }[];

/** Alternador Tabela | Quadro (controle segmentado). */
function ViewSwitch({
  value,
  onValueChange,
  className,
}: {
  value: PlanView;
  onValueChange: (view: PlanView) => void;
  className?: string;
}) {
  return (
    <div
      role="group"
      aria-label="Modo de visualização"
      className={cn(
        "inline-flex h-9 shrink-0 items-center gap-0.5 rounded-lg bg-muted p-0.5 ring-1 ring-foreground/8",
        className,
      )}
    >
      {VIEW_OPTIONS.map(({ value: option, label, icon: Icon }) => {
        const active = value === option;
        return (
          <button
            key={option}
            type="button"
            aria-pressed={active}
            onClick={() => onValueChange(option)}
            className={cn(
              "inline-flex h-full flex-1 items-center justify-center gap-1.5 rounded-md px-3 text-sm font-medium outline-none transition-[color,background-color,box-shadow] duration-150 ease-out focus-visible:ring-2 focus-visible:ring-ring/60",
              active
                ? "bg-card text-foreground shadow-xs ring-1 ring-foreground/10"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            <Icon aria-hidden="true" className="size-4" />
            {label}
          </button>
        );
      })}
    </div>
  );
}

// Mesmos obrigatórios do formulário de ação (ActionDialog).
const REQUIRED_ACTION_FIELDS = [
  "areaId",
  "processId",
  "problem",
  "action",
  "responsible",
] as const satisfies readonly (keyof ActionInput)[];

const REQUIRED_FIELD_LABELS: Record<
  (typeof REQUIRED_ACTION_FIELDS)[number],
  string
> = {
  areaId: "Área",
  processId: "Processo relacionado",
  problem: "Problema / oportunidade",
  action: "Ação proposta",
  responsible: "Responsável",
};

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
    steps: action.steps,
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

const STATUS_FILTER_OPTIONS = ACTION_STATUSES.map((status) => ({
  value: status,
  label: ACTION_STATUS_META[status].label,
  color: ACTION_STATUS_META[status].color,
}));

const STEP_FILTER_META: Record<StepFilter, { label: string; color: string }> = {
  vencidas: { label: "Com etapa vencida", color: "#dc2626" },
  "a-vencer": { label: `Com etapa a vencer (${DUE_SOON_DAYS} dias)`, color: "#f59e0b" },
  "em-aberto": { label: "Com etapa em aberto", color: "#0ea5e9" },
  "sem-etapas": { label: "Sem etapas", color: "#94a3b8" },
};

const PRIORITY_FILTER_OPTIONS = ACTION_PRIORITIES.map((priority) => ({
  value: priority,
  label: PRIORITY_META[priority].label,
  color: PRIORITY_META[priority].color,
  icon: PRIORITY_ICONS[priority],
}));

/** ?status= da URL, se for um status de ação válido; senão "todos". */
function getStatusFromParam(value: string | null): "todos" | ActionStatus {
  return ACTION_STATUSES.includes(value as ActionStatus)
    ? (value as ActionStatus)
    : "todos";
}

/** ?etapas= da URL, se for uma situação válida; senão sem filtro. */
function getStepFilterFromParam(value: string | null): StepFilter[] {
  return STEP_FILTERS.filter((filter) => filter === value);
}

/** Valor de um filtro vindo da URL (?area= / ?process=); vazio = todos. */
function getAreaFilterFromParam(value: string | null): string[] {
  return value && value !== "todas" && value !== "todos" ? [value] : [];
}

function countBy<T>(items: T[], getKey: (item: T) => string) {
  const counts = new Map<string, number>();
  for (const item of items) {
    const key = getKey(item);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return counts;
}

export default function PlanoDeAcaoPage() {
  const {
    areas,
    processes,
    actions,
    removeActions,
    updateAction,
    permissions,
    canEditProcess,
  } = usePanorama();
  const canCreateAction =
    permissions.action.create && processes.some((item) => canEditProcess(item.id));

  const searchParams = useSearchParams();
  const { toast } = useToast();
  const view = usePlanView();

  const [search, setSearch] = useState("");
  // Seleção múltipla: lista vazia = todas as áreas / todos os processos.
  const requestedArea = searchParams.get("area");
  const requestedProcess = searchParams.get("process");
  const requestedStatus = searchParams.get("status");
  const requestedSteps = searchParams.get("etapas");
  const [areaFilter, setAreaFilter] = useState<string[]>(() =>
    getAreaFilterFromParam(requestedArea),
  );
  const [processFilter, setProcessFilter] = useState<string[]>(() =>
    getAreaFilterFromParam(requestedProcess),
  );
  const [statusFilter, setStatusFilter] = useState<"todos" | ActionStatus>(
    () => getStatusFromParam(requestedStatus),
  );
  // Situação das etapas: a ação aparece se atender a qualquer uma das marcadas.
  const [stepFilter, setStepFilter] = useState<StepFilter[]>(() =>
    getStepFilterFromParam(requestedSteps),
  );
  // Reaplica os filtros quando ?area= / ?process= da URL mudam (ex.: vindo do
  // Panorama ou do Dashboard), ajustando o estado durante a renderização.
  const requestedKey = `${requestedArea ?? ""}|${requestedProcess ?? ""}|${requestedStatus ?? ""}|${requestedSteps ?? ""}`;
  const [syncedKey, setSyncedKey] = useState(requestedKey);
  if (requestedKey !== syncedKey) {
    setSyncedKey(requestedKey);
    setAreaFilter(getAreaFilterFromParam(requestedArea));
    setProcessFilter(getAreaFilterFromParam(requestedProcess));
    setStatusFilter(getStatusFromParam(requestedStatus));
    setStepFilter(getStepFilterFromParam(requestedSteps));
  }
  const [priorityFilter, setPriorityFilter] = useState<
    "todas" | ActionPriority
  >("todas");
  // Só no celular: os filtros começam recolhidos.
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [dialog, setDialog] = useState<ActionDialogState>(null);
  const [deleteTargets, setDeleteTargets] = useState<Action[]>([]);
  // Incrementado quando uma edição é revertida: gera um novo array de dados
  // para a grade descartar a cópia local (com o campo vazio) e reexibir o salvo.
  const [gridRevision, setGridRevision] = useState(0);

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
  const pending = actions.filter(
    (action) => action.status === "pendente",
  ).length;

  const areaOptions = useMemo(() => {
    const counts = countBy(actions, (action) => action.areaId);
    return areas.map((area) => ({
      value: area.id,
      label: area.name,
      color: area.color,
      count: counts.get(area.id) ?? 0,
    }));
  }, [actions, areas]);

  const processOptions = useMemo(() => {
    const counts = countBy(actions, (action) => action.processId);
    return processes
      .filter(
        (process) =>
          areaFilter.length === 0 || areaFilter.includes(process.areaId),
      )
      .map((process) => ({
        value: process.id,
        label: process.name,
        color: areaById.get(process.areaId)?.color,
        count: counts.get(process.id) ?? 0,
      }));
  }, [actions, areaById, areaFilter, processes]);

  const stepOptions = useMemo(() => {
    const today = todayISO();
    return STEP_FILTERS.map((filter) => ({
      value: filter,
      ...STEP_FILTER_META[filter],
      count: actions.filter((action) => matchesStepFilter(action, filter, today)).length,
    }));
  }, [actions]);

  const filtered = useMemo(() => {
    void gridRevision;
    const today = todayISO();
    const term = search.trim().toLowerCase();

    return actions.filter((action) => {
      if (areaFilter.length > 0 && !areaFilter.includes(action.areaId)) {
        return false;
      }
      if (
        processFilter.length > 0 &&
        !processFilter.includes(action.processId)
      ) {
        return false;
      }
      if (statusFilter !== "todos" && action.status !== statusFilter) {
        return false;
      }
      if (priorityFilter !== "todas" && action.priority !== priorityFilter) {
        return false;
      }
      if (
        stepFilter.length > 0 &&
        !stepFilter.some((filter) => matchesStepFilter(action, filter, today))
      ) {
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
        ...action.steps.flatMap((step) => [step.title, step.responsible]),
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
    gridRevision,
    priorityFilter,
    processById,
    processFilter,
    search,
    statusFilter,
    stepFilter,
  ]);

  /** Filtros do painel recolhível do celular (a busca fica sempre à vista). */
  const panelFilterCount = [
    areaFilter.length > 0,
    processFilter.length > 0,
    statusFilter !== "todos",
    priorityFilter !== "todas",
    stepFilter.length > 0,
  ].filter(Boolean).length;

  const filtersActive =
    search.trim() !== "" ||
    areaFilter.length > 0 ||
    processFilter.length > 0 ||
    statusFilter !== "todos" ||
    priorityFilter !== "todas" ||
    stepFilter.length > 0;

  const handleExport = useCallback(
    (items: Action[]) => {
      exportActionsXlsx(items, areaById, processById).catch(() =>
        toast({
          title: "Não foi possível exportar",
          description: "Tente novamente em instantes.",
          type: "error",
        }),
      );
    },
    [areaById, processById, toast],
  );

  const handleDataChange = useCallback(
    (nextData: Action[], details: DataChangeDetails<Action>) => {
      if (details.reason === "add-rows" || details.reason === "delete-rows") {
        return;
      }

      const reverted = new Set<string>();
      const messages = new Set<string>();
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

        // Ação de processo liberado como "só visualizar": descarta a edição.
        if (!canEditProcess(current.processId)) {
          messages.add(
            `A ação ${current.id} é de um processo que você só pode visualizar.`,
          );
          continue;
        }

        const input = toActionInput(next);

        // Campos obrigatórios nunca podem ficar vazios: se a edição (digitação,
        // Delete, recortar, colar ou desfazer) os esvaziar, volta o valor salvo.
        for (const field of REQUIRED_ACTION_FIELDS) {
          if (!String(input[field] ?? "").trim()) {
            input[field] = current[field];
            reverted.add(REQUIRED_FIELD_LABELS[field]);
          }
        }

        if (columns.has("processId")) {
          // Ao trocar o processo, a área acompanha a área do processo escolhido.
          const process = processes.find((item) => item.id === input.processId);
          if (process && !canEditProcess(process.id)) {
            input.processId = current.processId;
            input.areaId = current.areaId;
            messages.add("Você só pode mover a ação para processos que pode editar.");
          } else if (process) input.areaId = process.areaId;
        } else if (columns.has("areaId")) {
          // Ao trocar a área, mantém o processo só se ele pertencer à nova área.
          const process = processes.find((item) => item.id === input.processId);
          if (!process || process.areaId !== input.areaId) {
            const firstProcess = processes.find(
              (item) => item.areaId === input.areaId && canEditProcess(item.id),
            );
            if (firstProcess) {
              input.processId = firstProcess.id;
            } else {
              // Área sem processos deixaria o processo vazio: mantém a anterior.
              input.areaId = current.areaId;
              input.processId = current.processId;
              messages.add(
                "A área escolhida não tem processos cadastrados; a área anterior foi mantida.",
              );
            }
          }
        }

        // Perfis sem "update-due-date" não alteram o prazo (ex.: via colar/desfazer).
        if (!permissions.action.updateDueDate && input.dueDate !== current.dueDate) {
          input.dueDate = current.dueDate;
          messages.add("Seu perfil não altera o prazo de ações já cadastradas.");
        }

        if (
          input.startDate &&
          input.dueDate &&
          input.dueDate < input.startDate
        ) {
          input.startDate = current.startDate;
          input.dueDate = current.dueDate;
          messages.add("O prazo deve ser posterior à data de início.");
        }

        const invalidStep = stepsError(input);
        if (invalidStep) {
          input.startDate = current.startDate;
          input.dueDate = current.dueDate;
          messages.add(invalidStep);
        }

        if (input.steps.length > 0) {
          // Com etapas, o % e a conclusão vêm delas.
          const automatic = applySteps(input);
          if (
            input.progress !== automatic.progress ||
            input.status !== automatic.status
          ) {
            input.progress = automatic.progress;
            if (input.status !== automatic.status) input.status = current.status;
            messages.add(
              `O % e a conclusão da ação ${current.id} são calculados pelas etapas. Abra a ação para atualizá-las.`,
            );
          }
        } else if (columns.has("status") && input.status === "concluida") {
          input.progress = 100;
        }
        if (columns.has("progress") && input.steps.length === 0) {
          if (input.progress === 100) input.status = "concluida";
          else if (current.status === "concluida")
            input.status = "em-andamento";
        }

        updateAction(id, input);
      }

      if (reverted.size > 0) {
        const fields = [...reverted].join(", ");
        messages.add(
          reverted.size === 1
            ? `O campo obrigatório ${fields} não pode ficar vazio.`
            : `Os campos obrigatórios ${fields} não podem ficar vazios.`,
        );
      }
      if (messages.size > 0) {
        // Os dados salvos podem ser idênticos aos anteriores (o React Query
        // mantém a mesma referência), então força a grade a ressincronizar.
        setGridRevision((revision) => revision + 1);
      }
      for (const message of messages) {
        toast({
          title: "Edição não aplicada",
          description: message,
          type: "error",
        });
      }
    },
    [
      actionById,
      canEditProcess,
      permissions.action.updateDueDate,
      processes,
      toast,
      updateAction,
    ],
  );

  const canMoveAction = useCallback(
    (action: Action) =>
      permissions.action.update && canEditProcess(action.processId),
    [canEditProcess, permissions.action.update],
  );

  /** Quadro: soltar o cartão em outra coluna muda o status, com as regras da grade. */
  const handleMoveStatus = useCallback(
    (action: Action, status: ActionStatus) => {
      const deny = (description: string) =>
        toast({ title: "Status não alterado", description, type: "error" });

      if (!canMoveAction(action)) {
        deny(`A ação ${action.id} é de um processo que você só pode visualizar.`);
        return;
      }

      const input = toActionInput(action);
      input.status = status;
      const { steps } = input;
      if (steps.length > 0) {
        const done = steps.filter((step) => step.done).length;
        if (status === "concluida" && done < steps.length) {
          const missing = steps.length - done;
          deny(
            `A ação ${action.id} só é concluída pelas etapas: ${missing === 1 ? "falta 1 etapa" : `faltam ${missing} etapas`}. Abra a ação para marcá-las.`,
          );
          return;
        }
        if (status !== "concluida" && done === steps.length) {
          deny(
            `Todas as etapas da ação ${action.id} estão concluídas. Reabra uma etapa para mudar o status.`,
          );
          return;
        }
        if (status === "pendente" && done > 0) {
          deny(
            `A ação ${action.id} já tem etapas concluídas, então fica em andamento.`,
          );
          return;
        }
      } else if (status === "concluida") {
        input.progress = 100;
      }

      updateAction(action.id, input);
    },
    [canMoveAction, toast, updateAction],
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
        enableCellEditing: permissions.action.updateDueDate,
        meta: { label: "Prazo", variant: "date" },
      },
      {
        id: "progress",
        accessorKey: "progress",
        header: "% Concluído",
        size: 170,
        minSize: 140,
        meta: {
          label: "% Concluído",
          variant: "number",
          min: 0,
          max: 100,
          step: 1,
          // "unit: percent" exibe 15 → "15%" sem multiplicar por 100
          // (diferente de style: "percent"). O valor editado continua 0–100.
          format: { style: "unit", unit: "percent", maximumFractionDigits: 0 },
        },
      },
      {
        id: "steps",
        // Texto da célula (ordenar, buscar e copiar); só se edita no formulário.
        accessorFn: (action) =>
          action.steps.length
            ? `${action.steps.filter((step) => step.done).length}/${action.steps.length}`
            : "",
        header: "Etapas",
        size: 220,
        minSize: 120,
        enableCellEditing: false,
        meta: { label: "Etapas" },
        cell: ({ row }) => {
          const { steps } = row.original;
          const next = nextStep(steps);
          const late = next ? isStepLate(next, todayISO()) : false;
          return (
            <button
              type="button"
              data-slot="data-grid-cell-content"
              title={`Ver etapas da ação ${row.original.id}`}
              onClick={(event) => {
                event.stopPropagation();
                setDialog({ action: row.original });
              }}
              className="truncate rounded text-xs outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring/50"
            >
              {steps.length === 0 ? (
                <span className="text-muted-foreground">Sem etapas</span>
              ) : (
                <>
                  <span className="font-semibold tabular-nums">
                    {steps.filter((step) => step.done).length}/{steps.length}
                  </span>
                  {next ? (
                    <span className={late ? "font-semibold text-destructive" : undefined}>
                      {late ? " · atrasada " : " · prazo "}
                      {formatDate(next.dueDate)}
                    </span>
                  ) : null}
                </>
              )}
            </button>
          );
        },
      },
      getDataGridActionsColumn<Action>({
        actions: ({ row, table }) => {
          const selected = getSelectedActions(
            table.atoms.rowSelection.get(),
            actionById,
          );
          const targets =
            selected.length > 1 &&
            selected.some((item) => item.id === row.original.id)
              ? selected
              : [row.original];

          return (
            <>
              <DropdownMenuItem
                className="gap-2"
                onClick={() => {
                  // Abre o formulário depois que o menu termina de fechar,
                  // para o menu não devolver o foco ao gatilho e "brigar" com o diálogo.
                  const action = row.original;
                  requestAnimationFrame(() => setDialog({ action }));
                }}
              >
                <Pencil className="size-4" />
                Editar ação
              </DropdownMenuItem>
              <DropdownMenuSeparator />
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
              <DropdownMenuSeparator />
              <DropdownMenuItem
                className="gap-2"
                onClick={() => table.setRowSelection({})}
                disabled={selected.length === 0}
              >
                <X className="size-4" />
                Limpar seleção
              </DropdownMenuItem>
              {permissions.action.delete ? (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    variant="destructive"
                    className="gap-2"
                    onClick={() =>
                      setDeleteTargets(
                        targets.filter((item) => canEditProcess(item.processId)),
                      )
                    }
                  >
                    <Trash2 className="size-4" />
                    {targets.length > 1
                      ? `Excluir ${targets.length} selecionadas`
                      : "Excluir ação"}
                  </DropdownMenuItem>
                </>
              ) : null}
            </>
          );
        },
        getAriaLabel: (row) => `Ações da ação ${row.original.id}`,
      }),
    ],
    [
      actionById,
      areaById,
      areas,
      canEditProcess,
      handleExport,
      permissions.action.delete,
      permissions.action.updateDueDate,
      processById,
      processes,
    ],
  );

  const { table, ...dataGridProps } = useDataGrid({
    data: filtered,
    columns,
    onDataChange: handleDataChange,
    // Sem permissão de editar ações, a grade fica somente leitura.
    readOnly: !permissions.action.update,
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
        className="fixed inset-x-0 bottom-[calc(1.5rem+var(--bottom-nav-height))] z-50 mx-auto flex w-fit max-w-[calc(100vw-2rem)] items-center gap-1 rounded-xl surface-navy bg-navy p-1.5 text-navy-foreground shadow-2xl ring-1 ring-white/10 animate-in fade-in-0 slide-in-from-bottom-4 duration-200"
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
        {permissions.action.delete ? (
          <Button
            size="sm"
            variant="ghost"
            className="gap-1.5 text-red-300 hover:bg-red-500/20 hover:text-red-200"
            onClick={() =>
              setDeleteTargets(
                selectedActions.filter((item) => canEditProcess(item.processId)),
              )
            }
          >
            <Trash2 className="size-4" />
            Excluir
          </Button>
        ) : null}
      </div>
    ) : null;

  function clearFilters() {
    setSearch("");
    setAreaFilter([]);
    setProcessFilter([]);
    setStatusFilter("todos");
    setPriorityFilter("todas");
    setStepFilter([]);
  }

  function handleAreaChange(nextAreas: string[]) {
    setAreaFilter(nextAreas);
    if (nextAreas.length === 0) return;
    // Mantém só os processos que pertencem às áreas selecionadas.
    setProcessFilter((current) =>
      current.filter((processId) => {
        const process = processById.get(processId);
        return process ? nextAreas.includes(process.areaId) : false;
      }),
    );
  }

  return (
    <PanoramaShell
      title="Plano de Ação"
      titleHidden
    >
      <StepsAlert
        actions={actions}
        today={todayISO()}
        scrollOnMobile
        onOpenAction={(action) => setDialog({ action })}
        onShowAll={(filter) => {
          clearFilters();
          setStepFilter([filter]);
        }}
      />

      {/* Celular: o resumo também filtra por status com um toque. */}
      <div
        role="group"
        aria-label="Filtrar por status"
        className="grid grid-cols-4 gap-2 md:hidden"
      >
        {(
          [
            { status: "atrasada", label: "Atrasadas", value: late },
            { status: "em-andamento", label: "Andamento", value: inProgress },
            { status: "pendente", label: "Pendentes", value: pending },
            { status: "concluida", label: "Concluídas", value: concluded },
          ] as const
        ).map((item) => {
          const active = statusFilter === item.status;
          return (
            <button
              key={item.status}
              type="button"
              aria-pressed={active}
              onClick={() => setStatusFilter(active ? "todos" : item.status)}
              className={cn(
                "flex min-w-0 flex-col items-center gap-0.5 rounded-xl bg-card px-1 py-2 ring-1 ring-foreground/10 outline-none focus-visible:ring-2 focus-visible:ring-ring",
                active && "bg-primary/10 ring-2 ring-primary",
              )}
            >
              <span className="flex items-center gap-1.5 text-lg leading-tight font-bold tabular-nums">
                <span
                  aria-hidden="true"
                  className="size-2 rounded-full"
                  style={{ backgroundColor: ACTION_STATUS_META[item.status].color }}
                />
                {item.value}
              </span>
              <span className="max-w-full truncate text-[11px] text-muted-foreground">
                {item.label}
              </span>
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-card px-4 py-3 ring-1 ring-foreground/10 max-md:hidden">

        <ul
          aria-label="Resumo das ações"
          className="flex flex-wrap items-center gap-2"
        >
          {(
            [
              { label: "Pendentes", value: pending, variant: "default" },
              { label: "Concluídas", value: concluded, variant: "success" },
              { label: "Em andamento", value: inProgress, variant: "info" },
              { label: "Atrasadas", value: late, variant: "error" },
            ] as const
          ).map((item) => (
            <li key={item.label}>
              <Status variant={item.variant}>
                <StatusIndicator
                  // Só "Atrasadas" pulsa, e só quando há alguma: chama atenção
                  // onde importa sem deixar a barra toda animada.
                  className={cn(
                    !(item.variant === "error" && item.value > 0) &&
                      "before:hidden",
                  )}
                />
                <StatusLabel>
                  {item.label}{" "}
                  <strong className="font-semibold tabular-nums">
                    {item.value}
                  </strong>
                </StatusLabel>
              </Status>
            </li>
          ))}
        </ul>

        {canCreateAction ? (
          <Button
            onClick={() => setDialog({ action: null })}
            className="gap-1.5 bg-navy text-navy-foreground hover:bg-navy/90"
          >
            <Plus className="size-4" />
            Nova Ação
          </Button>
        ) : null}
      </div>

      <div className="overflow-hidden rounded-xl bg-card shadow-xs ring-1 ring-foreground/10">
        <div
          role="toolbar"
          aria-label="Filtros e opções da grade"
          aria-orientation="horizontal"
          className="flex flex-col gap-2 border-b p-3"
        >
          {/* Linha 1: busca + opções da grade. Linha 2: filtros. */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-full min-w-56 sm:w-auto sm:max-w-lg sm:flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Buscar por ID, problema, ação, responsável…"
                className="pl-9"
                aria-label="Buscar ações"
              />
            </div>

            <ViewSwitch
              value={view}
              onValueChange={writeView}
              className="w-full md:hidden"
            />

            <div className="flex w-full gap-2 md:hidden">
              <Button
                variant="outline"
                aria-expanded={filtersOpen}
                aria-controls="action-filters"
                onClick={() => setFiltersOpen((open) => !open)}
                className="flex-1 gap-1.5"
              >
                <SlidersHorizontal className="size-4" />
                Filtros{panelFilterCount > 0 ? ` (${panelFilterCount})` : ""}
              </Button>
              <Button
                variant="outline"
                disabled={filtered.length === 0}
                onClick={() => handleExport(filtered)}
                className="flex-1 gap-1.5"
              >
                <FileSpreadsheet className="size-4" />
                Exportar
              </Button>
            </div>

            <div className="ms-auto flex flex-wrap items-center justify-end gap-2 max-md:hidden">
              {view === "grade" ? (
                <>
                  <DataGridSortMenu table={table} />
                  <DataGridRowHeightMenu table={table} />
                  <DataGridViewMenu table={table} />
                  <span aria-hidden="true" className="mx-0.5 h-6 w-px bg-border" />
                </>
              ) : null}
              <ViewSwitch value={view} onValueChange={writeView} />
            </div>
          </div>

          <div
            id="action-filters"
            className={cn(
              "flex flex-wrap items-center gap-2",
              // Recolhido no celular: sobra só o resultado / "Limpar filtros".
              !filtersOpen && "max-md:*:not-data-[filter-summary]:hidden",
              !filtersOpen && !filtersActive && "max-md:hidden",
            )}
          >
            <FacetedFilter
              label="Áreas"
              allLabel={`Todas as Áreas (${areaOptions.length})`}
              searchPlaceholder="Buscar área..."
              emptyText="Nenhuma área encontrada."
              options={areaOptions}
              value={areaFilter}
              onValueChange={handleAreaChange}
              className="w-full sm:w-52 sm:shrink-0"
            />

            <FacetedFilter
              label="Processos"
              allLabel={`Todos os Processos (${processOptions.length})`}
              searchPlaceholder="Buscar processo..."
              emptyText="Nenhum processo encontrado."
              options={processOptions}
              value={processFilter}
              onValueChange={setProcessFilter}
              className="w-full sm:w-60 sm:shrink-0"
            />

            <SelectFilter
              label="Status"
              allLabel="Todos os Status"
              options={STATUS_FILTER_OPTIONS}
              value={statusFilter === "todos" ? "" : statusFilter}
              onValueChange={(next) =>
                setStatusFilter((next || "todos") as "todos" | ActionStatus)
              }
              className="w-full sm:w-48 sm:shrink-0"
            />

            <SelectFilter
              label="Prioridade"
              allLabel="Todas as prioridades"
              options={PRIORITY_FILTER_OPTIONS}
              value={priorityFilter === "todas" ? "" : priorityFilter}
              onValueChange={(next) =>
                setPriorityFilter((next || "todas") as "todas" | ActionPriority)
              }
              className="w-full sm:w-56 sm:shrink-0"
            />

            <FacetedFilter
              label="Etapas"
              allLabel="Todas as Etapas"
              searchPlaceholder="Buscar situação..."
              emptyText="Nenhuma situação encontrada."
              options={stepOptions}
              value={stepFilter}
              onValueChange={(next) =>
                setStepFilter(STEP_FILTERS.filter((filter) => next.includes(filter)))
              }
              className="w-full sm:w-60 sm:shrink-0"
            />

            {filtersActive ? (
              <div
                data-filter-summary=""
                className="flex items-center gap-1 text-xs text-muted-foreground"
              >
                <span
                  className="whitespace-nowrap tabular-nums"
                  aria-live="polite"
                >
                  {filtered.length}{" "}
                  {filtered.length === 1
                    ? "ação encontrada"
                    : "ações encontradas"}
                </span>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={clearFilters}
                  className="gap-1 text-primary hover:text-primary"
                >
                  <X className="size-3.5" />
                  Limpar filtros
                </Button>
              </div>
            ) : null}
          </div>
        </div>

        {view === "grade" ? <DataGridKeyboardShortcuts /> : null}

        {filtered.length === 0 ? (
          <div className="flex flex-col items-center gap-3 px-4 py-16 text-center">
            <p className="text-base font-bold">
              {actions.length === 0
                ? "Nenhuma ação registrada para o filtro selecionado."
                : "Nenhuma ação encontrada para os filtros aplicados."}
            </p>
            <p className="max-w-2xl text-sm text-muted-foreground">
              {canCreateAction
                ? "Utilize o botão Nova Ação para cadastrar uma nova iniciativa."
                : "Seu perfil não cadastra novas iniciativas."}
            </p>

            {actions.length === 0 ? (
              <Button variant="outline" onClick={clearFilters}>
                Limpar filtros
              </Button>
            ) : null}
          </div>
        ) : view === "quadro" ? (
          <ActionKanban
            actions={filtered}
            today={todayISO()}
            areaById={areaById}
            processById={processById}
            canMove={canMoveAction}
            onMove={handleMoveStatus}
            onOpenAction={(action) => setDialog({ action })}
          />
        ) : (
          <>
            <ActionCards
              actions={filtered}
              areaById={areaById}
              processById={processById}
              onOpenAction={(action) => setDialog({ action })}
              className="md:hidden"
            />
            <div className="max-md:hidden">
              <DataGrid
                {...dataGridProps}
                table={table}
                aria-label="Planos de ação"
                height={600}
                stretchColumns
                actionBar={actionBar}
                className="rounded-none border-0"
              />
            </div>
          </>
        )}
      </div>

      {/* Celular: criar fica sempre ao alcance do polegar, acima da barra. */}
      {canCreateAction ? (
        <>
          <div aria-hidden="true" className="h-14 md:hidden" />
          <Button
            onClick={() => setDialog({ action: null })}
            className="fixed right-4 bottom-[calc(1rem+var(--bottom-nav-height))] z-40 h-12 gap-1.5 rounded-full bg-navy px-5 text-navy-foreground shadow-lg hover:bg-navy/90 md:hidden"
          >
            <Plus className="size-5" />
            Nova Ação
          </Button>
        </>
      ) : null}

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
