"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useMemo, useState, type CSSProperties } from "react";
import {
  BarChart3,
  Filter,
  ListChecks,
  Pencil,
  Plus,
  TriangleAlert,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
} from "@/components/ui/hover-card";
import { PanoramaShell } from "@/components/panorama/panorama-shell";
import { Donut } from "@/components/panorama/donut";
import { ProcessDialog } from "@/components/panorama/process-dialog";
import { ActionDialog } from "@/components/panorama/action-dialog";
import { QuickStatusPopover } from "@/components/panorama/quick-status-popover";
import { StatusIcon } from "@/components/panorama/status";
import { usePanorama } from "@/lib/panorama/store";
import {
  formatDateTime,
  formatPercent,
  percent,
  pluralize,
  todayISO,
} from "@/lib/panorama/format";
import type { Action, Process } from "@/lib/panorama/types";
import { catalogIds, dimensionInfo, statusInfo } from "@/lib/panorama/lookup";
import { getIcon } from "@/lib/panorama/icons";
import { readableTextColor } from "@/lib/panorama/colors";
import { isActionOverdue } from "@/lib/panorama/action-status";
import { cn } from "@/lib/utils";

type ProcessDialogState = {
  process: Process | null;
  areaId?: string;
} | null;

type ActionDialogState = {
  action: Action | null;
  processId?: string;
  areaId?: string;
  /** Aberto a partir do formulário de processo: fica por cima dele. */
  fromProcess?: boolean;
} | null;

export default function PanoramaPage() {
  const {
    areas,
    processes,
    actions,
    statuses,
    dimensionsCatalog,
    updatedAt,
    hydrated,
    permissions,
    canEditArea,
  } = usePanorama();
  // "Novo Processo" só se houver alguma área com nível "Editar".
  const canCreateProcess =
    permissions.process.create && areas.some((area) => canEditArea(area.id));

  // ?status= na URL (ex.: vindo dos cartões do Dashboard) pré-filtra os processos.
  const searchParams = useSearchParams();
  const requestedStatus = searchParams.get("status") || "todos";
  const [rawStatusFilter, setStatusFilter] = useState<string>(requestedStatus);
  const [syncedStatus, setSyncedStatus] = useState(requestedStatus);
  if (requestedStatus !== syncedStatus) {
    setSyncedStatus(requestedStatus);
    setStatusFilter(requestedStatus);
  }
  const [dimensionFilter, setDimensionFilter] = useState<string>("todas");
  const [processDialog, setProcessDialog] = useState<ProcessDialogState>(null);
  const [actionDialog, setActionDialog] = useState<ActionDialogState>(null);

  // Aceita IDs padrão (ex.: ?status=alerta) mesmo que o catálogo use outro slug.
  const statusFilter =
    rawStatusFilter === "todos"
      ? "todos"
      : statusInfo(rawStatusFilter, statuses).id;

  const total = processes.length;
  const filteredProcesses = useMemo(
    () =>
      processes.filter((process) => {
        const matchesStatus =
          statusFilter === "todos" || process.status === statusFilter;
        const matchesDimension =
          dimensionFilter === "todas" ||
          process.dimensions.includes(dimensionFilter);
        return matchesStatus && matchesDimension;
      }),
    [dimensionFilter, processes, statusFilter],
  );

  const statusIds = useMemo(
    () =>
      catalogIds(
        statuses.map((status) => status.id),
        processes.map((process) => process.status),
      ),
    [processes, statuses],
  );
  const dimensionIds = useMemo(
    () =>
      catalogIds(
        dimensionsCatalog.map((dimension) => dimension.id),
        processes.flatMap((process) => process.dimensions),
      ),
    [dimensionsCatalog, processes],
  );

  const countsByStatus = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const status of statusIds) counts[status] = 0;
    for (const process of processes) {
      counts[process.status] = (counts[process.status] ?? 0) + 1;
    }
    return counts;
  }, [processes, statusIds]);

  // IDs reais do catálogo (o admin pode ter cadastrado, p.ex., "em-alerta").
  const criticoId = statusInfo("critico", statuses).id;
  const alertaId = statusInfo("alerta", statuses).id;
  const estruturandoId = statusInfo("estruturando", statuses).id;
  const funcionandoId = statusInfo("funcionando", statuses).id;

  const critical = processes.filter(
    (process) => process.status === criticoId,
  );
  const warning = processes.filter((process) => process.status === alertaId);
  const structuring = processes.filter(
    (process) => process.status === estruturandoId,
  );
  const functioning = countsByStatus[funcionandoId] ?? 0;

  const criticalWithoutAction = critical.filter(
    (process) =>
      !actions.some((action) => action.processId === process.id),
  );

  const outsideNormal = processes.filter(
    (process) => process.status !== funcionandoId,
  );
  const processDimension = outsideNormal.filter((process) =>
    process.dimensions.includes("pr"),
  ).length;
  const techDimension = outsideNormal.filter((process) =>
    process.dimensions.includes("t"),
  ).length;
  const techCriticalAdmin = outsideNormal.filter(
    (process) =>
      process.dimensions.includes("t") &&
      process.status === criticoId &&
      areas.find((area) => area.id === process.areaId)?.name ===
        "Administração",
  ).length;

  function describeAreas(list: Process[]) {
    const distribution = areas
      .map((area) => ({
        name: area.name,
        count: list.filter((process) => process.areaId === area.id).length,
      }))
      .filter((item) => item.count > 0);

    if (distribution.length === 0) return "sem processos";
    return distribution
      .map((item) => `${item.name} (${item.count})`)
      .join(" e ");
  }

  function openNewProcess(areaId?: string) {
    setProcessDialog({ process: null, areaId });
  }

  function openEditProcess(process: Process) {
    setProcessDialog({ process, areaId: process.areaId });
  }

  // O formulário de processo continua aberto por baixo: ao cancelar ou salvar
  // a ação, o usuário volta para ele exatamente como estava.
  function handleCreateAction(processId: string) {
    const process = processes.find((item) => item.id === processId);
    setActionDialog({
      action: null,
      processId,
      areaId: process?.areaId,
      fromProcess: true,
    });
  }

  const filtersActive =
    statusFilter !== "todos" || dimensionFilter !== "todas";

  // Ações por processo (total e atrasadas) para o selo de cada cartão.
  const actionStatsByProcess = useMemo(() => {
    const stats = new Map<string, { total: number; late: number }>();
    const today = todayISO();
    for (const action of actions) {
      const current = stats.get(action.processId) ?? { total: 0, late: 0 };
      current.total += 1;
      // Atrasada = prazo vencido e não concluída (mesma regra do Plano de Ação).
      if (isActionOverdue(action, today)) current.late += 1;
      stats.set(action.processId, current);
    }
    return stats;
  }, [actions]);

  const actionDialogElement = (
    <ActionDialog
      open={actionDialog !== null}
      onOpenChange={(open) => {
        if (!open) setActionDialog(null);
      }}
      action={actionDialog?.action ?? null}
      defaultProcessId={actionDialog?.processId}
      defaultAreaId={actionDialog?.areaId}
    />
  );

  // Colunas pela quantidade de áreas: sem coluna vazia sobrando à direita.
  const areaGridClass =
    areas.length >= 3
      ? "lg:grid-cols-2 xl:grid-cols-3"
      : areas.length === 2
        ? "lg:grid-cols-2"
        : "";

  return (
    <PanoramaShell title="Panorama" titleHidden>
      <section
        aria-labelledby="panorama-status-title"
        className="overflow-hidden rounded-xl bg-card shadow-xs ring-1 ring-foreground/10"
      >
        <div className="flex items-center justify-center gap-2 surface-navy bg-navy px-4 py-2 text-navy-foreground">
          <h2
            id="panorama-status-title"
            className="text-xs font-bold tracking-[0.12em] uppercase"
          >
            Status dos Processos
          </h2>
          <span className="hidden text-xs opacity-70 sm:inline">
            · {total} {pluralize(total, "processo", "processos")} · clique
            para filtrar
          </span>
        </div>
        {/* Grade adaptável: todos os status numa linha (sem card sobrando
            sozinho); 2 por linha no celular. */}
        <div className="grid grid-cols-2 gap-2 p-3 max-sm:[&>:last-child:nth-child(odd)]:col-span-2 sm:grid-cols-[repeat(auto-fit,minmax(9.5rem,1fr))] sm:gap-3">
          {statusIds.map((statusId) => {
            const info = statusInfo(statusId, statuses);
            const count = countsByStatus[statusId] ?? 0;
            const active = statusFilter === statusId;
            return (
              <button
                key={statusId}
                type="button"
                aria-pressed={active}
                title={
                  active
                    ? "Mostrar todos os status"
                    : `Filtrar processos: ${info.label.toLowerCase()}`
                }
                onClick={() => setStatusFilter(active ? "todos" : statusId)}
                className={cn(
                  "overflow-hidden rounded-lg border bg-card text-left transition-shadow hover:shadow-sm focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none",
                  active ? "border-navy ring-2 ring-navy/30" : "border-border",
                  statusFilter !== "todos" && !active && "opacity-60",
                )}
              >
                <div
                  className="truncate px-2 py-1.5 text-center text-sm font-bold"
                  style={{
                    backgroundColor: info.hex,
                    color: readableTextColor(info.hex),
                  }}
                >
                  {info.label}
                </div>
                <div className="py-2 text-center sm:py-3">
                  <div
                    className="text-2xl leading-none font-bold tabular-nums sm:text-3xl"
                    style={{ color: info.hex }}
                  >
                    {count}
                  </div>
                  <div className="mt-1 text-xs text-muted-foreground">
                    {formatPercent(percent(count, total))}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      <div className="flex flex-wrap items-center gap-2 rounded-xl bg-card px-3 py-2 ring-1 ring-foreground/10">
        <div
          role="group"
          aria-label="Filtrar por dimensão"
          className="flex flex-wrap items-center gap-1"
        >
          <span className="mr-1 flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
            <Filter className="size-3.5" />
            Dimensão:
          </span>
          <button
            type="button"
            aria-pressed={dimensionFilter === "todas"}
            onClick={() => setDimensionFilter("todas")}
            className={cn(
              "inline-flex h-7 items-center rounded-md border px-2 text-xs font-medium transition-colors",
              dimensionFilter === "todas"
                ? "border-navy bg-navy text-navy-foreground"
                : "border-transparent text-foreground/80 hover:bg-muted",
            )}
          >
            Todas
          </button>
          {dimensionIds.map((dimensionId) => {
            const info = dimensionInfo(dimensionId, dimensionsCatalog);
            const Icon = getIcon(info.icon);
            const active = dimensionFilter === dimensionId;
            return (
              <button
                key={dimensionId}
                type="button"
                aria-pressed={active}
                title={info.description}
                onClick={() => setDimensionFilter(active ? "todas" : dimensionId)}
                className={cn(
                  "inline-flex h-7 items-center gap-1.5 rounded-md border px-2 text-xs font-medium transition-colors",
                  active
                    ? "border-navy bg-navy text-navy-foreground"
                    : "border-transparent text-foreground/80 hover:bg-muted",
                )}
              >
                <Icon className="size-3.5" />
                {info.label}
              </button>
            );
          })}
        </div>

        {/* Celular: linha divisória entre os filtros e as ações abaixo. */}
        <div aria-hidden="true" className="h-px basis-full bg-border sm:hidden" />

        {/* Fica junto dos filtros que limpa (como no Plano de Ação),
            não ao lado do botão principal. */}
        {filtersActive ? (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setStatusFilter("todos");
              setDimensionFilter("todas");
            }}
            className="gap-1 text-primary hover:text-primary"
          >
            <X className="size-3.5" />
            Limpar filtros
          </Button>
        ) : null}

        {canCreateProcess ? (
          <div className="ml-auto flex items-center gap-2">
            <Button
              onClick={() => openNewProcess()}
              className="gap-1.5 bg-navy text-navy-foreground hover:bg-navy/90"
            >
              <Plus className="size-4" />
              Novo Processo
            </Button>
          </div>
        ) : null}
      </div>

      {!hydrated ? (
        // Enquanto carrega, não afirma que "não há áreas".
        <div aria-busy="true" aria-label="Carregando" className="grid gap-3 lg:grid-cols-2">
          {[0, 1].map((item) => (
            <div
              key={item}
              className="h-48 animate-pulse rounded-xl bg-card ring-1 ring-foreground/10"
            >
              <div className="h-11 rounded-t-xl bg-muted" />
            </div>
          ))}
        </div>
      ) : areas.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-border bg-card px-4 py-12 text-center">
          {permissions.scope === "all" ? (
            <>
              <p className="text-sm font-semibold">
                Nenhuma macro-área cadastrada.
              </p>
              <p className="max-w-md text-sm text-muted-foreground">
                Cadastre as áreas do panorama para organizar os processos em
                colunas.
              </p>
            </>
          ) : (
            <>
              <p className="text-sm font-semibold">
                Nenhuma área ou processo liberado para você.
              </p>
              <p className="max-w-md text-sm text-muted-foreground">
                Peça ao administrador para vincular você às áreas e
                processos que acompanha.
              </p>
            </>
          )}
          {permissions.area.create ? (
            <Button
              render={<Link href="/user/areas" />}
              nativeButton={false}
              className="mt-2 bg-navy text-navy-foreground hover:bg-navy/90"
            >
              Cadastrar áreas
            </Button>
          ) : null}
        </div>
      ) : (
        <div className={cn("grid items-start gap-3", areaGridClass)}>
          {areas.map((area) => {
            const areaProcesses = filteredProcesses.filter(
              (process) => process.areaId === area.id,
            );
            const areaActions = actions.filter((action) => {
              const process = processes.find(
                (item) => item.id === action.processId,
              );
              return process?.areaId === area.id;
            });
            const textColor = readableTextColor(area.color);

            return (
              <section
                key={area.id}
                aria-label={area.name}
                className="overflow-hidden rounded-xl bg-card shadow-xs ring-1 ring-foreground/10"
              >
                <header
                  // No celular o nome ocupa a linha inteira e os selos descem,
                  // em vez de o nome ser cortado.
                  className="flex flex-wrap items-center gap-x-2 gap-y-1.5 px-3 py-2"
                  style={{
                    backgroundColor: area.color,
                    // Degradê discreto na própria cor da área: escurece com
                    // texto branco e clareia com texto escuro, mantendo o contraste.
                    backgroundImage: `linear-gradient(135deg, ${area.color} 0%, color-mix(in oklab, ${area.color} 82%, ${textColor === "#ffffff" ? "black" : "white"}) 100%)`,
                    color: textColor,
                  }}
                >
                  <h2 className="min-w-0 basis-full truncate text-sm font-extrabold tracking-wide uppercase sm:flex-1 sm:basis-auto">
                    {area.name}
                  </h2>
                  <span
                    className="ml-auto shrink-0 rounded-full border px-2 py-0.5 text-xs font-semibold"
                    style={{ borderColor: `${textColor}66` }}
                  >
                    {areaProcesses.length}{" "}
                    {areaProcesses.length === 1 ? "processo" : "processos"}
                  </span>
                  {areaActions.length > 0 ? (
                    <Link
                      href={`/user/plano-de-acao?area=${encodeURIComponent(area.id)}`}
                      title={`Ver ${areaActions.length === 1 ? "a ação" : `as ${areaActions.length} ações`} de ${area.name} no Plano de Ação`}
                      className="inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-semibold transition-colors hover:bg-white/20 focus-visible:ring-2 focus-visible:ring-white/60 focus-visible:outline-none"
                      style={{ borderColor: `${textColor}66` }}
                    >
                      <ListChecks className="size-3.5" />
                      {areaActions.length}{" "}
                      {areaActions.length === 1 ? "ação" : "ações"}
                    </Link>
                  ) : (
                    <span
                      title={`Nenhuma ação no Plano de Ação para ${area.name}`}
                      className="inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-semibold opacity-70"
                      style={{ borderColor: `${textColor}44` }}
                    >
                      <ListChecks className="size-3.5" />0 ações
                    </span>
                  )}
                  {permissions.process.create && canEditArea(area.id) ? (
                    <button
                      type="button"
                      aria-label={`Novo processo em ${area.name}`}
                      title={`Novo processo em ${area.name}`}
                      onClick={() => openNewProcess(area.id)}
                      className="flex size-6 shrink-0 items-center justify-center rounded border transition-colors hover:bg-white/20"
                      style={{ borderColor: `${textColor}66` }}
                    >
                      <Plus className="size-3.5" />
                    </button>
                  ) : null}
                </header>

                <div className="flex flex-col gap-2 p-2">
                  {areaProcesses.length === 0 ? (
                    <p className="rounded-lg border border-dashed border-border px-3 py-5 text-center text-xs text-muted-foreground">
                      {filtersActive
                        ? "Nenhum processo neste filtro."
                        : "Nenhum processo cadastrado nesta área."}
                    </p>
                  ) : (
                    areaProcesses.map((process) => {
                      const Icon = getIcon(process.icon);
                      return (
                        <div
                          key={process.id}
                          className="group flex items-center gap-2 rounded-lg border border-border border-l-4 border-l-(--process-accent) bg-card py-2 pr-1.5 pl-2 shadow-xs transition-shadow duration-200 ease-out hover:shadow-sm"
                          style={{
                            "--process-accent": area.color,
                          } as CSSProperties}
                        >
                          <button
                            type="button"
                            onClick={() => openEditProcess(process)}
                            title={`Editar ${process.name}`}
                            className="flex size-9 shrink-0 items-center justify-center rounded-md border border-border bg-muted/40 text-foreground"
                          >
                            <Icon className="size-4" />
                          </button>
                          <div className="flex min-w-0 flex-1 flex-col gap-1">
                            <button
                              type="button"
                              onClick={() => openEditProcess(process)}
                              title={`Editar ${process.name}`}
                              className="text-left text-sm font-bold max-sm:line-clamp-2 sm:truncate text-foreground transition-colors group-hover:text-primary"
                            >
                              {process.name}
                            </button>
                            <span className="flex flex-wrap items-center gap-1">
                              {/* O selo é o próprio atalho de troca de status. */}
                              <QuickStatusPopover process={process} trigger="badge" />
                              {process.dimensions.map((dimension) => {
                                const info = dimensionInfo(
                                  dimension,
                                  dimensionsCatalog,
                                );
                                const DimensionIcon = getIcon(info.icon);
                                return (
                                  <HoverCard key={dimension}>
                                    <HoverCardTrigger
                                      render={
                                        <span
                                          aria-label={info.label}
                                          className="flex size-6 items-center justify-center rounded border border-border bg-muted/70 text-muted-foreground"
                                        />
                                      }
                                    >
                                      <DimensionIcon className="size-3.5" />
                                    </HoverCardTrigger>
                                    <HoverCardContent className="w-56">
                                      <p className="text-xs font-bold text-foreground">
                                        {info.label} ({info.shortLabel})
                                      </p>
                                      <p className="mt-1 text-xs leading-snug text-muted-foreground">
                                        {info.description}
                                      </p>
                                    </HoverCardContent>
                                  </HoverCard>
                                );
                              })}
                            </span>
                          </div>

                          <div className="flex shrink-0 items-center gap-1 self-start">
                            {(() => {
                              const stats = actionStatsByProcess.get(process.id);
                              const total = stats?.total ?? 0;
                              const late = stats?.late ?? 0;
                              if (total === 0) {
                                return (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setActionDialog({
                                        action: null,
                                        processId: process.id,
                                        areaId: process.areaId,
                                      })
                                    }
                                    aria-label={`Nenhuma ação em ${process.name}. Criar ação`}
                                    title="Nenhuma ação no Plano de Ação — clique para criar"
                                    className="inline-flex h-7 items-center gap-1 rounded-md border border-dashed border-border px-1.5 text-xs font-semibold text-muted-foreground transition-colors hover:border-primary/40 hover:text-primary"
                                  >
                                    <ListChecks className="size-3.5" />0
                                  </button>
                                );
                              }
                              const label = `${total} ${total === 1 ? "ação" : "ações"}${late > 0 ? `, ${late} ${late === 1 ? "atrasada" : "atrasadas"}` : ""}`;
                              return (
                                <Link
                                  href={`/user/plano-de-acao?area=${encodeURIComponent(process.areaId)}&process=${encodeURIComponent(process.id)}`}
                                  aria-label={`${label} — ver no Plano de Ação`}
                                  title={`${label} — ver no Plano de Ação`}
                                  className={cn(
                                    "inline-flex h-7 items-center gap-1 rounded-md border px-1.5 text-xs font-semibold tabular-nums transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none",
                                    late > 0
                                      ? "border-destructive/30 bg-destructive/10 text-destructive hover:bg-destructive/15"
                                      : "border-primary/25 bg-primary/5 text-primary hover:bg-primary/10",
                                  )}
                                >
                                  <ListChecks className="size-3.5" />
                                  {total}
                                  {late > 0 ? (
                                    <span className="inline-flex items-center gap-0.5">
                                      <span aria-hidden="true">·</span>
                                      <TriangleAlert className="size-3" />
                                      {late}
                                    </span>
                                  ) : null}
                                </Link>
                              );
                            })()}
                            <button
                              type="button"
                              onClick={() => openEditProcess(process)}
                              aria-label={`Editar ${process.name}`}
                              title="Editar processo"
                              className="flex size-7 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                            >
                              <Pencil className="size-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </section>
            );
          })}
        </div>
      )}

      <div className="grid items-start gap-4">
        <section
          aria-labelledby="panorama-legend-title"
          className="overflow-hidden rounded-xl bg-card shadow-xs ring-1 ring-foreground/10"
        >
          <header className="surface-navy bg-navy px-4 py-2 text-navy-foreground">
            <h2
              id="panorama-legend-title"
              className="text-xs font-bold tracking-wide uppercase"
            >
              Legenda e distribuição
            </h2>
          </header>

          {/* Gráfico | status (com contagem) | dimensões, lado a lado no
              desktop; empilhados no celular. */}
          <div className="grid gap-6 p-4 md:grid-cols-[auto_1fr] xl:grid-cols-[auto_1.2fr_1fr]">
            <div className="flex justify-center md:row-span-2 xl:row-span-1">
              <Donut
                segments={statusIds.map((statusId) => {
                  const info = statusInfo(statusId, statuses);
                  return {
                    label: info.label,
                    value: countsByStatus[statusId] ?? 0,
                    color: info.hex,
                  };
                })}
                size={158}
                thickness={26}
                centerLabel={total}
                centerSub="processos"
              />
            </div>

            <div>
              <p className="text-xs font-bold tracking-wide text-muted-foreground uppercase">
                Status operacional
              </p>
              <ul className="mt-2 flex flex-col">
                {statuses.map((status) => {
                  const count = countsByStatus[status.id] ?? 0;
                  return (
                    <li
                      key={status.id}
                      className="flex gap-2 border-b border-border py-2 last:border-0"
                    >
                      <StatusIcon status={status.id} size="lg" className="mt-0.5" />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm leading-tight font-bold">
                          {status.label}
                        </p>
                        <p className="mt-0.5 text-xs leading-snug text-muted-foreground">
                          {status.description}
                        </p>
                      </div>
                      <p className="shrink-0 text-right text-sm tabular-nums">
                        <strong>{count}</strong>{" "}
                        <span className="text-xs text-muted-foreground">
                          ({formatPercent(percent(count, total))})
                        </span>
                      </p>
                    </li>
                  );
                })}
              </ul>
            </div>

            <div>
              <p className="text-xs font-bold tracking-wide text-muted-foreground uppercase">
                Dimensões de suporte
              </p>
              <ul className="mt-2 flex flex-col">
                {dimensionsCatalog.map((dimension) => {
                  const Icon = getIcon(dimension.icon);
                  return (
                    <li
                      key={dimension.id}
                      className="flex gap-2 border-b border-border py-2 last:border-0"
                    >
                      <span className="flex size-8 shrink-0 items-center justify-center rounded-md border border-border bg-muted/40">
                        <Icon className="size-4" />
                      </span>
                      <div>
                        <p className="text-sm leading-tight font-bold">
                          {dimension.label} ({dimension.shortLabel})
                        </p>
                        <p className="mt-0.5 text-xs leading-snug text-muted-foreground">
                          {dimension.description}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>
        </section>

        {/* Principais Insights — oculto por enquanto (solicitação do usuário).
            Para reativar, descomente este bloco e coloque o grid acima em
            duas colunas (ex.: `xl:grid-cols-[1.6fr_1fr]`). */}
        {/* <section className="rounded-xl border border-sky-200 bg-sky-50/70 p-4 shadow-xs ring-1 ring-sky-100">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-xs font-bold tracking-wide text-sky-950 uppercase">
              <BarChart3 className="size-4" />
              Principais Insights
            </h2>
            <Link
              href="/user/dashboard"
              className="rounded-md bg-navy px-2.5 py-1 text-[11px] font-semibold text-navy-foreground no-underline transition-colors hover:bg-navy/90"
            >
              Ver detalhes →
            </Link>
          </div>

          {critical.length > 0 ? (
            <div
              className={cn(
                "mt-3 rounded-lg border px-3 py-2 text-xs",
                criticalWithoutAction.length > 0
                  ? "border-red-200 bg-red-50 text-red-800"
                  : "border-emerald-200 bg-emerald-50 text-emerald-800",
              )}
            >
              <TriangleAlert className="mr-1 inline size-3.5 align-[-2px]" />
              {criticalWithoutAction.length > 0 ? (
                <>
                  <strong>
                    {criticalWithoutAction.length === critical.length
                      ? `Nenhum dos ${critical.length} críticos tem ação no Plano de Ação.`
                      : `${criticalWithoutAction.length} de ${critical.length} críticos ainda sem ação no Plano de Ação.`}
                  </strong>{" "}
                  <Link
                    href="/user/plano-de-acao"
                    className="font-bold underline underline-offset-2"
                  >
                    Criar ações →
                  </Link>
                </>
              ) : (
                <strong>
                  Todos os {critical.length} processos críticos possuem ação no
                  Plano de Ação.
                </strong>
              )}
            </div>
          ) : null}

          {critical.length > 0 ? (
            <div className="mt-3">
              <p className="text-xs">
                <span className="mr-1.5 inline-block size-2 rounded-full bg-red-600 align-middle" />
                <strong>
                  {critical.length}{" "}
                  {pluralize(critical.length, "processo crítico", "processos críticos")}
                </strong>
                : {describeAreas(critical)}.
              </p>
              <div className="mt-1.5 flex flex-wrap gap-1">
                {critical.map((process) => (
                  <span
                    key={process.id}
                    className="rounded-md border border-sky-200 bg-white px-1.5 py-0.5 text-[10px] font-medium text-sky-800"
                  >
                    {process.name}
                  </span>
                ))}
              </div>
            </div>
          ) : null}

          {warning.length > 0 ? (
            <div className="mt-3">
              <p className="text-xs">
                <span className="mr-1.5 inline-block size-2 rounded-full bg-amber-500 align-middle" />
                <strong>{warning.length} em alerta</strong>
              </p>
              <div className="mt-1.5 flex flex-wrap gap-1">
                {warning.map((process) => (
                  <span
                    key={process.id}
                    className="rounded-md border border-sky-200 bg-white px-1.5 py-0.5 text-[10px] font-medium text-sky-800"
                  >
                    {process.name}
                  </span>
                ))}
              </div>
            </div>
          ) : null}

          {structuring.length > 0 ? (
            <div className="mt-3">
              <p className="text-xs">
                <span className="mr-1.5 inline-block size-2 rounded-full bg-sky-600 align-middle" />
                <strong>{structuring.length} em estruturação</strong>
              </p>
              <div className="mt-1.5 flex flex-wrap gap-1">
                {structuring.map((process) => (
                  <span
                    key={process.id}
                    className="rounded-md border border-sky-200 bg-white px-1.5 py-0.5 text-[10px] font-medium text-sky-800"
                  >
                    {process.name}
                  </span>
                ))}
              </div>
            </div>
          ) : null}

          <div className="mt-3 border-t border-sky-200 pt-2.5 text-xs leading-relaxed">
            <p>
              <span className="mr-1.5 inline-block size-2 rounded-full bg-slate-500 align-middle" />
              <strong>Dimensões:</strong> Processo (Pr) está em{" "}
              {processDimension} dos {outsideNormal.length} processos fora de
              operação normal; Tecnologia (T) aparece em {techDimension}
              {techCriticalAdmin > 0 && techCriticalAdmin === techDimension
                ? ", todos críticos de Administração"
                : ""}
              .
            </p>
            <p className="mt-2">
              <span className="mr-1.5 inline-block size-2 rounded-full bg-emerald-600 align-middle" />
              <strong>
                {functioning} de {total} funcionando
              </strong>{" "}
              ({formatPercent(percent(functioning, total))}).
            </p>
          </div>

          <p className="mt-3 border-t border-sky-200 pt-2 text-[10px] text-muted-foreground">
            Atualizado em {formatDateTime(updatedAt)} • baseado em {total}{" "}
            {pluralize(total, "processo", "processos")}
          </p>
        </section> */}
      </div>

      <ProcessDialog
        open={processDialog !== null}
        onOpenChange={(open) => {
          if (!open) {
            setProcessDialog(null);
            if (actionDialog?.fromProcess) setActionDialog(null);
          }
        }}
        process={processDialog?.process ?? null}
        defaultAreaId={processDialog?.areaId}
        onCreateAction={handleCreateAction}
        onOpenAction={(action) =>
          setActionDialog({ action, fromProcess: true })
        }
      >
        {/* Aninhado: renderizado dentro do formulário de processo. */}
        {actionDialog?.fromProcess ? actionDialogElement : null}
      </ProcessDialog>

      {actionDialog?.fromProcess ? null : actionDialogElement}
    </PanoramaShell>
  );
}
