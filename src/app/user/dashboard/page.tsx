"use client";

import Link from "next/link";
import { useState } from "react";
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
import { usePanorama } from "@/lib/panorama/store";
import {
  formatPercent,
  percent,
  pluralize,
} from "@/lib/panorama/format";
import {
  PROCESS_STATUSES,
  STATUS_META,
  type ProcessStatus,
} from "@/lib/panorama/types";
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
    exportProcessesCsv,
    loadRecommendedActions,
  } = usePanorama();
  const [includeStructuring, setIncludeStructuring] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const total = processes.length;
  const counts = {} as Record<ProcessStatus, number>;
  for (const status of PROCESS_STATUSES) {
    counts[status] = processes.filter(
      (process) => process.status === status,
    ).length;
  }

  const areaRows = areas.map((area) => {
    const areaProcesses = processes.filter(
      (process) => process.areaId === area.id,
    );
    return {
      area,
      total: areaProcesses.length,
      critico: areaProcesses.filter(
        (process) => process.status === "critico",
      ).length,
      alerta: areaProcesses.filter(
        (process) => process.status === "alerta",
      ).length,
      estruturando: areaProcesses.filter(
        (process) => process.status === "estruturando",
      ).length,
      funcionando: areaProcesses.filter(
        (process) => process.status === "funcionando",
      ).length,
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

  function handleLoadRecommended() {
    const loaded = loadRecommendedActions();
    setFeedback(
      loaded > 0
        ? `${loaded} ${pluralize(loaded, "ação recomendada carregada", "ações recomendadas carregadas")}.`
        : "Todas as ações recomendadas já foram carregadas.",
    );
  }

  return (
    <PanoramaShell
      title="Dashboard | Panorama Estrutural"
      subtitle="Visão executiva dos processos, status e evolução do plano de ação"
      onExport={exportProcessesCsv}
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
          label="Funcionando"
          value={counts.funcionando}
          hint={`${formatPercent(percent(counts.funcionando, total))} do total mapeado`}
        />
        <KpiCard
          tone="atencao"
          label="Em atenção"
          value={counts.alerta}
          hint={`+ ${counts.estruturando} em estruturação`}
        />
        <KpiCard
          tone="criticos"
          label="Críticos"
          value={counts.critico}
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
                {PROCESS_STATUSES.map((status) => {
                  const value = percent(counts[status], total);
                  return (
                    <tr
                      key={status}
                      className="border-b border-border last:border-0"
                    >
                      <td className="px-4 py-2.5">
                        <span className="flex items-center gap-2 font-medium">
                          <StatusIcon status={status} size="sm" />
                          {STATUS_META[status].label}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-right font-semibold tabular-nums">
                        {counts[status]}
                      </td>
                      <td className="px-4 py-2.5">
                        <div className="flex items-center gap-2">
                          <DistributionBar
                            value={value}
                            color={STATUS_META[status].hex}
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
                  <th className="px-2 py-2 text-right font-bold">Crítico</th>
                  <th className="px-2 py-2 text-right font-bold">Em alerta</th>
                  <th className="px-2 py-2 text-right font-bold">
                    Estruturando
                  </th>
                  <th className="px-4 py-2 text-right font-bold">Funcionando</th>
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
                    <td className="px-2 py-2.5 text-right">
                      <span
                        className={cn(
                          "inline-flex min-w-6 justify-center rounded px-1.5 py-0.5 text-xs font-semibold tabular-nums",
                          row.critico > 0
                            ? "bg-red-50 text-red-700"
                            : "text-muted-foreground",
                        )}
                      >
                        {row.critico}
                      </span>
                    </td>
                    <td className="px-2 py-2.5 text-right">
                      <span
                        className={cn(
                          "inline-flex min-w-6 justify-center rounded px-1.5 py-0.5 text-xs font-semibold tabular-nums",
                          row.alerta > 0
                            ? "bg-amber-50 text-amber-700"
                            : "text-muted-foreground",
                        )}
                      >
                        {row.alerta}
                      </span>
                    </td>
                    <td className="px-2 py-2.5 text-right">
                      <span
                        className={cn(
                          "inline-flex min-w-6 justify-center rounded px-1.5 py-0.5 text-xs font-semibold tabular-nums",
                          row.estruturando > 0
                            ? "bg-sky-50 text-sky-700"
                            : "text-muted-foreground",
                        )}
                      >
                        {row.estruturando}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <span
                        className={cn(
                          "inline-flex min-w-6 justify-center rounded px-1.5 py-0.5 text-xs font-semibold tabular-nums",
                          row.funcionando > 0
                            ? "bg-emerald-50 text-emerald-700"
                            : "text-muted-foreground",
                        )}
                      >
                        {row.funcionando}
                      </span>
                    </td>
                  </tr>
                ))}
                <tr className="border-t-2 border-border bg-muted/30 font-bold">
                  <td className="px-4 py-2.5">Total Geral</td>
                  <td className="px-2 py-2.5 text-right tabular-nums">
                    {total}
                  </td>
                  <td className="px-2 py-2.5 text-right tabular-nums">
                    {counts.critico}
                  </td>
                  <td className="px-2 py-2.5 text-right tabular-nums">
                    {counts.alerta}
                  </td>
                  <td className="px-2 py-2.5 text-right tabular-nums">
                    {counts.estruturando}
                  </td>
                  <td className="px-4 py-2.5 text-right tabular-nums">
                    {counts.funcionando}
                  </td>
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
            <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-semibold">
              Total: {total}
            </span>
          </header>

          <div className="flex flex-col items-center gap-5 p-4 sm:flex-row sm:items-center">
            <Donut
              segments={PROCESS_STATUSES.map((status) => ({
                label: STATUS_META[status].label,
                value: counts[status],
                color: STATUS_META[status].hex,
              }))}
              size={170}
              thickness={30}
              centerLabel={total}
              centerSub="processos"
            />

            <ul className="w-full flex-1">
              {PROCESS_STATUSES.map((status) => (
                <li
                  key={status}
                  className="flex items-center gap-2 border-b border-border py-2 last:border-0"
                  style={{
                    borderLeft: `4px solid ${STATUS_META[status].hex}`,
                    paddingLeft: 10,
                  }}
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold">
                      Quantidade; {STATUS_META[status].label}
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      {status === "critico"
                        ? "Interrupção ou alto impacto no processo"
                        : status === "alerta"
                          ? "Risco ou desvio que requer atenção"
                          : status === "estruturando"
                            ? "Em estruturação ou implantação"
                            : "Operando conforme o esperado"}
                    </p>
                  </div>
                  <strong className="text-sm tabular-nums">
                    {counts[status]}
                  </strong>
                  <span className="w-14 text-right text-[11px] text-muted-foreground tabular-nums">
                    ({formatPercent(percent(counts[status], total))})
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-4 border-t border-border px-4 py-2.5 text-[11px]">
            {PROCESS_STATUSES.map((status) => (
              <span key={status} className="flex items-center gap-1.5">
                <span
                  className="size-2 rounded-full"
                  style={{ backgroundColor: STATUS_META[status].hex }}
                />
                {STATUS_META[status].label}
              </span>
            ))}
          </div>
        </section>

        <section className="overflow-hidden rounded-xl bg-card shadow-xs ring-1 ring-foreground/10">
          <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3">
            <div>
              <h2 className="text-sm font-bold">Pontos de atenção por área</h2>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Comparativo de processos Críticos e Em alerta por macro-área
              </p>
            </div>
            <label className="flex cursor-pointer items-center gap-2 text-xs font-medium">
              <Switch
                checked={includeStructuring}
                onCheckedChange={setIncludeStructuring}
              />
              Incluir Estruturando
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
                      Críticos:{" "}
                      <strong className="text-red-600">{row.critico}</strong>
                      {" • "}Em alerta:{" "}
                      <strong className="text-amber-600">{row.alerta}</strong>
                      {includeStructuring ? (
                        <>
                          {" • "}Estruturando:{" "}
                          <strong className="text-sky-600">
                            {row.estruturando}
                          </strong>
                        </>
                      ) : null}
                    </p>
                  </div>

                  <div className="mt-1.5 flex flex-col gap-1">
                    <div className="flex items-center gap-2">
                      <span className="w-16 text-[11px] text-muted-foreground">
                        Críticos
                      </span>
                      <div className="h-3 flex-1 overflow-hidden rounded-full bg-muted">
                        <div
                          className="h-full rounded-full bg-red-600"
                          style={{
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
                        Em alerta
                      </span>
                      <div className="h-3 flex-1 overflow-hidden rounded-full bg-muted">
                        <div
                          className="h-full rounded-full bg-amber-500"
                          style={{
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
                          Estruturando
                        </span>
                        <div className="h-3 flex-1 overflow-hidden rounded-full bg-muted">
                          <div
                            className="h-full rounded-full bg-sky-600"
                            style={{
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
              <span className="size-2 rounded-full bg-amber-500" />
              Em alerta
            </span>
            <span className="flex items-center gap-1.5">
              <span className="size-2 rounded-full bg-red-600" />
              Críticos
            </span>
            {includeStructuring ? (
              <span className="flex items-center gap-1.5">
                <span className="size-2 rounded-full bg-sky-600" />
                Estruturando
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
            <button
              type="button"
              onClick={handleLoadRecommended}
              className="text-xs font-semibold text-primary hover:underline"
            >
              Carregar 8 Ações Estratégicas de Exemplo
            </button>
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

          {feedback ? (
            <p className="mt-3 rounded-md bg-sky-50 px-2.5 py-1.5 text-xs font-medium text-sky-800">
              {feedback}{" "}
              <Link
                href="/user/plano-de-acao"
                className="font-bold underline underline-offset-2"
              >
                Abrir Plano de Ação →
              </Link>
            </p>
          ) : null}
        </div>
      </section>
    </PanoramaShell>
  );
}
