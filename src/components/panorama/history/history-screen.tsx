"use client";

import { useDeferredValue, useEffect, useRef, useState } from "react";
import { ChevronDown, RotateCcw, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/components/ui/toast";
import { HistoryDiff } from "@/components/panorama/history/history-diff";
import { formatDateTime } from "@/lib/panorama/format";
import {
  changedFields,
  ENTITY_LABELS,
  entryTitle,
  FIELD_LABELS,
  KIND_LABELS,
  type HistoryEntity,
  type HistoryEntry,
  type HistoryKind,
} from "@/lib/panorama/history";
import { usePanorama } from "@/lib/panorama/store";
import { useAdminHistory, useRefreshHistory } from "@/lib/panorama/use-history";
import type { Action } from "@/lib/panorama/types";
import { cn } from "@/lib/utils";

const ENTITY_ITEMS = [
  { value: "all", label: "Tudo" },
  { value: "action", label: "Ações" },
  { value: "process", label: "Processos" },
  { value: "area", label: "Áreas" },
];

const KIND_ITEMS = [
  { value: "all", label: "Qualquer alteração" },
  { value: "create", label: "Criações" },
  { value: "update", label: "Alterações" },
  { value: "delete", label: "Exclusões" },
];

const KIND_TONE: Record<HistoryKind, string> = {
  create: "text-emerald-700 dark:text-emerald-400",
  update: "text-foreground",
  delete: "text-destructive",
};

function summary(entry: HistoryEntry) {
  if (entry.kind !== "update") return KIND_LABELS[entry.kind];
  const labels = FIELD_LABELS[entry.entity];
  const fields = changedFields(entry.entity, entry.before, entry.after).map(
    (key) => labels[key] ?? key,
  );
  return fields.length ? `Alterou ${fields.join(", ")}` : "Alterou";
}

/** Tela do admin: todo o histórico, com filtros e rolagem infinita. */
export function HistoryScreen() {
  const [entity, setEntity] = useState("all");
  const [kind, setKind] = useState("all");
  const [search, setSearch] = useState("");
  const q = useDeferredValue(search);
  const history = useAdminHistory({
    entity: entity === "all" ? undefined : (entity as HistoryEntity),
    kind: kind === "all" ? undefined : (kind as HistoryKind),
    q,
  });
  const entries = history.data?.pages.flatMap((page) => page.entries) ?? [];
  const [expanded, setExpanded] = useState<string | null>(null);
  const { actions, restoreAction } = usePanorama();
  const refresh = useRefreshHistory();
  const { toast } = useToast();

  // Próxima página quando o fim da lista aparece.
  const sentinel = useRef<HTMLDivElement>(null);
  const { hasNextPage, isFetchingNextPage, fetchNextPage } = history;
  useEffect(() => {
    const node = sentinel.current;
    if (!node || !hasNextPage) return;
    const observer = new IntersectionObserver(
      ([item]) => {
        if (item?.isIntersecting && !isFetchingNextPage) void fetchNextPage();
      },
      { rootMargin: "0px 0px 600px 0px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  /** A versão que a restauração recoloca: o "antes" (desfaz) ou o próprio item excluído. */
  function restoreTarget(entry: HistoryEntry): Action | null {
    if (entry.entity !== "action") return null;
    if (entry.kind === "delete" || entry.kind === "update") return entry.before as Action | null;
    return null;
  }

  function restore(entry: HistoryEntry) {
    const snapshot = restoreTarget(entry);
    if (!snapshot) return;
    const existed = actions.some((action) => action.id === snapshot.id);
    restoreAction(snapshot, (ok) => {
      if (ok) {
        toast({
          title: existed ? `Ação ${snapshot.id} restaurada` : `Ação ${snapshot.id} recuperada`,
          description: existed
            ? `Voltou ao que era antes de ${formatDateTime(entry.at)}.`
            : "Voltou ao plano com as etapas que tinha ao ser excluída.",
          type: "success",
        });
        void refresh();
      }
    });
  }

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-end gap-3">
        <label className="grid min-w-0 flex-[1_1_16rem] gap-1.5 text-xs font-medium text-muted-foreground">
          Buscar
          <span className="relative">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="ID (ex.: A-039) ou nome de quem alterou"
              className="pl-8"
            />
          </span>
        </label>
        <div className="grid gap-1.5 text-xs font-medium text-muted-foreground">
          <span id="history-entity-label">Item</span>
          <Select items={ENTITY_ITEMS} value={entity} onValueChange={(value) => setEntity(value ?? "all")}>
            <SelectTrigger aria-labelledby="history-entity-label" className="w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {ENTITY_ITEMS.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="grid gap-1.5 text-xs font-medium text-muted-foreground">
          <span id="history-kind-label">Tipo</span>
          <Select items={KIND_ITEMS} value={kind} onValueChange={(value) => setKind(value ?? "all")}>
            <SelectTrigger aria-labelledby="history-kind-label" className="w-48">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {KIND_ITEMS.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {history.isPending ? (
        <p className="rounded-lg border bg-card px-4 py-8 text-center text-sm text-muted-foreground">
          Carregando histórico…
        </p>
      ) : history.isError ? (
        <p className="rounded-lg border bg-card px-4 py-8 text-center text-sm text-destructive">
          {history.error.message}
        </p>
      ) : entries.length === 0 ? (
        <p className="rounded-lg border bg-card px-4 py-8 text-center text-sm text-muted-foreground">
          {q || entity !== "all" || kind !== "all"
            ? "Nenhuma alteração com esses filtros nos últimos 30 dias."
            : "Nenhuma alteração registrada ainda. O histórico começa a partir da próxima gravação."}
        </p>
      ) : (
        <ol className="grid divide-y overflow-hidden rounded-lg border bg-card">
          {entries.map((entry) => {
            const isOpen = expanded === entry.id;
            const target = restoreTarget(entry);
            const current = actions.find((action) => action.id === entry.entityId);
            const deletedNow = entry.kind === "delete" && !current;
            const canRestore =
              target !== null && (entry.kind === "update" ? Boolean(current) : deletedNow);
            return (
              <li key={entry.id} className="grid gap-3 px-4 py-3">
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setExpanded(isOpen ? null : entry.id)}
                  className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-start gap-x-3 gap-y-1 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring/50 sm:grid-cols-[9rem_minmax(0,1fr)_auto]"
                >
                  <span className="text-xs text-muted-foreground tabular-nums max-sm:col-span-2">
                    {formatDateTime(entry.at)}
                  </span>
                  <span className="grid min-w-0 gap-0.5">
                    <span className="text-sm [overflow-wrap:anywhere]">
                      <span className={cn("font-semibold", KIND_TONE[entry.kind])}>
                        {summary(entry)}
                      </span>{" "}
                      <span className="text-muted-foreground">
                        · {ENTITY_LABELS[entry.entity]} {entry.entity === "action" ? entry.entityId : ""}
                      </span>
                    </span>
                    <span className="truncate text-xs text-muted-foreground">
                      {entryTitle(entry)} · por {entry.userName || "usuário removido"}
                    </span>
                  </span>
                  <ChevronDown
                    aria-hidden="true"
                    className={cn(
                      "mt-1 size-4 shrink-0 text-muted-foreground transition-transform duration-150 ease-out",
                      isOpen && "rotate-180",
                    )}
                  />
                </button>
                {isOpen ? (
                  <div className="grid gap-3 sm:pl-[calc(9rem+0.75rem)]">
                    <HistoryDiff entry={entry} />
                    {canRestore ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => restore(entry)}
                        className="w-fit gap-1.5"
                      >
                        <RotateCcw data-icon="inline-start" />
                        {entry.kind === "delete"
                          ? "Recuperar ação excluída"
                          : "Voltar ao que era antes desta alteração"}
                      </Button>
                    ) : entry.kind === "delete" && entry.entity === "action" && current ? (
                      <p className="text-xs text-muted-foreground">
                        Esta ação já foi recuperada.
                      </p>
                    ) : null}
                  </div>
                ) : null}
              </li>
            );
          })}
        </ol>
      )}

      <div ref={sentinel} className="text-center text-xs text-muted-foreground">
        {isFetchingNextPage
          ? "Carregando mais…"
          : entries.length > 0 && !hasNextPage
            ? `Fim do histórico (${history.data?.pages[0]?.retentionDays ?? 30} dias).`
            : null}
      </div>
    </div>
  );
}
