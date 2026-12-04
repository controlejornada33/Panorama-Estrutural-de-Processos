"use client";

import { Fragment, useState, type KeyboardEvent } from "react";
import {
  CalendarRange,
  CircleCheck,
  CircleHelp,
  FileSpreadsheet,
  Layers,
  Link2,
  Search,
  SlidersHorizontal,
  UserMinus,
  UserPlus,
  X,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Status, StatusLabel } from "@/components/ui/status";
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useToast } from "@/components/ui/toast";
import { FacetedFilter } from "@/components/panorama/faceted-filter";
import { PanoramaShell } from "@/components/panorama/panorama-shell";
import { SelectFilter } from "@/components/panorama/select-filter";
import { ShiftsDialog } from "@/components/panorama/shifts-dialog";
import { readableTextColor } from "@/lib/panorama/colors";
import { exportHeadcountXlsx } from "@/lib/panorama/export-xlsx";
import { pluralize } from "@/lib/panorama/format";
import {
  HEADCOUNT_SITUATIONS,
  headcountRows,
  headcountTotals,
  MAX_PEOPLE,
  parsePeople,
  type HeadcountRow,
  type HeadcountSituation,
  type WorkShift,
} from "@/lib/panorama/headcount";
import { usePanorama } from "@/lib/panorama/store";
import { useHeadcount } from "@/lib/panorama/use-headcount";
import { cn } from "@/lib/utils";

/** Quantos processos listar em cada aviso. */
const ALERT_LIMIT = 8;

const SITUATION_META: Record<
  HeadcountSituation,
  {
    label: string;
    color: string;
    variant: "error" | "warning" | "success" | "default";
    icon: LucideIcon;
  }
> = {
  contratar: { label: "Contratar", color: "#dc2626", variant: "error", icon: UserPlus },
  excedente: { label: "Excedente", color: "#f59e0b", variant: "warning", icon: UserMinus },
  adequado: { label: "Adequado", color: "#16a34a", variant: "success", icon: CircleCheck },
  "sem-objetivo": {
    label: "Sem objetivo",
    color: "#64748b",
    variant: "default",
    icon: CircleHelp,
  },
};

const SITUATION_OPTIONS = HEADCOUNT_SITUATIONS.map((value) => ({
  value,
  label: SITUATION_META[value].label,
  color: SITUATION_META[value].color,
  icon: SITUATION_META[value].icon,
}));

const missingLabel = (count: number) => `${pluralize(count, "Falta", "Faltam")} ${count}`;
const surplusLabel = (count: number) => `${pluralize(count, "Sobra", "Sobram")} ${count}`;

function SituationBadge({ row }: { row: HeadcountRow }) {
  const { label, variant, icon: Icon } = SITUATION_META[row.situation];
  const text =
    row.situation === "contratar"
      ? missingLabel(-(row.difference ?? 0))
      : row.situation === "excedente"
        ? surplusLabel(row.difference ?? 0)
        : label;
  return (
    <Status variant={variant}>
      <Icon aria-hidden="true" className="size-3.5" />
      <StatusLabel className="tabular-nums">{text}</StatusLabel>
    </Status>
  );
}

function KpiCard({
  label,
  value,
  hint,
  color,
  active = false,
  onClick,
}: {
  label: string;
  value: number;
  hint: string;
  color: string;
  active?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "overflow-hidden rounded-xl bg-card text-left shadow-xs ring-1 ring-foreground/10 transition-shadow hover:shadow-md focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none",
        active && "ring-2 ring-primary",
      )}
    >
      <span
        className="block truncate px-3 py-2 text-xs font-bold tracking-wide uppercase sm:px-4"
        style={{ backgroundColor: color, color: readableTextColor(color) }}
      >
        {label}
      </span>
      <span className="block px-3 py-2.5 sm:px-4 sm:py-3">
        <span className="block text-2xl leading-none font-bold text-foreground tabular-nums sm:text-3xl">
          {value}
        </span>
        <span className="mt-1.5 block text-xs text-muted-foreground">{hint}</span>
      </span>
    </button>
  );
}

/** Processos que pedem decisão, do maior desvio para o menor. */
function SituationAlert({
  tone,
  title,
  hint,
  rows,
  nameOf,
  onSelect,
}: {
  tone: "contratar" | "excedente";
  title: string;
  hint: string;
  rows: HeadcountRow[];
  nameOf: (processId: string) => string;
  onSelect: (processId: string) => void;
}) {
  if (rows.length === 0) return null;
  const hire = tone === "contratar";
  const Icon = SITUATION_META[tone].icon;
  const textColor = hire ? "text-destructive" : "text-amber-700 dark:text-amber-400";
  const sorted = [...rows].sort(
    (a, b) => Math.abs(b.difference ?? 0) - Math.abs(a.difference ?? 0),
  );

  return (
    <section
      aria-label={title}
      className={cn(
        "min-w-0 flex-1 basis-80 rounded-xl border p-3 sm:p-4",
        hire ? "border-destructive/30 bg-destructive/5" : "border-amber-500/40 bg-amber-500/5",
      )}
    >
      <div className="flex items-start gap-2.5">
        <Icon aria-hidden="true" className={cn("mt-0.5 size-5 shrink-0", textColor)} />
        <div className="min-w-0 flex-1">
          <h2 className={cn("text-sm font-bold", textColor)}>{title}</h2>
          <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p>
          <ul className="mt-2.5 flex flex-wrap gap-1.5 max-md:flex-nowrap max-md:overflow-x-auto max-md:pb-1 max-md:*:max-w-none max-md:*:shrink-0">
            {sorted.slice(0, ALERT_LIMIT).map((row) => (
              <li key={row.processId} className="max-w-full">
                <button
                  type="button"
                  title="Ver o processo"
                  onClick={() => onSelect(row.processId)}
                  className={cn(
                    "flex max-w-full items-center gap-1.5 rounded-md border border-border bg-card px-2 py-1 text-xs font-semibold transition-colors",
                    hire
                      ? "hover:border-destructive/40 hover:bg-destructive/5"
                      : "hover:border-amber-500/50 hover:bg-amber-500/5",
                  )}
                >
                  <span className="truncate">{nameOf(row.processId)}</span>
                  <span className={cn("shrink-0 tabular-nums", textColor)}>
                    {/* O que fazer: + contratar, − reduzir. */}
                    {hire ? "+" : "−"}
                    {Math.abs(row.difference ?? 0)}
                  </span>
                </button>
              </li>
            ))}
            {sorted.length > ALERT_LIMIT ? (
              <li className="self-center text-xs text-muted-foreground">
                e mais {sorted.length - ALERT_LIMIT}
              </li>
            ) : null}
          </ul>
        </div>
      </div>
    </section>
  );
}

/** Número editável na tabela: salva ao sair do campo; Enter e ↑/↓ mudam de linha. */
function PeopleInput({
  value,
  label,
  column,
  className,
  onSave,
}: {
  value: number | null;
  label: string;
  /** Identifica a coluna, para navegar entre as linhas. */
  column: string;
  className?: string;
  onSave: (value: number | null) => void;
}) {
  const { toast } = useToast();
  // `null` = não está editando: mostra o valor salvo.
  const [draft, setDraft] = useState<string | null>(null);

  function commit() {
    if (draft === null) return;
    const next = parsePeople(draft);
    setDraft(null);
    if (next === undefined) {
      toast({
        title: "Número inválido",
        description: `Informe um número inteiro de 0 a ${MAX_PEOPLE.toLocaleString("pt-BR")}.`,
        type: "error",
      });
    } else if (next !== value) {
      onSave(next);
    }
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Escape") return setDraft(null);
    const step =
      event.key === "Enter" || event.key === "ArrowDown" ? 1 : event.key === "ArrowUp" ? -1 : 0;
    if (!step) return;
    event.preventDefault();
    const inputs = [
      ...(event.currentTarget
        .closest("table, [data-headcount-cards]")
        ?.querySelectorAll<HTMLInputElement>("input[data-column]") ?? []),
    ].filter((input) => input.dataset.column === column);
    const next = inputs[inputs.indexOf(event.currentTarget) + step];
    if (next) next.focus();
    else event.currentTarget.blur();
  }

  return (
    <Input
      value={draft ?? value?.toString() ?? ""}
      inputMode="numeric"
      autoComplete="off"
      aria-label={label}
      data-column={column}
      placeholder="–"
      onFocus={(event) => event.currentTarget.select()}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={commit}
      onKeyDown={handleKeyDown}
      className={cn("w-16 px-1 text-center tabular-nums", className)}
    />
  );
}

/** Cores de "Atual" e "Objetivo" nos cartões do celular. */
const CURRENT_TEXT = "text-blue-700 dark:text-blue-300";
const TARGET_TEXT = "text-violet-700 dark:text-violet-300";

const STICKY = "sticky left-0 z-10 min-w-40 max-w-40 sm:min-w-64 sm:max-w-80";

export default function PessoasPage() {
  const { toast } = useToast();
  const { areas, processes, hydrated, permissions, canEditProcess } = usePanorama();
  const { data, loaded, failed, retry, saveChange, saveShift, removeShift } = useHeadcount();
  const [search, setSearch] = useState("");
  const [areaFilter, setAreaFilter] = useState<string[]>([]);
  const [processFilter, setProcessFilter] = useState<string[]>([]);
  const [shiftSelection, setShiftSelection] = useState<string[]>([]);
  const [situationFilter, setSituationFilter] = useState<HeadcountSituation | "">("");
  // Só no celular: os filtros começam recolhidos.
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [shiftsOpen, setShiftsOpen] = useState(false);
  const [exporting, setExporting] = useState(false);

  const { shifts } = data;
  const ready = hydrated && loaded;
  // Ignora escalas excluídas enquanto estavam selecionadas.
  const shiftFilter = shiftSelection.filter((id) => shifts.some((shift) => shift.id === id));
  const processById = new Map(processes.map((process) => [process.id, process]));
  const nameOf = (id: string) => processById.get(id)?.name ?? "—";

  const rows = headcountRows(
    processes.map((process) => process.id),
    data,
  );
  const totals = headcountTotals(rows);
  const toHire = rows.filter((row) => row.situation === "contratar");
  const toReduce = rows.filter((row) => row.situation === "excedente");

  const term = search.trim().toLocaleLowerCase("pt-BR");
  const filtered = rows.filter((row) => {
    const process = processById.get(row.processId);
    return (
      process !== undefined &&
      (!term || process.name.toLocaleLowerCase("pt-BR").includes(term)) &&
      (areaFilter.length === 0 || areaFilter.includes(process.areaId)) &&
      (processFilter.length === 0 || processFilter.includes(process.id)) &&
      // Basta o processo ter uma das escalas, mesmo com 0 pessoas.
      (shiftFilter.length === 0 || shiftFilter.some((id) => id in row.byShift)) &&
      (!situationFilter || row.situation === situationFilter)
    );
  });
  const processOptions = processes
    .filter((process) => areaFilter.length === 0 || areaFilter.includes(process.areaId))
    .map((process) => ({
      value: process.id,
      label: process.name,
      color: areas.find((area) => area.id === process.areaId)?.color,
    }));
  const groups = areas
    .map((area) => ({
      area,
      rows: filtered.filter((row) => processById.get(row.processId)?.areaId === area.id),
    }))
    .filter((group) => group.rows.length > 0);
  const filteredTotals = headcountTotals(filtered);
  const hasFilters = Boolean(
    term ||
      areaFilter.length ||
      processFilter.length ||
      shiftFilter.length ||
      situationFilter,
  );

  /** Filtros do painel recolhível do celular (a busca fica sempre à vista). */
  const panelFilterCount = [
    areaFilter.length,
    processFilter.length,
    shiftFilter.length,
    situationFilter,
  ].filter(Boolean).length;

  function clearFilters() {
    setSearch("");
    setAreaFilter([]);
    setProcessFilter([]);
    setShiftSelection([]);
    setSituationFilter("");
  }

  function handleAreaChange(next: string[]) {
    setAreaFilter(next);
    // Tira os processos que não são das áreas escolhidas.
    if (next.length > 0) {
      setProcessFilter((current) =>
        current.filter((id) => next.includes(processById.get(id)?.areaId ?? "")),
      );
    }
  }

  function showOnly(processId: string) {
    clearFilters();
    setProcessFilter([processId]);
  }

  function toggleSituation(situation: HeadcountSituation) {
    setSituationFilter((current) => (current === situation ? "" : situation));
  }

  /** Exporta o que está na tabela, com os filtros aplicados. */
  async function handleExport() {
    setExporting(true);
    try {
      await exportHeadcountXlsx(
        groups,
        shifts,
        nameOf,
        (row) => SITUATION_META[row.situation].label,
      );
    } catch {
      toast({
        title: "Não foi possível exportar",
        description: "Tente novamente em instantes.",
        type: "error",
      });
    } finally {
      setExporting(false);
    }
  }

  const withTarget = rows.length - totals.bySituation["sem-objetivo"];

  return (
    <PanoramaShell title="Pessoas" titleHidden>
      <div className="flex flex-wrap items-center gap-3 rounded-xl bg-card px-4 py-3 ring-1 ring-foreground/10">
        <div className="min-w-0 flex-1">
          <h2 className="text-sm font-bold">Quadro de pessoas por processo</h2>
          <p className="mt-0.5 text-xs text-muted-foreground max-md:hidden">
            Vincule as escalas de cada processo, informe as pessoas e compare com o objetivo do processo. Os
            números são salvos ao sair do campo.
          </p>
        </div>
        {permissions.headcount.manageShifts ? (
          <Button
            onClick={() => setShiftsOpen(true)}
            disabled={!loaded}
            className="gap-1.5 bg-navy text-navy-foreground hover:bg-navy/90"
          >
            <CalendarRange className="size-4" />
            Escalas ({shifts.length})
          </Button>
        ) : null}
      </div>

      {failed ? (
        <div
          role="alert"
          className="flex flex-col items-center gap-3 rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-10 text-center text-sm"
        >
          Não foi possível carregar o quadro de pessoas.
          <Button variant="outline" onClick={retry}>
            Tentar novamente
          </Button>
        </div>
      ) : !ready ? (
        <div
          aria-busy="true"
          aria-label="Carregando quadro de pessoas"
          className="h-80 animate-pulse rounded-xl bg-card ring-1 ring-foreground/10"
        />
      ) : processes.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-border bg-card px-4 py-14 text-center">
          <span className="flex size-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
            <Layers className="size-6" />
          </span>
          <p className="text-sm font-semibold">Nenhum processo disponível.</p>
          <p className="max-w-md text-sm text-muted-foreground">
            Os processos cadastrados no Panorama aparecem aqui para receber o objetivo e
            as pessoas de cada escala.
          </p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-2 sm:gap-3 xl:grid-cols-4">
            <KpiCard
              label="Quadro atual"
              value={totals.current}
              hint={`${shifts.length} ${pluralize(shifts.length, "escala", "escalas")} · ${rows.length} ${pluralize(rows.length, "processo", "processos")}`}
              color="#1d4ed8"
              onClick={clearFilters}
            />
            <KpiCard
              label="Objetivo"
              value={totals.target}
              hint={`${withTarget} de ${rows.length} processos com objetivo`}
              color="#64748b"
              active={situationFilter === "sem-objetivo"}
              onClick={() => toggleSituation("sem-objetivo")}
            />
            <KpiCard
              label="A contratar"
              value={totals.missing}
              hint={`em ${toHire.length} ${pluralize(toHire.length, "processo", "processos")}`}
              color={SITUATION_META.contratar.color}
              active={situationFilter === "contratar"}
              onClick={() => toggleSituation("contratar")}
            />
            <KpiCard
              label="Excedente"
              value={totals.surplus}
              hint={`em ${toReduce.length} ${pluralize(toReduce.length, "processo", "processos")}`}
              color={SITUATION_META.excedente.color}
              active={situationFilter === "excedente"}
              onClick={() => toggleSituation("excedente")}
            />
          </div>

          <div className="flex flex-wrap gap-3 empty:hidden">
            <SituationAlert
              tone="contratar"
              title={`${toHire.length} ${pluralize(toHire.length, "processo precisa", "processos precisam")} de contratação`}
              hint="Pessoas a contratar para chegar ao objetivo. Toque ou clique para ver o processo."
              rows={toHire}
              nameOf={nameOf}
              onSelect={showOnly}
            />
            <SituationAlert
              tone="excedente"
              title={`${toReduce.length} ${pluralize(toReduce.length, "processo", "processos")} com pessoas a mais`}
              hint="Pessoas acima do objetivo. Toque ou clique para ver o processo."
              rows={toReduce}
              nameOf={nameOf}
              onSelect={showOnly}
            />
          </div>

          <div className="overflow-hidden rounded-xl bg-card shadow-xs ring-1 ring-foreground/10">
            <div
              role="toolbar"
              aria-label="Filtros do quadro de pessoas"
              className="flex flex-wrap items-center gap-2 border-b p-3"
            >
              <div className="relative w-full min-w-56 sm:w-auto sm:max-w-sm sm:flex-1">
                <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Buscar processo…"
                  className="pl-9"
                  aria-label="Buscar processos"
                />
              </div>
              <div className="flex w-full gap-2 md:hidden">
                <Button
                  variant="outline"
                  aria-expanded={filtersOpen}
                  aria-controls="headcount-filters"
                  onClick={() => setFiltersOpen((open) => !open)}
                  className="flex-1 gap-1.5"
                >
                  <SlidersHorizontal className="size-4" />
                  Filtros{panelFilterCount > 0 ? ` (${panelFilterCount})` : ""}
                </Button>
                <Button
                  variant="outline"
                  onClick={handleExport}
                  disabled={exporting || filtered.length === 0}
                  className="flex-1 gap-1.5"
                >
                  <FileSpreadsheet className="size-4" />
                  Exportar
                </Button>
              </div>
              {/* `contents`: no desktop os filtros seguem na mesma linha. */}
              <div
                id="headcount-filters"
                className={cn("contents", !filtersOpen && "max-md:hidden")}
              >
                <FacetedFilter
                  label="Áreas"
                  allLabel={`Todas as Áreas (${areas.length})`}
                  searchPlaceholder="Buscar área..."
                  emptyText="Nenhuma área encontrada."
                  options={areas.map((area) => ({
                    value: area.id,
                    label: area.name,
                    color: area.color,
                    count: processes.filter((process) => process.areaId === area.id).length,
                  }))}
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
                <FacetedFilter
                  label="Escalas"
                  allLabel={`Todas as Escalas (${shifts.length})`}
                  searchPlaceholder="Buscar escala..."
                  emptyText="Nenhuma escala encontrada."
                  options={shifts.map((shift) => ({
                    value: shift.id,
                    label: shift.name,
                    count: rows.filter((row) => shift.id in row.byShift).length,
                  }))}
                  value={shiftFilter}
                  onValueChange={setShiftSelection}
                  className="w-full sm:w-52 sm:shrink-0"
                />
                <SelectFilter
                  label="Situação"
                  allLabel="Todas as situações"
                  options={SITUATION_OPTIONS}
                  value={situationFilter}
                  onValueChange={(next) => setSituationFilter(next as HeadcountSituation | "")}
                  className="w-full sm:w-52 sm:shrink-0"
                />
              </div>
              {hasFilters ? (
                <Button variant="ghost" onClick={clearFilters} className="gap-1.5">
                  <X className="size-4" />
                  Limpar filtros
                </Button>
              ) : null}
              <Button
                variant="outline"
                onClick={handleExport}
                disabled={exporting || filtered.length === 0}
                title={
                  hasFilters
                    ? "Exportar os processos filtrados"
                    : "Exportar todos os processos"
                }
                className="gap-1.5 max-md:hidden sm:ml-auto"
              >
                <FileSpreadsheet className="size-4" />
                Exportar Excel
              </Button>
            </div>

            {shifts.length === 0 ? (
              <p className="flex flex-wrap items-center gap-2 border-b bg-muted/40 px-4 py-3 text-sm text-muted-foreground">
                <CalendarRange className="size-4 shrink-0" />
                Nenhuma escala cadastrada: crie as escalas e vincule aos processos.
                {permissions.headcount.manageShifts ? (
                  <button
                    type="button"
                    onClick={() => setShiftsOpen(true)}
                    className="font-semibold text-primary hover:underline"
                  >
                    Criar primeira escala
                  </button>
                ) : null}
              </p>
            ) : null}

            {filtered.length === 0 ? (
              <p className="px-4 py-12 text-center text-sm text-muted-foreground">
                Nenhum processo encontrado com estes filtros.
              </p>
            ) : (
              <>
                <div data-headcount-cards="" className="md:hidden">
                  {groups.map(({ area, rows: areaRows }) => {
                    const areaTotals = headcountTotals(areaRows);
                    return (
                      <section key={area.id} aria-label={area.name}>
                        <header
                          className="flex items-center gap-3 border-b bg-muted px-4 py-2.5 max-[359px]:flex-col max-[359px]:items-start max-[359px]:gap-1"
                          style={{ boxShadow: `inset 4px 0 0 ${area.color}` }}
                        >
                          <h3 className="min-w-0 flex-1 text-sm font-bold break-words uppercase">
                            {area.name}
                          </h3>
                          <div className="shrink-0 text-right text-xs font-semibold">
                            <p className="tabular-nums">
                              <span className={CURRENT_TEXT}>Atual {areaTotals.current}</span>
                              {" · "}
                              <span className={TARGET_TEXT}>Objetivo {areaTotals.target}</span>
                            </p>
                            <TotalsSummary totals={areaTotals} />
                          </div>
                        </header>
                        <ul className="divide-y border-b">
                          {areaRows.map((row) => {
                            const name = nameOf(row.processId);
                            const editable = canEditProcess(row.processId);
                            const linked = shifts.filter((shift) => shift.id in row.byShift);
                            return (
                              <li key={row.processId} className="flex flex-col gap-2.5 px-4 py-3">
                                <div className="flex items-start justify-between gap-2">
                                  <h4 className="min-w-0 text-sm leading-snug font-semibold break-words">
                                    {name}
                                  </h4>
                                  <span className="shrink-0">
                                    <SituationBadge row={row} />
                                  </span>
                                </div>

                                {linked.length > 0 ? (
                                  <ul className="flex flex-col gap-1.5">
                                    {linked.map((shift) => (
                                      <li
                                        key={shift.id}
                                        className="flex items-center justify-between gap-3 rounded-lg bg-muted/60 py-1 pr-1 pl-3 text-sm"
                                      >
                                        <span className="min-w-0 break-words">{shift.name}</span>
                                        {editable && permissions.headcount.update ? (
                                          <PeopleInput
                                            value={row.byShift[shift.id]}
                                            label={`Pessoas em ${name}, escala ${shift.name}`}
                                            column={shift.id}
                                            className="h-10 w-20 shrink-0 bg-card"
                                            onSave={(next) =>
                                              saveChange({
                                                processId: row.processId,
                                                shiftId: shift.id,
                                                people: next ?? 0,
                                              })
                                            }
                                          />
                                        ) : (
                                          <strong className="px-3 py-1.5 tabular-nums">
                                            {row.byShift[shift.id]}
                                          </strong>
                                        )}
                                      </li>
                                    ))}
                                  </ul>
                                ) : editable && permissions.headcount.manageShifts ? null : (
                                  <p className="text-xs text-muted-foreground">
                                    Nenhuma escala vinculada
                                  </p>
                                )}

                                <div className="empty:hidden">
                                  {editable && permissions.headcount.manageShifts ? (
                                    <ShiftLinks
                                      processName={name}
                                      shifts={shifts}
                                      byShift={row.byShift}
                                      onToggle={(shiftId, isLinked) =>
                                        saveChange({
                                          processId: row.processId,
                                          shiftId,
                                          people: isLinked ? 0 : null,
                                        })
                                      }
                                      onManage={() => setShiftsOpen(true)}
                                    />
                                  ) : null}
                                </div>

                                {/* Azul = atual, roxo = objetivo: distinguíveis num relance. */}
                                <div className="grid grid-cols-2 gap-2 text-sm font-semibold max-[359px]:grid-cols-1">
                                  <span
                                    className={cn(
                                      "flex min-h-12 items-center justify-between gap-2 rounded-lg border border-blue-600/30 bg-blue-600/10 px-3",
                                      CURRENT_TEXT,
                                    )}
                                  >
                                    Atual
                                    <strong className="text-lg tabular-nums">{row.current}</strong>
                                  </span>
                                  <span
                                    className={cn(
                                      "flex min-h-12 items-center justify-between gap-2 rounded-lg border border-violet-600/30 bg-violet-600/10 pr-1 pl-3",
                                      TARGET_TEXT,
                                    )}
                                  >
                                    Objetivo
                                    {editable && permissions.headcount.updateTarget ? (
                                      <PeopleInput
                                        value={row.target}
                                        label={`Objetivo de pessoas em ${name}`}
                                        column="target"
                                        className="h-10 bg-card text-lg font-bold"
                                        onSave={(target) =>
                                          saveChange({ processId: row.processId, target })
                                        }
                                      />
                                    ) : (
                                      <strong className="pr-2 text-lg tabular-nums">
                                        {row.target ?? "–"}
                                      </strong>
                                    )}
                                  </span>
                                </div>
                              </li>
                            );
                          })}
                        </ul>
                      </section>
                    );
                  })}
                  <footer className="flex items-center justify-between gap-3 bg-muted px-4 py-3 text-sm font-bold">
                    <span>{hasFilters ? "Total filtrado" : "Total geral"}</span>
                    <div className="text-right text-xs">
                      <p className="tabular-nums">
                        <span className={CURRENT_TEXT}>Atual {filteredTotals.current}</span>
                        {" · "}
                        <span className={TARGET_TEXT}>Objetivo {filteredTotals.target}</span>
                      </p>
                      <TotalsSummary totals={filteredTotals} />
                    </div>
                  </footer>
                </div>
                <div className="max-md:hidden">
                  <Table>
                    <TableHeader>
                      <TableRow className="surface-navy bg-navy text-navy-foreground hover:bg-navy">
                        <TableHead className={cn(STICKY, "bg-navy px-4")}>Processo</TableHead>
                        <TableHead>Pessoas por escala</TableHead>
                        <TableHead className="text-center">Atual</TableHead>
                        <TableHead className="text-center">Objetivo</TableHead>
                        <TableHead className="pr-4">Situação</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {groups.map(({ area, rows: areaRows }) => {
                        const areaTotals = headcountTotals(areaRows);
                        return (
                          <Fragment key={area.id}>
                            <TableRow className="bg-muted font-semibold hover:bg-muted">
                              <TableHead
                                scope="rowgroup"
                                className={cn(STICKY, "truncate bg-muted px-4 font-bold uppercase")}
                                style={{ boxShadow: `inset 4px 0 0 ${area.color}` }}
                              >
                                {area.name}
                              </TableHead>
                              <TableCell className="text-xs whitespace-normal">
                                <ShiftTotals shifts={shifts} byShift={areaTotals.byShift} />
                              </TableCell>
                              <TableCell className="text-center tabular-nums">
                                {areaTotals.current}
                              </TableCell>
                              <TableCell className="text-center tabular-nums">
                                {areaTotals.target}
                              </TableCell>
                              <TableCell className="pr-4 text-xs">
                                <TotalsSummary totals={areaTotals} />
                              </TableCell>
                            </TableRow>
                            {areaRows.map((row) => {
                              const name = nameOf(row.processId);
                              const editable = canEditProcess(row.processId);
                              return (
                                <TableRow key={row.processId}>
                                  <TableHead
                                    scope="row"
                                    title={name}
                                    className={cn(STICKY, "truncate bg-card px-4")}
                                  >
                                    {name}
                                  </TableHead>
                                  <TableCell className="min-w-72 whitespace-normal">
                                    <ul className="flex flex-wrap items-center gap-2">
                                      {shifts
                                        .filter((shift) => shift.id in row.byShift)
                                        .map((shift) => (
                                          <li
                                            key={shift.id}
                                            title={shift.description || undefined}
                                            className="flex items-center gap-2 rounded-lg bg-muted/60 py-1 pr-1 pl-2.5 text-xs font-medium"
                                          >
                                            <span className="max-w-32 truncate">{shift.name}</span>
                                            {editable && permissions.headcount.update ? (
                                              <PeopleInput
                                                value={row.byShift[shift.id]}
                                                label={`Pessoas em ${name}, escala ${shift.name}`}
                                                column={shift.id}
                                                className="w-14 bg-card"
                                                onSave={(next) =>
                                                  saveChange({
                                                    processId: row.processId,
                                                    shiftId: shift.id,
                                                    people: next ?? 0,
                                                  })
                                                }
                                              />
                                            ) : (
                                              <strong className="px-1.5 text-sm tabular-nums">
                                                {row.byShift[shift.id]}
                                              </strong>
                                            )}
                                          </li>
                                        ))}
                                      <li>
                                        {editable && permissions.headcount.manageShifts ? (
                                          <ShiftLinks
                                            processName={name}
                                            shifts={shifts}
                                            byShift={row.byShift}
                                            onToggle={(shiftId, linked) =>
                                              saveChange({
                                                processId: row.processId,
                                                shiftId,
                                                people: linked ? 0 : null,
                                              })
                                            }
                                            onManage={() => setShiftsOpen(true)}
                                          />
                                        ) : Object.keys(row.byShift).length === 0 ? (
                                          <span className="text-xs text-muted-foreground">
                                            Nenhuma escala vinculada
                                          </span>
                                        ) : null}
                                      </li>
                                    </ul>
                                  </TableCell>
                                  <TableCell className="text-center font-bold tabular-nums">
                                    {row.current}
                                  </TableCell>
                                  <TableCell className="text-center tabular-nums">
                                    {editable && permissions.headcount.updateTarget ? (
                                      <PeopleInput
                                        value={row.target}
                                        label={`Objetivo de pessoas em ${name}`}
                                        column="target"
                                        className="mx-auto"
                                        onSave={(target) =>
                                          saveChange({ processId: row.processId, target })
                                        }
                                      />
                                    ) : (
                                      (row.target ?? "–")
                                    )}
                                  </TableCell>
                                  <TableCell className="pr-4">
                                    <SituationBadge row={row} />
                                  </TableCell>
                                </TableRow>
                              );
                            })}
                          </Fragment>
                        );
                      })}
                    </TableBody>
                    <TableFooter className="bg-muted">
                      <TableRow className="font-bold">
                        <TableHead scope="row" className={cn(STICKY, "bg-muted px-4 font-bold")}>
                          {hasFilters ? "Total filtrado" : "Total geral"}
                        </TableHead>
                        <TableCell className="text-xs whitespace-normal">
                          <ShiftTotals shifts={shifts} byShift={filteredTotals.byShift} />
                        </TableCell>
                        <TableCell className="text-center tabular-nums">
                          {filteredTotals.current}
                        </TableCell>
                        <TableCell className="text-center tabular-nums">
                          {filteredTotals.target}
                        </TableCell>
                        <TableCell className="pr-4 text-xs">
                          <TotalsSummary totals={filteredTotals} />
                        </TableCell>
                      </TableRow>
                    </TableFooter>
                  </Table>
                </div>
              </>
            )}
          </div>
        </>
      )}

      <ShiftsDialog
        open={shiftsOpen}
        onOpenChange={setShiftsOpen}
        shifts={shifts}
        peopleByShift={totals.byShift}
        onSave={saveShift}
        onRemove={removeShift}
      />
    </PanoramaShell>
  );
}

/** Escolhe quais escalas o processo usa; só elas aparecem na linha dele. */
function ShiftLinks({
  processName,
  shifts,
  byShift,
  onToggle,
  onManage,
}: {
  processName: string;
  shifts: WorkShift[];
  byShift: Record<string, number>;
  onToggle: (shiftId: string, linked: boolean) => void;
  onManage: () => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        aria-label={`Vincular escalas a ${processName}`}
        className="inline-flex h-8 items-center gap-1.5 rounded-md border border-dashed border-border px-2 text-xs font-semibold text-muted-foreground transition-colors hover:border-primary/40 hover:text-primary focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
      >
        <Link2 className="size-3.5" />
        {Object.keys(byShift).length === 0 ? "Vincular escalas" : "Escalas"}
      </PopoverTrigger>
      <PopoverContent align="start" className="w-72 gap-2 p-3">
        <p className="text-sm font-bold">Escalas de {processName}</p>
        {shifts.length === 0 ? (
          <p className="text-xs text-muted-foreground">Nenhuma escala cadastrada ainda.</p>
        ) : (
          <ul className="flex max-h-64 flex-col overflow-y-auto">
            {shifts.map((shift) => {
              const people = byShift[shift.id] ?? 0;
              return (
                <li key={shift.id}>
                  <label className="flex items-center gap-2 rounded-md px-1.5 py-1.5 text-sm hover:bg-muted/60">
                    <Checkbox
                      checked={shift.id in byShift}
                      // Evita apagar sem querer as pessoas já lançadas.
                      disabled={people > 0}
                      onCheckedChange={(checked) => onToggle(shift.id, checked === true)}
                    />
                    <span className="min-w-0 flex-1 truncate">{shift.name}</span>
                    <span className="max-w-28 truncate text-xs text-muted-foreground">
                      {people > 0
                        ? `${people} ${pluralize(people, "pessoa", "pessoas")}`
                        : shift.description}
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>
        )}
        <p className="text-xs text-muted-foreground">
          Para desvincular uma escala com pessoas, zere o número antes.
        </p>
        <button
          type="button"
          onClick={() => {
            setOpen(false);
            onManage();
          }}
          className="self-start text-xs font-semibold text-primary hover:underline"
        >
          Cadastrar escalas
        </button>
      </PopoverContent>
    </Popover>
  );
}

/** "6x1 11 · 12x36 5": só as escalas vinculadas nas linhas somadas. */
function ShiftTotals({
  shifts,
  byShift,
}: {
  shifts: WorkShift[];
  byShift: Record<string, number>;
}) {
  return (
    <span className="flex flex-wrap gap-x-3 gap-y-1 tabular-nums">
      {shifts
        .filter((shift) => shift.id in byShift)
        .map((shift) => (
          <span key={shift.id}>
            <span className="font-normal text-muted-foreground">{shift.name}</span>{" "}
            {byShift[shift.id]}
          </span>
        ))}
    </span>
  );
}

/** "Faltam 3 · Sobram 1" de uma área ou do total. */
function TotalsSummary({ totals }: { totals: { missing: number; surplus: number } }) {
  if (!totals.missing && !totals.surplus) {
    return <span className="font-normal text-muted-foreground">Sem desvios</span>;
  }
  return (
    <span className="flex gap-2 tabular-nums">
      {totals.missing ? (
        <span className="text-destructive">{missingLabel(totals.missing)}</span>
      ) : null}
      {totals.surplus ? (
        <span className="text-amber-700 dark:text-amber-400">
          {surplusLabel(totals.surplus)}
        </span>
      ) : null}
    </span>
  );
}
