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
  effectiveActionStatus,
  storedActionStatus,
} from "@/lib/panorama/action-status";
import {
  ACTION_STATUS_META,
  type Action,
  type ActionStatus,
  type Area,
  type Process,
} from "@/lib/panorama/types";
import { cn } from "@/lib/utils";

/**
 * Ordem das colunas: o fluxo natural de uma ação, com atrasadas antes do fim.
 * "Atrasada" vem do prazo vencido: a coluna só recebe cartões pelo status exibido
 * e não aceita que se solte nada nela (dela, dá para arrastar para as outras).
 */
const BOARD_COLUMNS: ActionStatus[] = [
  "pendente",
  "em-andamento",
  "atrasada",
  "concluida",
];

/** Coluna que só exibe: "Atrasada" não é um status que se escolhe. */
const READ_ONLY_COLUMN: ActionStatus = "atrasada";

type Columns = Record<UniqueIdentifier, Action[]>;

/** Prazo mais próximo primeiro; sem prazo no fim. */
function byDueDate(a: Action, b: Action) {
  return (a.dueDate || "9999").localeCompare(b.dueDate || "9999");
}

function groupByStatus(actions: Action[], today: string): Columns {
  const columns: Columns = {};
  for (const status of BOARD_COLUMNS) columns[status] = [];
  for (const action of [...actions].sort(byDueDate)) {
    columns[effectiveActionStatus(action, today)]?.push(action);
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
  const grouped = useMemo(() => groupByStatus(actions, today), [actions, today]);
  const actionById = useMemo(
    () => new Map(actions.map((action) => [action.id, action])),
    [actions],
  );
  /** Posição dos cartões só durante o arraste; fora dele vale o status salvo. */
  const [draft, setDraft] = useState<Columns | null>(null);
  const draggingRef = useRef(false);
  /** Arraste em curso: a coluna "Atrasada" avisa que não recebe cartões. */
  const [dragging, setDragging] = useState(false);
  const columns = draft ?? grouped;
  // Dica de "arrastar para cá" só para quem consegue mover algum cartão.
  const canMoveAny = useMemo(() => actions.some(canMove), [actions, canMove]);

  const handleValueChange = useCallback(
    (next: Columns) => {
      // Ao cancelar/soltar, o componente devolve o valor de antes: só vale no arraste.
      if (!draggingRef.current) return;
      // Nenhum cartão entra em "Atrasada" pelo arraste (só os que já são de lá).
      const lateIds = new Set(grouped[READ_ONLY_COLUMN]?.map((action) => action.id));
      if (next[READ_ONLY_COLUMN]?.some((action) => !lateIds.has(action.id))) return;
      setDraft(next);
    },
    [grouped],
  );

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
        setDragging(true);
      }}
      onDragCancel={() => {
        draggingRef.current = false;
        setDragging(false);
        setDraft(null);
      }}
      onDragEnd={(event) => {
        draggingRef.current = false;
        setDragging(false);
        const action = actionById.get(String(event.active.id));
        const target = draft ? findColumn(draft, event.active.id) : undefined;
        setDraft(null);
        if (
          action &&
          target &&
          target !== READ_ONLY_COLUMN &&
          target !== effectiveActionStatus(action, today)
        ) {
          onMove(action, target);
        }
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
          const readOnly = status === READ_ONLY_COLUMN;
          return (
            <KanbanColumn
              key={status}
              value={status}
              className={cn(
                "flex size-auto max-h-[min(70vh,720px)] w-[min(85vw,20rem)] shrink-0 snap-start flex-col gap-0 rounded-xl border-0 bg-muted/60 p-0 ring-1 ring-foreground/8 transition-opacity duration-150 ease-out lg:w-auto lg:min-w-0 lg:flex-1 dark:bg-muted/45",
                readOnly && dragging && "opacity-60",
              )}
            >
              <div className="flex flex-wrap items-center gap-x-2 px-3 pt-3 pb-2">
                <span
                  aria-hidden="true"
                  className="size-2 rounded-full"
                  style={{ backgroundColor: meta.color }}
                />
                <h3 className="text-sm font-semibold">{meta.label}</h3>
                <span className="ml-auto rounded-full bg-card px-2 py-0.5 text-xs font-semibold text-muted-foreground tabular-nums ring-1 ring-foreground/8">
                  {items.length}
                </span>
                {readOnly ? (
                  <p className="w-full text-xs leading-snug text-muted-foreground">
                    {dragging
                      ? "Não recebe cartões: vem do prazo vencido."
                      : "Pelo prazo vencido. O status salvo aparece em cada cartão."}
                  </p>
                ) : null}
              </div>
              <div className="flex min-h-24 flex-col gap-2 overflow-y-auto px-2 pb-2">
                {items.length === 0 ? (
                  <p className="m-1 flex flex-1 items-center justify-center rounded-lg border border-dashed px-3 py-6 text-center text-xs text-muted-foreground">
                    {readOnly
                      ? "Nenhuma ação com prazo vencido"
                      : canMoveAny
                        ? "Arraste ações para cá"
                        : "Nenhuma ação"}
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
  const shown = effectiveActionStatus(action, today);
  // Em "Atrasada", o status salvo some da coluna: mostra no cartão.
  const stored = shown === "atrasada" ? storedActionStatus(action.status) : null;

  return (
    <article
      className={cn(
        "group/card flex flex-col gap-2 rounded-lg bg-card p-3 text-left ring-1 ring-foreground/10 transition-[box-shadow,transform] duration-150 ease-out",
        "shadow-[0_1px_2px_0_rgb(0_0_0/0.05)] dark:shadow-none",
        movable ? "cursor-grab" : "cursor-pointer",
        "hover:ring-foreground/20",
        lifted &&
          "rotate-[1.5deg] cursor-grabbing shadow-xl ring-primary/40 dark:shadow-[0_12px_32px_-8px_rgb(0_0_0/0.6)]",
      )}
    >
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
            role="img"
            aria-label="Somente visualização"
            className="size-3 shrink-0 text-muted-foreground"
          />
        )}
        <PriorityBadge priority={action.priority} className="ml-auto" />
      </div>

      <p className="line-clamp-3 text-sm leading-snug font-semibold break-words">
        {action.action || action.problem}
      </p>
      {/* Área pelo ponto colorido (eixo) + nome: lê sem depender só da cor. */}
      <p className="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
        <span
          aria-hidden="true"
          className="size-2 shrink-0 rounded-full"
          style={{ backgroundColor: area?.color ?? "var(--muted-foreground)" }}
        />
        <span className="truncate">
          {[area?.name, process?.name].filter(Boolean).join(" › ")}
        </span>
      </p>

      <div className="flex items-center gap-2">
        <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
          <span
            className={cn(
              "block h-full rounded-full",
              ACTION_STATUS_META[shown].barClass,
            )}
            style={{ width: `${action.progress}%` }}
          />
        </span>
        <span className="text-xs font-semibold tabular-nums">{action.progress}%</span>
      </div>
      {stored ? (
        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <span
            aria-hidden="true"
            className="size-2 shrink-0 rounded-full"
            style={{ backgroundColor: ACTION_STATUS_META[stored].color }}
          />
          Status salvo:{" "}
          <span className="font-semibold text-foreground">
            {ACTION_STATUS_META[stored].label}
          </span>
        </p>
      ) : null}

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
