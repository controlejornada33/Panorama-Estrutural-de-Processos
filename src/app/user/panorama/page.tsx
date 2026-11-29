"use client";

import Link from "next/link";
import { useMemo, useState, type CSSProperties } from "react";
import {
  BarChart3,
  Filter,
  ListChecks,
  Pencil,
  Plus,
  TriangleAlert,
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
import {
  StatusBadge,
  StatusIcon,
} from "@/components/panorama/status";
import { usePanorama } from "@/lib/panorama/store";
import {
  formatDateTime,
  formatPercent,
  percent,
  pluralize,
} from "@/lib/panorama/format";
import type { Action, Process } from "@/lib/panorama/types";
import { catalogIds, dimensionInfo, statusInfo } from "@/lib/panorama/lookup";
import { getIcon } from "@/lib/panorama/icons";
import { readableTextColor } from "@/lib/panorama/colors";
import { cn } from "@/lib/utils";

type ProcessDialogState = {
  process: Process | null;
  areaId?: string;
} | null;

type ActionDialogState = {
  action: Action | null;
  processId?: string;
  areaId?: string;
} | null;

export default function PanoramaPage() {
  const {
    areas,
    processes,
    actions,
    statuses,
    dimensionsCatalog,
    updatedAt,
  } = usePanorama();

  const [statusFilter, setStatusFilter] = useState<string>("todos");
  const [dimensionFilter, setDimensionFilter] = useState<string>("todas");
  const [processDialog, setProcessDialog] = useState<ProcessDialogState>(null);
  const [actionDialog, setActionDialog] = useState<ActionDialogState>(null);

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

  const critical = processes.filter(
    (process) => process.status === "critico",
  );
  const warning = processes.filter((process) => process.status === "alerta");
  const structuring = processes.filter(
    (process) => process.status === "estruturando",
  );
  const functioning = countsByStatus.funcionando ?? 0;

  const criticalWithoutAction = critical.filter(
    (process) =>
      !actions.some((action) => action.processId === process.id),
  );

  const outsideNormal = processes.filter(
    (process) => process.status !== "funcionando",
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
      process.status === "critico" &&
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

  function handleCreateAction(processId: string) {
    const process = processes.find((item) => item.id === processId);
    setProcessDialog(null);
    setActionDialog({
      action: null,
      processId,
      areaId: process?.areaId,
    });
  }

  const filtersActive =
    statusFilter !== "todos" || dimensionFilter !== "todas";

  return (
    <PanoramaShell>
      <section className="overflow-hidden rounded-xl bg-card shadow-xs ring-1 ring-foreground/10">
        <div className="bg-navy px-4 py-2 text-center text-xs font-bold tracking-[0.14em] text-navy-foreground uppercase">
          Resumo Geral <span className="mx-1 opacity-40">|</span> Status dos
          Processos
        </div>
        <div className="grid gap-3 p-3 sm:grid-cols-2 lg:grid-cols-4">
          {statusIds.map((statusId) => {
            const info = statusInfo(statusId, statuses);
            const count = countsByStatus[statusId] ?? 0;
            const active = statusFilter === statusId;
            return (
              <button
                key={statusId}
                type="button"
                aria-pressed={active}
                title={`Filtrar processos ${info.label.toLowerCase()}`}
                onClick={() =>
                  setStatusFilter(active ? "todos" : statusId)
                }
                className={cn(
                  "overflow-hidden rounded-lg border bg-card text-left transition-shadow hover:shadow-sm focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none",
                  active
                    ? "border-navy ring-2 ring-navy/30"
                    : "border-border",
                )}
              >
                <div
                  className="py-2 text-center text-sm font-bold text-white"
                  style={{ backgroundColor: info.hex }}
                >
                  {info.label}
                </div>
                <div className="py-3 text-center">
                  <div
                    className="text-3xl leading-none font-bold tabular-nums"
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

      <div className="flex flex-wrap items-center gap-2 rounded-xl bg-card px-3 py-1.5 ring-1 ring-foreground/10">
        <div className="flex flex-wrap items-center gap-1">
          <span className="mr-1 flex items-center gap-1.5 text-[11px] font-semibold text-muted-foreground">
            <Filter className="size-3.5" />
            Filtro Status:
          </span>
          <button
            type="button"
            aria-pressed={statusFilter === "todos"}
            onClick={() => setStatusFilter("todos")}
            className={cn(
              "inline-flex h-7 items-center gap-1.5 rounded-md border px-1.5 text-[11px] font-medium transition-colors",
              statusFilter === "todos"
                ? "border-navy bg-navy text-navy-foreground"
                : "border-transparent text-foreground/80 hover:bg-muted",
            )}
          >
            Todos
            <span
              className={cn(
                "rounded px-1 text-[10px] font-bold",
                statusFilter === "todos"
                  ? "bg-white/15 text-navy-foreground"
                  : "bg-muted text-muted-foreground",
              )}
            >
              {total}
            </span>
          </button>
          {statusIds.map((statusId) => {
            const info = statusInfo(statusId, statuses);
            const active = statusFilter === statusId;
            return (
              <button
                key={statusId}
                type="button"
                aria-pressed={active}
                onClick={() => setStatusFilter(statusId)}
                className={cn(
                  "inline-flex h-7 items-center gap-1.5 rounded-md border px-1.5 text-[11px] font-medium transition-colors",
                  active
                    ? "border-navy bg-navy text-navy-foreground"
                    : "border-transparent text-foreground/80 hover:bg-muted",
                )}
              >
                <span
                  aria-hidden="true"
                  className="size-2 rounded-full"
                  style={{ backgroundColor: info.hex }}
                />
                {info.label}
                <span
                  className={cn(
                    "rounded px-1 text-[10px] font-bold",
                    active
                      ? "bg-white/15 text-navy-foreground"
                      : "bg-muted text-muted-foreground",
                  )}
                >
                  {countsByStatus[statusId] ?? 0}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-1 lg:border-l lg:border-border lg:pl-2">
          <span className="mr-1 text-[11px] font-semibold text-muted-foreground">
            Dimensões:
          </span>
          <button
            type="button"
            aria-pressed={dimensionFilter === "todas"}
            onClick={() => setDimensionFilter("todas")}
            className={cn(
              "inline-flex h-7 items-center rounded-md border px-1.5 text-[11px] font-medium transition-colors",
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
                onClick={() => setDimensionFilter(dimensionId)}
                className={cn(
                  "inline-flex h-7 items-center gap-1 rounded-md border px-1.5 text-[11px] font-medium transition-colors",
                  active
                    ? "border-navy bg-navy text-navy-foreground"
                    : "border-transparent text-foreground/80 hover:bg-muted",
                )}
              >
                <Icon className="size-3" />
                {info.shortLabel} ({info.label})
              </button>
            );
          })}
        </div>

        <div className="ml-auto flex items-center gap-2">
          {filtersActive ? (
            <button
              type="button"
              onClick={() => {
                setStatusFilter("todos");
                setDimensionFilter("todas");
              }}
              className="text-xs font-medium text-muted-foreground hover:text-foreground hover:underline"
            >
              Limpar filtros
            </button>
          ) : null}
          <Button
            onClick={() => openNewProcess()}
            className="gap-1.5 bg-navy text-navy-foreground hover:bg-navy/90"
          >
            <Plus className="size-4" />
            Novo Processo
          </Button>
        </div>
      </div>

      {areas.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-border bg-card px-4 py-12 text-center">
          <p className="text-sm font-semibold">
            Nenhuma macro-área cadastrada.
          </p>
          <p className="max-w-md text-sm text-muted-foreground">
            Cadastre as áreas do panorama para organizar os processos em
            colunas.
          </p>
          <Button
            render={<Link href="/user/areas" />}
            nativeButton={false}
            className="mt-2 bg-navy text-navy-foreground hover:bg-navy/90"
          >
            Cadastrar áreas
          </Button>
        </div>
      ) : (
        <div className="grid items-start gap-3 lg:grid-cols-2 xl:grid-cols-3">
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
                  className="flex items-center gap-2 px-3 py-2"
                  style={{ backgroundColor: area.color, color: textColor }}
                >
                  <h2 className="truncate text-sm font-extrabold tracking-wide uppercase">
                    {area.name}
                  </h2>
                  <span
                    className="ml-auto shrink-0 rounded-full border px-2 py-0.5 text-[11px] font-semibold"
                    style={{ borderColor: `${textColor}66` }}
                  >
                    {areaProcesses.length}{" "}
                    {areaProcesses.length === 1 ? "processo" : "processos"}
                  </span>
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
                </header>

                <div className="flex items-center justify-between gap-2 border-b border-border px-3 py-1.5 text-[10px] font-bold tracking-wide text-muted-foreground uppercase">
                  <span>Ícone & Processo</span>
                  {areaActions.length > 0 ? (
                    <Link
                      href={`/user/plano-de-acao?area=${encodeURIComponent(area.id)}`}
                      title={`Ver as ${areaActions.length} ${areaActions.length === 1 ? "ação" : "ações"} no Plano de Ação de ${area.name}`}
                      className="inline-flex items-center gap-1 rounded-md border border-primary/30 bg-accent px-1.5 py-0.5 text-primary transition-colors hover:bg-primary/10 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
                    >
                      <ListChecks className="size-3" />
                      {areaActions.length}{" "}
                      {areaActions.length === 1 ? "ação" : "ações"}
                    </Link>
                  ) : (
                    <span
                      title={`Ações no Plano de Ação para processos de ${area.name}`}
                      className="inline-flex items-center gap-1 rounded-md border border-border px-1.5 py-0.5 text-muted-foreground/70 normal-case"
                    >
                      <ListChecks className="size-3" />
                      0 ações
                    </span>
                  )}
                  <span>Status · Dimensões</span>
                </div>

                <div className="flex flex-col gap-2 p-2">
                  {areaProcesses.length === 0 ? (
                    <p className="rounded-lg border border-dashed border-border px-3 py-5 text-center text-[11px] text-muted-foreground">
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
                          className="group flex items-center gap-1 rounded-lg border border-border border-l-4 border-l-(--process-accent) bg-card py-1.5 pr-1.5 pl-2 shadow-xs transition-shadow hover:border-l-gray-400 hover:shadow-sm"
                          style={{
                            "--process-accent": area.color,
                          } as CSSProperties}
                        >
                          <button
                            type="button"
                            onClick={() => openEditProcess(process)}
                            title={`Editar ${process.name}`}
                            className="flex min-w-0 flex-1 items-center gap-2 text-left"
                          >
                            <span className="flex size-9 shrink-0 items-center justify-center rounded-md border border-border bg-muted/40 text-foreground">
                              <Icon className="size-4" />
                            </span>
                            <span className="min-w-0">
                              <span className="block truncate text-[12px] font-bold text-black transition-colors group-hover:text-primary">
                                {process.name}
                              </span>
                              <span className="mt-1 flex flex-wrap items-center gap-1">
                                <StatusBadge status={process.status} />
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
                                            className="flex size-6 items-center justify-center rounded border border-border bg-muted/70 text-slate-600"
                                          />
                                        }
                                      >
                                        <DimensionIcon className="size-3.5" />
                                      </HoverCardTrigger>
                                      <HoverCardContent className="w-56">
                                        <p className="text-xs font-bold text-foreground">
                                          {info.label} (
                                          {info.shortLabel})
                                        </p>
                                        <p className="mt-1 text-xs leading-snug text-muted-foreground">
                                          {info.description}
                                        </p>
                                      </HoverCardContent>
                                    </HoverCard>
                                  );
                                })}
                              </span>
                            </span>
                          </button>

                          <QuickStatusPopover process={process} />

                          <button
                            type="button"
                            onClick={() => openEditProcess(process)}
                            aria-label={`Editar ${process.name}`}
                            title="Editar processo"
                            className="flex size-6 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                          >
                            <Pencil className="size-3.5" />
                          </button>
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

      <div className="grid items-start gap-4 xl:grid-cols-[1.15fr_1.25fr]">
        <section className="overflow-hidden rounded-xl bg-card shadow-xs ring-1 ring-foreground/10">
          <header className="flex flex-wrap items-center justify-between gap-2 bg-navy px-4 py-2 text-navy-foreground">
            <h2 className="text-xs font-bold tracking-wide uppercase">
              Legenda – Status do Processo
            </h2>
            <span className="text-[10px] opacity-80">
              {dimensionsCatalog
                .map((item) => `${item.shortLabel} = ${item.label}`)
                .join(" • ")}
            </span>
          </header>

          <div className="grid gap-5 p-4 sm:grid-cols-2 xl:grid-cols-1 2xl:grid-cols-2">
            <div>
              <p className="text-[11px] font-bold tracking-wide text-muted-foreground uppercase">
                Status operacional
              </p>
              <ul className="mt-3 flex flex-col gap-3">
                {statuses.map((status) => (
                  <li key={status.id} className="flex gap-2">
                    <StatusIcon status={status.id} size="lg" className="mt-0.5" />
                    <div>
                      <p className="text-sm leading-tight font-bold">
                        {status.label}
                      </p>
                      <p className="mt-0.5 text-xs leading-snug text-muted-foreground">
                        {status.description}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <p className="text-[11px] font-bold tracking-wide text-muted-foreground uppercase">
                Ícones de suporte (dimensões)
              </p>
              <ul className="mt-3 flex flex-col gap-3">
                {dimensionsCatalog.map((dimension) => {
                  const Icon = getIcon(dimension.icon);
                  return (
                    <li key={dimension.id} className="flex gap-2">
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

        <section className="overflow-hidden rounded-xl bg-card shadow-xs ring-1 ring-foreground/10">
          <header className="bg-navy px-4 py-2 text-xs font-bold tracking-wide text-navy-foreground uppercase">
            Resumo Geral
          </header>
          <div className="flex flex-col items-center gap-4 p-4">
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
            <ul className="w-full">
              {statusIds.map((statusId) => {
                const info = statusInfo(statusId, statuses);
                const count = countsByStatus[statusId] ?? 0;
                return (
                  <li
                    key={statusId}
                    className="flex items-center gap-2 border-b border-border py-1.5 text-xs last:border-0"
                  >
                    <StatusIcon status={statusId} size="sm" />
                    <span className="flex-1">{info.label}</span>
                    <strong className="tabular-nums">{count}</strong>
                    <span className="w-14 text-right text-muted-foreground tabular-nums">
                      ({formatPercent(percent(count, total))})
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        </section>

        {/* Principais Insights — oculto por enquanto (solicitação do usuário).
            Para reativar, descomente este bloco e volte o grid acima para
            `xl:grid-cols-[1.15fr_0.9fr_1.25fr]`. */}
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
          if (!open) setProcessDialog(null);
        }}
        process={processDialog?.process ?? null}
        defaultAreaId={processDialog?.areaId}
        onCreateAction={handleCreateAction}
      />

      <ActionDialog
        open={actionDialog !== null}
        onOpenChange={(open) => {
          if (!open) setActionDialog(null);
        }}
        action={actionDialog?.action ?? null}
        defaultProcessId={actionDialog?.processId}
        defaultAreaId={actionDialog?.areaId}
      />
    </PanoramaShell>
  );
}
