"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import type { UniqueIdentifier } from "@dnd-kit/core";
import { CalendarClock, ListChecks, Lock, UserRound } from "lucide-react";
import {
  Kanban,
  KanbanBoard,
  KanbanColumn,
  KanbanItem,
  KanbanOverlay,
} from "@/components/ui/kanban";
import { PriorityBadge } from "@/components/panorama/status";
import { daysUntil, deadlineLabel, formatDate } from "@/lib/panorama/format";
import { isStepLate, nextStep } from "@/lib/panorama/steps";
import {
  ACTION_STATUS_META,
  type Action,
  type ActionStatus,
  type Area,
  type Process,
} from "@/lib/panorama/types";
import { cn } from "@/lib/utils";

/** Ordem das colunas: o fluxo natural de uma ação, com atrasadas antes do fim. */
const BOARD_COLUMNS: ActionStatus[] = [
  "pendente",
  "em-andamento",
  "atrasada",
  "concluida",
];

type Columns = Record<UniqueIdentifier, Action[]>;

/** Prazo mais próximo primeiro; sem prazo no fim. */
function byDueDate(a: Action, b: Action) {
  return (a.dueDate || "9999").localeCompare(b.dueDate || "9999");
}

function groupByStatus(actions: Action[]): Columns {
  const columns: Columns = {};
  for (const status of BOARD_COLUMNS) columns[status] = [];
  for (const action of [...actions].sort(byDueDate)) {
    columns[action.status]?.push(action);
  }
  return columns;
}

function findColumn(columns: Columns, id: UniqueIdentifier) {
  return BOARD_COLUMNS.find((status) =>
    columns[status]?.some((action) => action.id === id),
  );
}

/**
 * Plano de Ação em quadro: uma coluna por status. Arrastar um cartão para
 * outra coluna muda o status (as regras ficam com quem chama, em `onMove`).
 * Visão opcional: a grade continua disponível.
 */
export function ActionKanban({
  actions,
  today,
  areaById,
  processById,
  canMove,
  onMove,
  onOpenAction,
  className,
}: {
  actions: Action[];
  today: string;
  areaById: Map<string, Area>;
  processById: Map<string, Process>;
  /** Pode arrastar este cartão (perfil e nível de acesso ao processo). */
  canMove: (action: Action) => boolean;
  /** Pedido de troca de status ao soltar em outra coluna. */
  onMove: (action: Action, status: ActionStatus) => void;
  onOpenAction: (action: Action) => void;
  className?: string;
}) {
  const grouped = useMemo(() => groupByStatus(actions), [actions]);
  const actionById = useMemo(
    () => new Map(actions.map((action) => [action.id, action])),
    [actions],
  );
  /** Posição dos cartões só durante o arraste; fora dele vale o status salvo. */
  const [draft, setDraft] = useState<Columns | null>(null);
  const draggingRef = useRef(false);
  const columns = draft ?? grouped;

  const handleValueChange = useCallback((next: Columns) => {
    // Ao cancelar/soltar, o componente devolve o valor de antes: só vale no arraste.
    if (draggingRef.current) setDraft(next);
  }, []);

  return (
    <Kanban
      value={columns}
      onValueChange={handleValueChange}
      getItemValue={(action) => action.id}
      getColumnLabel={(column) =>
        ACTION_STATUS_META[column as ActionStatus]?.label ?? String(column)
      }
      getItemLabel={(action) => `${action.id} · ${action.action || action.problem}`}
      // A ordem dentro da coluna é sempre por prazo: soltar só muda o status.
      onMove={() => {}}
      onDragStart={() => {
        draggingRef.current = true;
      }}
      onDragCancel={() => {
        draggingRef.current = false;
        setDraft(null);
      }}
      onDragEnd={(event) => {
        draggingRef.current = false;
        const action = actionById.get(String(event.active.id));
        const target = draft ? findColumn(draft, event.active.id) : undefined;
        setDraft(null);
        if (action && target && target !== action.status) onMove(action, target);
      }}
    >
      <KanbanBoard
        aria-label="Quadro do Plano de Ação por status"
        className={cn(
          // Celular: colunas lado a lado com rolagem e encaixe por coluna.
          "items-start gap-3 overflow-x-auto p-3 max-lg:snap-x max-lg:snap-mandatory",
          className,
        )}
      >
        {BOARD_COLUMNS.map((status) => {
          const items = columns[status] ?? [];
          const meta = ACTION_STATUS_META[status];
          return (
            <KanbanColumn
              key={status}
              value={status}
              className="flex size-auto max-h-[min(70vh,720px)] w-[min(85vw,20rem)] shrink-0 snap-start flex-col gap-0 rounded-xl border-0 bg-muted/60 p-0 ring-1 ring-foreground/8 lg:w-auto lg:min-w-0 lg:flex-1 dark:bg-muted/45"
            >
              <div className="flex items-center gap-2 px-3 pt-3 pb-2">
                <span
                  aria-hidden="true"
                  className="size-2 rounded-full"
                  style={{ backgroundColor: meta.color }}
                />
                <h3 className="text-sm font-semibold">{meta.label}</h3>
                <span className="ml-auto rounded-full bg-card px-2 py-0.5 text-xs font-semibold text-muted-foreground tabular-nums ring-1 ring-foreground/8">
                  {items.length}
                </span>
              </div>
              <div className="flex min-h-24 flex-col gap-2 overflow-y-auto px-2 pb-2">
                {items.length === 0 ? (
                  <p className="m-1 flex flex-1 items-center justify-center rounded-lg border border-dashed px-3 py-6 text-center text-xs text-muted-foreground">
                    Arraste ações para cá
                  </p>
                ) : null}
                {items.map((action) => {
                  const movable = canMove(action);
                  return (
                    <KanbanItem
                      key={action.id}
                      value={action.id}
                      // Sem permissão: não arrasta, mas abre ao clicar.
                      asHandle={movable}
                      onClick={() => onOpenAction(action)}
                      // touch-manipulation: o toque longo arrasta, o curto rola a coluna.
                      className="touch-manipulation rounded-lg focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-0 data-dragging:opacity-40"
                    >
                      <ActionKanbanCard
                        action={action}
                        today={today}
                        area={areaById.get(action.areaId)}
                        process={processById.get(action.processId)}
                        movable={movable}
                        onOpen={() => onOpenAction(action)}
                      />
                    </KanbanItem>
                  );
                })}
              </div>
            </KanbanColumn>
          );
        })}
      </KanbanBoard>
      <KanbanOverlay>
        {({ value, variant }) => {
          const action = actionById.get(String(value));
          if (variant !== "item" || !action) return null;
          return (
            <ActionKanbanCard
              action={action}
              today={today}
              area={areaById.get(action.areaId)}
              process={processById.get(action.processId)}
              movable
              lifted
            />
          );
        }}
      </KanbanOverlay>
    </Kanban>
  );
}

function ActionKanbanCard({
  action,
  today,
  area,
  process,
  movable,
  lifted = false,
  onOpen,
}: {
  action: Action;
  today: string;
  area?: Area;
  process?: Process;
  movable: boolean;
  /** Cópia que acompanha o ponteiro durante o arraste. */
  lifted?: boolean;
  onOpen?: () => void;
}) {
  const open = action.status !== "concluida";
  const days = action.dueDate ? daysUntil(action.dueDate, today) : null;
  const late = open && days !== null && days < 0;
  const next = nextStep(action.steps);
  const nextLate = next ? isStepLate(next, today) : false;
  const stepsDone = action.steps.filter((step) => step.done).length;

  return (
    <article
      className={cn(
        "group/card relative flex flex-col gap-2 overflow-hidden rounded-lg bg-card p-3 text-left ring-1 ring-foreground/10 transition-[box-shadow,transform] duration-150 ease-out",
        "shadow-[0_1px_2px_0_rgb(0_0_0/0.05)] dark:shadow-none",
        movable ? "cursor-grab" : "cursor-pointer",
        "hover:ring-foreground/20",
        lifted &&
          "rotate-[1.5deg] cursor-grabbing shadow-xl ring-primary/40 dark:shadow-[0_12px_32px_-8px_rgb(0_0_0/0.6)]",
      )}
    >
      {/* Faixa da área: identifica o eixo sem precisar ler. */}
      <span
        aria-hidden="true"
        className="absolute inset-y-0 left-0 w-1"
        style={{ backgroundColor: area?.color ?? "transparent" }}
      />

      <div className="flex items-center gap-1.5">
        {onOpen ? (
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              onOpen();
            }}
            className="rounded text-xs font-bold text-primary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring/50"
          >
            {action.id}
          </button>
        ) : (
          <span className="text-xs font-bold text-primary">{action.id}</span>
        )}
        {movable ? null : (
          <Lock
            aria-label="Somente visualização"
            className="size-3 text-muted-foreground"
          />
        )}
        <PriorityBadge priority={action.priority} className="ml-auto" />
      </div>

      <p className="line-clamp-3 text-sm leading-snug font-semibold break-words">
        {action.action || action.problem}
      </p>
      <p className="truncate text-xs text-muted-foreground">
        {[area?.name, process?.name].filter(Boolean).join(" › ")}
      </p>

      <div className="flex items-center gap-2">
        <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
          <span
            className={cn(
              "block h-full rounded-full",
              ACTION_STATUS_META[action.status].barClass,
            )}
            style={{ width: `${action.progress}%` }}
          />
        </span>
        <span className="text-xs font-semibold tabular-nums">{action.progress}%</span>
      </div>

      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
        <span className="flex min-w-0 max-w-full items-center gap-1">
          <UserRound aria-hidden="true" className="size-3.5 shrink-0" />
          <span className="truncate">{action.responsible}</span>
        </span>
        {days !== null ? (
          <span
            className={cn(
              "flex items-center gap-1 whitespace-nowrap",
              late && "font-semibold text-destructive",
            )}
          >
            <CalendarClock aria-hidden="true" className="size-3.5 shrink-0" />
            {open && days <= 7 ? deadlineLabel(days) : formatDate(action.dueDate)}
          </span>
        ) : null}
        {action.steps.length > 0 ? (
          <span
            className={cn(
              "flex items-center gap-1 whitespace-nowrap tabular-nums",
              nextLate && "font-semibold text-destructive",
            )}
            title={next ? `Próxima etapa: ${next.title}` : undefined}
          >
            <ListChecks aria-hidden="true" className="size-3.5 shrink-0" />
            {stepsDone}/{action.steps.length}
            <span className="sr-only"> etapas concluídas</span>
          </span>
        ) : null}
      </div>
    </article>
  );
}
