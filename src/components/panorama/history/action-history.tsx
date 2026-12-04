"use client";

import { useState } from "react";
import { ChevronDown, History, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { HistoryDiff } from "@/components/panorama/history/history-diff";
import { formatDateTime } from "@/lib/panorama/format";
import {
  changedActionFields,
  ACTION_FIELD_LABELS,
  KIND_LABELS,
  type HistoryEntry,
} from "@/lib/panorama/history";
import { usePanorama } from "@/lib/panorama/store";
import { useActionHistory, useRefreshHistory } from "@/lib/panorama/use-history";
import type { Action } from "@/lib/panorama/types";
import { cn } from "@/lib/utils";

/** Resumo de uma linha: "Alterou Status, Prazo". */
function summary(entry: HistoryEntry<Action>) {
  if (entry.kind !== "update") return KIND_LABELS[entry.kind];
  const fields = changedActionFields(entry.before, entry.after).map(
    (key) => ACTION_FIELD_LABELS[key],
  );
  return fields.length ? `Alterou ${fields.join(", ")}` : "Alterou";
}

/**
 * Histórico da ação dentro do formulário: o que mudou, quem e quando, com
 * "Voltar a esta versão" (desfaz a alteração, restaurando o que havia antes).
 * Recolhido por padrão; só busca quando aberto.
 */
export function ActionHistory({
  actionId,
  canRestore,
  onRestored,
}: {
  actionId: string;
  canRestore: boolean;
  /** Depois de restaurar: o formulário fecha (os campos dele ficaram antigos). */
  onRestored: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState<string | null>(null);
  const history = useActionHistory(actionId, open);
  const { restoreAction } = usePanorama();
  const refresh = useRefreshHistory();
  const { toast } = useToast();
  const entries = history.data ?? [];

  function restore(entry: HistoryEntry<Action>) {
    const snapshot = entry.before;
    if (!snapshot) return;
    restoreAction(snapshot, (ok) => {
      if (ok) {
        toast({
          title: `Ação ${actionId} restaurada`,
          description: `Voltou ao que era antes de ${formatDateTime(entry.at)}.`,
          type: "success",
        });
        void refresh();
      }
    });
    onRestored();
  }

  return (
    <section className="grid min-w-0 gap-2 border-t pt-3">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className="-mx-1 flex min-h-8 items-center gap-1.5 rounded-md px-1 text-left text-xs font-semibold text-muted-foreground outline-none transition-colors duration-150 ease-out hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
      >
        <History aria-hidden="true" className="size-3.5" />
        Histórico de alterações
        <span className="font-normal">(últimos 30 dias)</span>
        <ChevronDown
          aria-hidden="true"
          className={cn("ml-auto size-3.5 transition-transform duration-150 ease-out", open && "rotate-180")}
        />
      </button>

      {open ? (
        history.isPending ? (
          <p className="text-xs text-muted-foreground">Carregando histórico…</p>
        ) : history.isError ? (
          <p className="text-xs text-destructive">{history.error.message}</p>
        ) : entries.length === 0 ? (
          <p className="text-xs text-muted-foreground">
            Nenhuma alteração registrada nos últimos 30 dias.
          </p>
        ) : (
          <ol className="grid divide-y overflow-hidden rounded-lg border">
            {entries.map((entry, index) => {
              const isOpen = expanded === entry.id;
              // A mais recente já é o estado atual: voltar faz sentido a partir dela.
              const restorable = canRestore && entry.kind === "update" && entry.before;
              return (
                <li key={entry.id} className="grid gap-2 bg-card px-3 py-2">
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setExpanded(isOpen ? null : entry.id)}
                    className="flex min-w-0 items-start gap-2 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
                  >
                    <span className="grid min-w-0 flex-1 gap-0.5">
                      <span className="text-sm font-medium [overflow-wrap:anywhere]">
                        {summary(entry)}
                        {index === 0 ? (
                          <span className="ml-1.5 text-xs font-normal text-muted-foreground">
                            (mais recente)
                          </span>
                        ) : null}
                      </span>
                      <span className="text-xs text-muted-foreground tabular-nums">
                        {entry.userName || "Usuário removido"} · {formatDateTime(entry.at)}
                      </span>
                    </span>
                    <ChevronDown
                      aria-hidden="true"
                      className={cn(
                        "mt-1 size-3.5 shrink-0 text-muted-foreground transition-transform duration-150 ease-out",
                        isOpen && "rotate-180",
                      )}
                    />
                  </button>
                  {isOpen ? (
                    <div className="grid gap-2 pb-1">
                      <HistoryDiff entry={entry} />
                      {restorable ? (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => restore(entry)}
                          className="w-fit gap-1.5"
                        >
                          <RotateCcw data-icon="inline-start" />
                          Voltar ao que era antes desta alteração
                        </Button>
                      ) : null}
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ol>
        )
      ) : null}
    </section>
  );
}
