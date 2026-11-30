"use client";

import Link from "next/link";
import { useState } from "react";
import {
  GripVertical,
  Layers,
  ListChecks,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import {
  AlertDialog,
  AlertDialogClose,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { PanoramaShell } from "@/components/panorama/panorama-shell";
import { AreaDialog } from "@/components/panorama/area-dialog";
import { StatusIcon } from "@/components/panorama/status";
import { usePanorama } from "@/lib/panorama/store";
import { readableTextColor } from "@/lib/panorama/colors";
import { catalogIds, statusInfo } from "@/lib/panorama/lookup";
import { pluralize } from "@/lib/panorama/format";
import type { Area } from "@/lib/panorama/types";
import { cn } from "@/lib/utils";

export default function AreasPage() {
  const {
    areas,
    processes,
    actions,
    statuses,
    removeArea,
    moveArea,
    reorderAreas,
    hydrated,
  } = usePanorama();
  const { toast } = useToast();

  // `undefined` = janela fechada; `null` = criando; Area = editando.
  const [editing, setEditing] = useState<Area | null | undefined>(undefined);
  const [deleting, setDeleting] = useState<Area | null>(null);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);

  const statusIds = catalogIds(
    statuses.map((status) => status.id),
    processes.map((process) => process.status),
  );

  const deletingProcesses = deleting
    ? processes.filter((process) => process.areaId === deleting.id)
    : [];

  function handleDrop(index: number) {
    if (dragIndex !== null && dragIndex !== index) reorderAreas(dragIndex, index);
    setDragIndex(null);
    setDragOverIndex(null);
  }

  function confirmDelete() {
    if (!deleting) return;
    const result = removeArea(deleting.id);
    if (!result.ok) {
      toast({
        title: result.reason ?? "Não foi possível excluir a área.",
        type: "error",
      });
    } else {
      toast({ title: `Área "${deleting.name}" excluída.`, type: "success" });
    }
    setDeleting(null);
  }

  return (
    <PanoramaShell title="Áreas" titleHidden>
      <div className="flex flex-wrap items-center gap-3 rounded-xl bg-card px-4 py-3 ring-1 ring-foreground/10">
        <div className="min-w-0 flex-1">
          <h2 className="text-sm font-bold">
            {hydrated
              ? `${areas.length} ${pluralize(areas.length, "área cadastrada", "áreas cadastradas")}`
              : "Carregando áreas…"}
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Cada área vira uma coluna no Panorama. Arraste{" "}
            <GripVertical className="inline size-3.5 align-[-2px]" /> para mudar a
            ordem.
          </p>
        </div>
        <Button
          onClick={() => setEditing(null)}
          className="gap-1.5 bg-navy text-navy-foreground hover:bg-navy/90"
        >
          <Plus className="size-4" />
          Nova área
        </Button>
      </div>

      {!hydrated ? (
        // Enquanto carrega, não afirma que "não há áreas".
        <ul aria-busy="true" aria-label="Carregando áreas" className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2].map((item) => (
            <li
              key={item}
              className="h-40 animate-pulse rounded-xl bg-card ring-1 ring-foreground/10"
            >
              <div className="h-11 rounded-t-xl bg-muted" />
            </li>
          ))}
        </ul>
      ) : areas.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-border bg-card px-4 py-14 text-center">
          <span className="flex size-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
            <Layers className="size-6" />
          </span>
          <p className="text-sm font-semibold">Nenhuma área cadastrada ainda.</p>
          <p className="max-w-md text-sm text-muted-foreground">
            Crie as macro-áreas da empresa (ex.: Comercial, Logística) para
            organizar os processos no Panorama.
          </p>
          <Button
            onClick={() => setEditing(null)}
            className="gap-1.5 bg-navy text-navy-foreground hover:bg-navy/90"
          >
            <Plus className="size-4" />
            Criar primeira área
          </Button>
        </div>
      ) : (
        <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {areas.map((area, index) => {
            const areaProcesses = processes.filter(
              (process) => process.areaId === area.id,
            );
            const areaActions = actions.filter(
              (action) =>
                areaProcesses.some((process) => process.id === action.processId),
            ).length;
            const textColor = readableTextColor(area.color);
            const parts = statusIds
              .map((statusId) => ({
                statusId,
                info: statusInfo(statusId, statuses),
                count: areaProcesses.filter((p) => p.status === statusId).length,
              }))
              .filter((part) => part.count > 0);

            return (
              <li
                key={area.id}
                draggable
                onDragStart={(event) => {
                  setDragIndex(index);
                  event.dataTransfer.effectAllowed = "move";
                  event.dataTransfer.setData("text/plain", area.id);
                }}
                onDragOver={(event) => {
                  event.preventDefault();
                  event.dataTransfer.dropEffect = "move";
                  setDragOverIndex(index);
                }}
                onDragLeave={() =>
                  setDragOverIndex((current) => (current === index ? null : current))
                }
                onDrop={(event) => {
                  event.preventDefault();
                  handleDrop(index);
                }}
                onDragEnd={() => {
                  setDragIndex(null);
                  setDragOverIndex(null);
                }}
                className={cn(
                  "flex flex-col overflow-hidden rounded-xl bg-card shadow-xs ring-1 ring-foreground/10 transition-shadow",
                  dragIndex === index && "opacity-50",
                  dragOverIndex === index &&
                    dragIndex !== null &&
                    dragIndex !== index &&
                    "ring-2 ring-sky-400",
                )}
              >
                <header
                  className="flex items-center gap-2 px-2 py-2.5"
                  style={{
                    backgroundColor: area.color,
                    backgroundImage: `linear-gradient(135deg, ${area.color} 0%, color-mix(in oklab, ${area.color} 82%, ${textColor === "#ffffff" ? "black" : "white"}) 100%)`,
                    color: textColor,
                  }}
                >
                  <button
                    type="button"
                    aria-label={`Mudar a posição de ${area.name} (setas para cima e para baixo)`}
                    title="Arraste para reordenar ou use ↑ / ↓"
                    onKeyDown={(event) => {
                      if (event.key === "ArrowUp" || event.key === "ArrowLeft") {
                        event.preventDefault();
                        moveArea(area.id, -1);
                      }
                      if (event.key === "ArrowDown" || event.key === "ArrowRight") {
                        event.preventDefault();
                        moveArea(area.id, 1);
                      }
                    }}
                    className="flex size-7 shrink-0 cursor-grab items-center justify-center rounded opacity-80 outline-none hover:bg-white/15 hover:opacity-100 focus-visible:ring-2 focus-visible:ring-white/70 active:cursor-grabbing"
                  >
                    <GripVertical className="size-4" />
                  </button>
                  <span className="shrink-0 rounded px-1.5 text-xs font-bold tabular-nums opacity-80">
                    {index + 1}º
                  </span>
                  <h3 className="min-w-0 flex-1 truncate text-sm font-extrabold tracking-wide uppercase">
                    {area.name}
                  </h3>
                  <span
                    className="shrink-0 rounded-full border px-2 py-0.5 font-mono text-xs"
                    style={{ borderColor: `${textColor}55` }}
                  >
                    {area.color.toUpperCase()}
                  </span>
                </header>

                <div className="flex flex-1 flex-col gap-3 p-3">
                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
                    <span>
                      <strong className="tabular-nums">{areaProcesses.length}</strong>{" "}
                      <span className="text-muted-foreground">
                        {pluralize(areaProcesses.length, "processo", "processos")}
                      </span>
                    </span>
                    <Link
                      href={`/user/plano-de-acao?area=${encodeURIComponent(area.id)}`}
                      className="inline-flex items-center gap-1 text-foreground no-underline hover:underline"
                    >
                      <ListChecks className="size-3.5 text-muted-foreground" />
                      <strong className="tabular-nums">{areaActions}</strong>{" "}
                      <span className="text-muted-foreground">
                        {pluralize(areaActions, "ação", "ações")}
                      </span>
                    </Link>
                  </div>

                  {parts.length > 0 ? (
                    <div>
                      <div
                        role="img"
                        aria-label={parts
                          .map((part) => `${part.info.label} ${part.count}`)
                          .join(", ")}
                        className="flex h-2 gap-0.5 overflow-hidden rounded-full bg-muted"
                      >
                        {parts.map((part) => (
                          <span
                            key={part.statusId}
                            className="h-full"
                            style={{
                              backgroundColor: part.info.hex,
                              width: `${(part.count / areaProcesses.length) * 100}%`,
                            }}
                          />
                        ))}
                      </div>
                      <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1">
                        {parts.map((part) => (
                          <span
                            key={part.statusId}
                            className="flex items-center gap-1 text-xs text-muted-foreground"
                          >
                            <StatusIcon status={part.statusId} size="sm" />
                            {part.info.label}{" "}
                            <strong className="text-foreground tabular-nums">
                              {part.count}
                            </strong>
                          </span>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <p className="text-xs text-muted-foreground">
                      Nenhum processo nesta área ainda.
                    </p>
                  )}

                  <div className="mt-auto flex items-center gap-2 border-t border-border pt-3">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setEditing(area)}
                      className="gap-1.5"
                    >
                      <Pencil className="size-3.5" />
                      Editar
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setDeleting(area)}
                      className="ml-auto gap-1.5 text-destructive hover:bg-destructive/10 hover:text-destructive"
                    >
                      <Trash2 className="size-3.5" />
                      Excluir
                    </Button>
                  </div>
                </div>
              </li>
            );
          })}

          <li>
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="flex h-full min-h-40 w-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-border text-sm font-semibold text-muted-foreground transition-colors hover:border-primary/40 hover:bg-primary/5 hover:text-primary"
            >
              <Plus className="size-5" />
              Nova área
            </button>
          </li>
        </ul>
      )}

      <AreaDialog
        open={editing !== undefined}
        onOpenChange={(open) => {
          if (!open) setEditing(undefined);
        }}
        area={editing ?? null}
      />

      <AlertDialog
        open={deleting !== null}
        onOpenChange={(open) => {
          if (!open) setDeleting(null);
        }}
      >
        <AlertDialogContent>
          {deletingProcesses.length > 0 ? (
            // Não dá para excluir: explica e mostra o caminho.
            <>
              <AlertDialogHeader>
                <AlertDialogTitle>
                  Não é possível excluir {deleting?.name}
                </AlertDialogTitle>
                <AlertDialogDescription>
                  A área tem {deletingProcesses.length}{" "}
                  {pluralize(
                    deletingProcesses.length,
                    "processo vinculado",
                    "processos vinculados",
                  )}
                  . Mova{" "}
                  {pluralize(deletingProcesses.length, "o processo", "os processos")}{" "}
                  para outra área (editando no Panorama) ou exclua-
                  {pluralize(deletingProcesses.length, "o", "os")} antes.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <ul className="flex max-h-48 flex-col gap-1 overflow-y-auto rounded-lg bg-muted/40 p-1.5">
                {deletingProcesses.map((process) => (
                  <li
                    key={process.id}
                    className="flex items-center gap-2 rounded-md bg-card px-2 py-1.5 text-sm ring-1 ring-foreground/5"
                  >
                    <StatusIcon status={process.status} size="sm" />
                    <span className="truncate">{process.name}</span>
                  </li>
                ))}
              </ul>
              <div className="flex flex-wrap justify-end gap-2">
                <AlertDialogClose>Fechar</AlertDialogClose>
                <Button
                  render={<Link href="/user/panorama" />}
                  nativeButton={false}
                  className="bg-navy text-navy-foreground hover:bg-navy/90"
                >
                  Ir para o Panorama
                </Button>
              </div>
            </>
          ) : (
            <>
              <AlertDialogHeader>
                <AlertDialogTitle>Excluir a área {deleting?.name}?</AlertDialogTitle>
                <AlertDialogDescription>
                  A coluna da área sai do Panorama. Ela não tem processos
                  vinculados. Esta ação não pode ser desfeita.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <div className="flex flex-wrap justify-end gap-2">
                <AlertDialogClose>Cancelar</AlertDialogClose>
                <AlertDialogClose
                  onClick={confirmDelete}
                  className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                >
                  Excluir área
                </AlertDialogClose>
              </div>
            </>
          )}
        </AlertDialogContent>
      </AlertDialog>
    </PanoramaShell>
  );
}
