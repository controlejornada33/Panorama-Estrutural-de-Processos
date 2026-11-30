"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  CircleCheck,
  ClipboardList,
  Clock,
  TriangleAlert,
} from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { PanoramaShell } from "@/components/panorama/panorama-shell";
import { Donut } from "@/components/panorama/donut";
import { StatusIcon } from "@/components/panorama/status";
import { catalogIds, statusInfo } from "@/lib/panorama/lookup";
import { usePanorama } from "@/lib/panorama/store";
import {
  formatPercent,
  percent,
} from "@/lib/panorama/format";
import { cn } from "@/lib/utils";

const KPI_BAND: Record<"mapeados" | "funcionando" | "atencao" | "criticos", string> =
  {
    mapeados: "#1d4ed8",
    funcionando: "#15803d",
    atencao: "#c2410c",
    criticos: "#b91c1c",
  };

function KpiCard({
  tone,
  label,
  value,
  hint,
}: {
  tone: keyof typeof KPI_BAND;
  label: string;
  value: number;
  hint: string;
}) {
  return (
    <div className="overflow-hidden rounded-xl bg-card shadow-xs ring-1 ring-foreground/10">
      <div
        className="px-4 py-2 text-xs font-bold tracking-wide text-white uppercase"
        style={{ backgroundColor: KPI_BAND[tone] }}
      >
        {label}
      </div>
      <div className="px-4 py-3">
        <p className="text-3xl leading-none font-bold tabular-nums">{value}</p>
        <p className="mt-1.5 text-xs text-muted-foreground">{hint}</p>
      </div>
    </div>
  );
}

function DistributionBar({
  value,
  color,
}: {
  value: number;
  color: string;
}) {
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
      <div
        className="h-full rounded-full"
        style={{ width: `${Math.min(value, 100)}%`, backgroundColor: color }}
      />
    </div>
  );
}

export default function DashboardPage() {
  const {
    areas,
    processes,
    actions,
    statuses,
  } = usePanorama();
  const [includeStructuring, setIncludeStructuring] = useState(false);
  // Status em destaque, compartilhado entre o gráfico e a lista ao lado.
  const [activeStatus, setActiveStatus] = useState<string | null>(null);

  const total = processes.length;
  const statusIds = useMemo(
    () =>
      catalogIds(
        statuses.map((status) => status.id),
        processes.map((process) => process.status),
      ),
    [processes, statuses],
  );

  const counts: Record<string, number> = {};
  for (const statusId of statusIds) counts[statusId] = 0;
  for (const process of processes) {
    counts[process.status] = (counts[process.status] ?? 0) + 1;
  }

  const critico = statusInfo("critico", statuses);
  const alerta = statusInfo("alerta", statuses);
  const estruturando = statusInfo("estruturando", statuses);
  const funcionando = statusInfo("funcionando", statuses);

  const areaRows = areas.map((area) => {
    const areaProcesses = processes.filter(
      (process) => process.areaId === area.id,
    );
    const byStatus: Record<string, number> = {};
    for (const process of areaProcesses) {
      byStatus[process.status] = (byStatus[process.status] ?? 0) + 1;
    }
    return {
      area,
      total: areaProcesses.length,
      byStatus,
      critico: byStatus[critico.id] ?? 0,
      alerta: byStatus[alerta.id] ?? 0,
      estruturando: byStatus[estruturando.id] ?? 0,
      funcionando: byStatus[funcionando.id] ?? 0,
    };
  });

  const attentionRows = areaRows.filter(
    (row) => row.critico > 0 || row.alerta > 0 || row.estruturando > 0,
  );
  const maxAttention = Math.max(
    1,
    ...attentionRows.map((row) =>
      Math.max(
        row.critico,
        row.alerta,
        includeStructuring ? row.estruturando : 0,
      ),
    ),
  );

  const concluded = actions.filter(
    (action) => action.status === "concluida",
  ).length;
  const inProgress = actions.filter(
    (action) => action.status === "em-andamento",
  ).length;
  const late = actions.filter((action) => action.status === "atrasada").length;
  const averageProgress = actions.length
    ? Math.round(
        actions.reduce((sum, action) => sum + action.progress, 0) /
          actions.length,
      )
    : 0;

  return (
    <PanoramaShell
      title="Dashboard | Panorama Estrutural"
      subtitle="Visão executiva dos processos, status e evolução do plano de ação"
    >
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          tone="mapeados"
          label="Processos mapeados"
          value={total}
          hint={`${areas.length} macro-áreas operacionais`}
        />
        <KpiCard
          tone="funcionando"
          label={funcionando.label}
          value={counts[funcionando.id] ?? 0}
          hint={`${formatPercent(percent(counts[funcionando.id] ?? 0, total))} do total mapeado`}
        />
        <KpiCard
          tone="atencao"
          label={alerta.label}
          value={counts[alerta.id] ?? 0}
          hint={`+ ${counts[estruturando.id] ?? 0} em estruturação`}
        />
        <KpiCard
          tone="criticos"
          label={critico.label}
          value={counts[critico.id] ?? 0}
          hint="Prioridade imediata no Plano de Ação"
        />
      </div>

      <div className="grid items-start gap-4 xl:grid-cols-2">
        <section className="overflow-hidden rounded-xl bg-card shadow-xs ring-1 ring-foreground/10">
          <header className="flex items-center justify-between gap-2 border-b border-border px-4 py-3">
            <h2 className="text-xs font-bold tracking-wide uppercase">
              Distribuição por status
            </h2>
            <span className="text-[11px] text-muted-foreground">
              Participação percentual
            </span>
          </header>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-[10px] font-bold tracking-wide text-muted-foreground uppercase">
                  <th className="px-4 py-2 text-left font-bold">Status</th>
                  <th className="px-4 py-2 text-right font-bold">Quantidade</th>
                  <th className="w-1/2 px-4 py-2 text-left font-bold">
                    Participação
                  </th>
                </tr>
              </thead>
              <tbody>
                {statusIds.map((statusId) => {
                  const info = statusInfo(statusId, statuses);
                  const count = counts[statusId] ?? 0;
                  const value = percent(count, total);
                  return (
                    <tr
                      key={statusId}
                      className="border-b border-border last:border-0"
                    >
                      <td className="px-4 py-2.5">
                        <span className="flex items-center gap-2 font-medium">
                          <StatusIcon status={statusId} size="sm" />
                          {info.label}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-right font-semibold tabular-nums">
                        {count}
                      </td>
                      <td className="px-4 py-2.5">
                        <div className="flex items-center gap-2">
                          <DistributionBar
                            value={value}
                            color={info.hex}
                          />
                          <span className="w-10 text-right text-xs font-semibold tabular-nums">
                            {Math.round(value)}%
                          </span>
                          <span className="w-16 text-right text-[11px] text-muted-foreground tabular-nums">
                            ({formatPercent(value)})
                          </span>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                <tr className="border-t-2 border-border bg-muted/30 font-bold">
                  <td className="px-4 py-2.5">Total</td>
                  <td className="px-4 py-2.5 text-right tabular-nums">
                    {total}
                  </td>
                  <td className="px-4 py-2.5 text-xs">100%</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <section className="overflow-hidden rounded-xl bg-card shadow-xs ring-1 ring-foreground/10">
          <header className="flex items-center justify-between gap-2 border-b border-border px-4 py-3">
            <h2 className="text-xs font-bold tracking-wide uppercase">
              Processos por área
            </h2>
            <span className="text-[11px] text-muted-foreground">
              Matriz de criticidade por setor
            </span>
          </header>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-[10px] font-bold tracking-wide text-muted-foreground uppercase">
                  <th className="px-4 py-2 text-left font-bold">Área</th>
                  <th className="px-2 py-2 text-right font-bold">Total</th>
                  {statusIds.map((statusId) => (
                    <th
                      key={statusId}
                      title={statusInfo(statusId, statuses).description}
                      className="px-2 py-2 text-right font-bold"
                    >
                      {statusInfo(statusId, statuses).shortLabel}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {areaRows.map((row) => (
                  <tr
                    key={row.area.id}
                    className="border-b border-border last:border-0"
                  >
                    <td className="px-4 py-2.5">
                      <span className="flex items-center gap-2 font-medium">
                        <span
                          aria-hidden="true"
                          className="size-2.5 rounded-sm"
                          style={{ backgroundColor: row.area.color }}
                        />
                        {row.area.name}
                      </span>
                    </td>
                    <td className="px-2 py-2.5 text-right tabular-nums">
                      {row.total}
                    </td>
                    {statusIds.map((statusId) => {
                      const info = statusInfo(statusId, statuses);
                      const count = row.byStatus[statusId] ?? 0;
                      return (
                        <td key={statusId} className="px-2 py-2.5 text-right">
                          <span
                            className={cn(
                              "inline-flex min-w-6 justify-center rounded px-1.5 py-0.5 text-xs font-semibold tabular-nums",
                              count === 0 && "text-muted-foreground",
                            )}
                            style={
                              count > 0
                                ? {
                                    backgroundColor: `${info.hex}1a`,
                                    color: info.hex,
                                  }
                                : undefined
                            }
                          >
                            {count}
                          </span>
                        </td>
                      );
                    })}
                  </tr>
                ))}
                <tr className="border-t-2 border-border bg-muted/30 font-bold">
                  <td className="px-4 py-2.5">Total Geral</td>
                  <td className="px-2 py-2.5 text-right tabular-nums">
                    {total}
                  </td>
                  {statusIds.map((statusId) => (
                    <td
                      key={statusId}
                      className="px-2 py-2.5 text-right tabular-nums"
                    >
                      {counts[statusId] ?? 0}
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      </div>

      <div className="grid items-start gap-4 xl:grid-cols-2">
        <section className="overflow-hidden rounded-xl bg-card shadow-xs ring-1 ring-foreground/10">
          <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3">
            <div>
              <h2 className="text-sm font-bold">Status dos processos</h2>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Proporção consolidada por estágio de maturidade operacional
              </p>
            </div>
            <span className="rounded-full bg-muted px-2.5 py-1 text-xs font-semibold tabular-nums">
              Total: {total}
            </span>
          </header>

          <div className="grid items-center gap-5 p-4 md:grid-cols-[auto_1fr]">
            <div className="flex justify-center">
              <Donut
                segments={statusIds.map((statusId) => {
                  const info = statusInfo(statusId, statuses);
                  return {
                    label: info.label,
                    value: counts[statusId] ?? 0,
                    color: info.hex,
                  };
                })}
                size={190}
                thickness={34}
                centerLabel={total}
                centerSub="processos"
                activeLabel={activeStatus}
                onActiveChange={setActiveStatus}
              />
            </div>

            <ul
              className="flex min-w-0 flex-col gap-2"
              onPointerLeave={() => setActiveStatus(null)}
            >
              {statusIds.map((statusId) => {
                const info = statusInfo(statusId, statuses);
                const count = counts[statusId] ?? 0;
                const isActive = activeStatus === info.label;
                return (
                  <li key={statusId}>
                    <div
                      // Passar o mouse/focar destaca a mesma fatia no gráfico.
                      tabIndex={count > 0 ? 0 : -1}
                      onPointerEnter={() =>
                        setActiveStatus(count > 0 ? info.label : null)
                      }
                      onFocus={() => setActiveStatus(info.label)}
                      onBlur={() => setActiveStatus(null)}
                      className={cn(
                        "flex items-center gap-3 rounded-xl border bg-card px-3 py-2.5 transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                        isActive
                          ? "border-foreground/20 bg-muted/60 shadow-xs"
                          : "border-border",
                        count === 0 && "opacity-60",
                      )}
                    >
                      <span
                        aria-hidden="true"
                        className="size-3.5 shrink-0 rounded-[4px]"
                        style={{ backgroundColor: info.hex }}
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm leading-tight font-bold">
                          {info.label}
                        </p>
                        <p className="mt-0.5 text-xs leading-snug text-muted-foreground">
                          {info.description}
                        </p>
                      </div>
                      <p className="shrink-0 text-right tabular-nums">
                        <strong className="text-base">{count}</strong>{" "}
                        <span className="text-xs font-semibold text-muted-foreground">
                          ({formatPercent(percent(count, total))})
                        </span>
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 border-t border-border px-4 py-2.5 text-xs">
            {statusIds.map((statusId) => {
              const info = statusInfo(statusId, statuses);
              return (
                <span key={statusId} className="flex items-center gap-1.5">
                  <span
                    aria-hidden="true"
                    className="size-2.5 rounded-[3px]"
                    style={{ backgroundColor: info.hex }}
                  />
                  {info.label}
                </span>
              );
            })}
          </div>
        </section>

        <section className="overflow-hidden rounded-xl bg-card shadow-xs ring-1 ring-foreground/10">
          <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3">
            <div>
              <h2 className="text-sm font-bold">Pontos de atenção por área</h2>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Comparativo de processos {critico.label} e {alerta.label} por
                macro-área
              </p>
            </div>
            <label className="flex cursor-pointer items-center gap-2 text-xs font-medium">
              <Switch
                checked={includeStructuring}
                onCheckedChange={setIncludeStructuring}
              />
              Incluir {estruturando.label}
            </label>
          </header>

          <div className="flex flex-col gap-4 p-4">
            {attentionRows.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                Nenhum ponto de atenção registrado.
              </p>
            ) : (
              attentionRows.map((row) => (
                <div key={row.area.id}>
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <p className="text-sm font-bold">{row.area.name}</p>
                    <p className="text-[11px] text-muted-foreground">
                      {critico.label}:{" "}
                      <strong style={{ color: critico.hex }}>
                        {row.critico}
                      </strong>
                      {" • "}
                      {alerta.label}:{" "}
                      <strong style={{ color: alerta.hex }}>{row.alerta}</strong>
                      {includeStructuring ? (
                        <>
                          {" • "}
                          {estruturando.label}:{" "}
                          <strong style={{ color: estruturando.hex }}>
                            {row.estruturando}
                          </strong>
                        </>
                      ) : null}
                    </p>
                  </div>

                  <div className="mt-1.5 flex flex-col gap-1">
                    <div className="flex items-center gap-2">
                      <span className="w-16 text-[11px] text-muted-foreground">
                        {critico.label}
                      </span>
                      <div className="h-3 flex-1 overflow-hidden rounded-full bg-muted">
                        <div
                          className="h-full rounded-full"
                          style={{
                            backgroundColor: critico.hex,
                            width: `${(row.critico / maxAttention) * 100}%`,
                          }}
                        />
                      </div>
                      <span className="w-4 text-right text-xs font-semibold tabular-nums">
                        {row.critico}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="w-16 text-[11px] text-muted-foreground">
                        {alerta.label}
                      </span>
                      <div className="h-3 flex-1 overflow-hidden rounded-full bg-muted">
                        <div
                          className="h-full rounded-full"
                          style={{
                            backgroundColor: alerta.hex,
                            width: `${(row.alerta / maxAttention) * 100}%`,
                          }}
                        />
                      </div>
                      <span className="w-4 text-right text-xs font-semibold tabular-nums">
                        {row.alerta}
                      </span>
                    </div>
                    {includeStructuring ? (
                      <div className="flex items-center gap-2">
                        <span className="w-16 text-[11px] text-muted-foreground">
                          {estruturando.label}
                        </span>
                        <div className="h-3 flex-1 overflow-hidden rounded-full bg-muted">
                          <div
                            className="h-full rounded-full"
                            style={{
                              backgroundColor: estruturando.hex,
                              width: `${(row.estruturando / maxAttention) * 100}%`,
                            }}
                          />
                        </div>
                        <span className="w-4 text-right text-xs font-semibold tabular-nums">
                          {row.estruturando}
                        </span>
                      </div>
                    ) : null}
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="flex flex-wrap items-center justify-end gap-4 border-t border-border px-4 py-2.5 text-[11px]">
            <span className="flex items-center gap-1.5">
              <span
                className="size-2 rounded-full"
                style={{ backgroundColor: alerta.hex }}
              />
              {alerta.label}
            </span>
            <span className="flex items-center gap-1.5">
              <span
                className="size-2 rounded-full"
                style={{ backgroundColor: critico.hex }}
              />
              {critico.label}
            </span>
            {includeStructuring ? (
              <span className="flex items-center gap-1.5">
                <span
                  className="size-2 rounded-full"
                  style={{ backgroundColor: estruturando.hex }}
                />
                {estruturando.label}
              </span>
            ) : null}
          </div>
        </section>
      </div>

      <section className="overflow-hidden rounded-xl bg-card shadow-xs ring-1 ring-foreground/10">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3">
          <h2 className="flex items-center gap-2 text-sm font-bold">
            <ClipboardList className="size-4" />
            Acompanhamento do Plano de Ação
          </h2>
          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="/user/plano-de-acao"
              className="rounded-md border border-border bg-card px-2.5 py-1 text-xs font-semibold text-foreground no-underline transition-colors hover:bg-muted"
            >
              Gerenciar Plano de Ação →
            </Link>
          </div>
        </div>

        <div className="p-4">
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { label: "Ações cadastradas", value: actions.length },
              { label: "Concluídas", value: concluded },
              { label: "Em andamento", value: inProgress },
              { label: "Atrasadas", value: late },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-lg border border-border bg-muted/30 px-3 py-2.5"
              >
                <p className="text-[10px] font-bold tracking-wide text-muted-foreground uppercase">
                  {item.label}
                </p>
                <p className="mt-1 text-2xl leading-none font-bold tabular-nums">
                  {item.value}
                </p>
              </div>
            ))}
          </div>

          <div className="mt-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold">
              <span>Avanço Médio Global do Plano de Ação</span>
              <span>{averageProgress}% concluído</span>
            </div>
            <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-navy transition-[width]"
                style={{ width: `${averageProgress}%` }}
              />
            </div>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-4 text-[11px] text-muted-foreground">
            <span className="flex items-center gap-1">
              <CircleCheck className="size-3.5 text-emerald-600" />
              {concluded} concluídas
            </span>
            <span className="flex items-center gap-1">
              <Clock className="size-3.5 text-sky-600" />
              {inProgress} em execução
            </span>
            <span className="flex items-center gap-1">
              <TriangleAlert className="size-3.5 text-red-600" />
              {late} atrasadas
            </span>
          </div>
        </div>
      </section>
    </PanoramaShell>
  );
}
