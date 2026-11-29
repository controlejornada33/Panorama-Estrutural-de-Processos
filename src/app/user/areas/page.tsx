"use client";

import { useEffect, useState } from "react";
import {
  Check,
  GripVertical,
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/components/ui/toast";
import { PanoramaShell } from "@/components/panorama/panorama-shell";
import { usePanorama } from "@/lib/panorama/store";
import {
  AREA_COLOR_PALETTE,
} from "@/lib/panorama/seed";
import {
  contrastLabel,
  isValidHex,
  readableTextColor,
} from "@/lib/panorama/colors";
import { STATUS_META } from "@/lib/panorama/types";
import { cn } from "@/lib/utils";

type Mode = "edit" | "new";

export default function AreasPage() {
  const {
    areas,
    processes,
    addArea,
    updateArea,
    removeArea,
    moveArea,
    reorderAreas,
  } = usePanorama();

  const [mode, setMode] = useState<Mode>("edit");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [color, setColor] = useState(AREA_COLOR_PALETTE[0]);
  const [error, setError] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);

  const selectedArea = areas.find((area) => area.id === selectedId) ?? null;

  useEffect(() => {
    if (mode === "new") return;
    if (areas.length === 0) {
      setSelectedId(null);
      return;
    }
    if (!selectedId || !areas.some((area) => area.id === selectedId)) {
      const first = areas[0];
      setSelectedId(first.id);
      setName(first.name);
      setColor(first.color);
    }
  }, [areas, mode, selectedId]);

  const { toast } = useToast();

  const colorIsValid = isValidHex(color);
  const displayColor = colorIsValid ? color : "#94a3b8";
  const contrast = contrastLabel(displayColor);
  const textColor = readableTextColor(displayColor);

  const previewProcesses = selectedArea
    ? processes.filter((process) => process.areaId === selectedArea.id)
    : [];

  function resetMessages() {
    setError(null);
    setDeleteError(null);
    setDeleteConfirmOpen(false);
  }

  function selectArea(id: string) {
    const area = areas.find((item) => item.id === id);
    if (!area) return;
    setMode("edit");
    setSelectedId(area.id);
    setName(area.name);
    setColor(area.color);
    resetMessages();
  }

  function startNewArea() {
    setMode("new");
    setSelectedId(null);
    setName("");
    setColor(AREA_COLOR_PALETTE[0]);
    setError(null);
    setDeleteError(null);
    setDeleteConfirmOpen(false);
  }

  function discardChanges() {
    resetMessages();
    if (mode === "new") {
      if (areas[0]) {
        selectArea(areas[0].id);
      } else {
        setName("");
        setColor(AREA_COLOR_PALETTE[0]);
      }
      return;
    }
    if (selectedArea) {
      setName(selectedArea.name);
      setColor(selectedArea.color);
    }
  }

  function handleSave() {
    const trimmed = name.trim();
    if (!trimmed) {
      setError("Informe o nome da área.");
      return;
    }
    if (!isValidHex(color)) {
      setError("Informe uma cor hexadecimal válida (ex.: #0369A1).");
      return;
    }
    if (mode === "new") {
      const created = addArea({ name: trimmed, color });
      setMode("edit");
      setSelectedId(created.id);
      setName(created.name);
      setColor(created.color);
      setError(null);
      setDeleteError(null);
      toast({
        title: "Área criada com sucesso.",
        type: "success",
      });
      return;
    }
    if (!selectedArea) return;
    updateArea(selectedArea.id, { name: trimmed, color });
    setName(trimmed);
    setError(null);
    setDeleteError(null);
    toast({
      title: "Área atualizada com sucesso.",
      type: "success",
    });
  }

  function handleDelete(areaId: string) {
    const area = areas.find((item) => item.id === areaId);
    if (!area) return;
    const linked = processes.filter(
      (process) => process.areaId === area.id,
    ).length;

    if (linked > 0) {
      setDeleteError(
        `A área ${area.name} tem ${linked} ${
          linked === 1 ? "processo vinculado" : "processos vinculados"
        }. Mova os processos para outra área antes de excluir.`,
      );
      setDeleteConfirmOpen(false);
      return;
    }

    const result = removeArea(area.id);
    setDeleteConfirmOpen(false);
    if (!result.ok) {
      setDeleteError(result.reason ?? "Não foi possível excluir a área.");
      return;
    }

    setDeleteError(null);
    setError(null);
    toast({
      title: "Área excluída com sucesso.",
      type: "success",
    });

    if (selectedId === area.id) {
      const next = areas.find((item) => item.id !== area.id) ?? null;
      if (next) {
        setMode("edit");
        setSelectedId(next.id);
        setName(next.name);
        setColor(next.color);
      } else {
        setMode("new");
        setSelectedId(null);
        setName("");
        setColor(AREA_COLOR_PALETTE[0]);
      }
    }
  }

  function handleDrop(index: number) {
    if (dragIndex !== null && dragIndex !== index) {
      reorderAreas(dragIndex, index);
    }
    setDragIndex(null);
    setDragOverIndex(null);
  }

  return (
    <PanoramaShell
      title="Áreas | Cadastro"
      subtitle="Cadastre as macro-áreas e defina o nome e a cor de cada uma."
    >
      <div className="grid items-start gap-4 xl:grid-cols-[1.05fr_1.25fr_0.95fr]">
        <section className="overflow-hidden rounded-xl bg-card shadow-xs ring-1 ring-foreground/10">
          <header className="border-b border-border px-4 py-3">
            <h2 className="text-sm font-bold tracking-wide uppercase">
              Áreas cadastradas ({areas.length})
            </h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Arraste para definir a ordem das colunas no Panorama.
            </p>
          </header>

          <div className="flex flex-col gap-2 p-3">
            {areas.map((area, index) => {
              const linked = processes.filter(
                (process) => process.areaId === area.id,
              ).length;
              const selected = mode === "edit" && area.id === selectedId;

              return (
                <div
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
                    setDragOverIndex((current) =>
                      current === index ? null : current,
                    )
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
                    "group flex items-center gap-2 rounded-lg border bg-card px-2 py-2 transition-colors",
                    selected
                      ? "border-navy ring-1 ring-navy/25"
                      : "border-border",
                    dragOverIndex === index &&
                      dragIndex !== null &&
                      "ring-2 ring-sky-300",
                  )}
                >
                  <button
                    type="button"
                    aria-label={`Reordenar ${area.name} (use as setas para cima e para baixo)`}
                    title="Arraste para reordenar ou use ↑ / ↓"
                    onKeyDown={(event) => {
                      if (event.key === "ArrowUp") {
                        event.preventDefault();
                        moveArea(area.id, -1);
                      }
                      if (event.key === "ArrowDown") {
                        event.preventDefault();
                        moveArea(area.id, 1);
                      }
                    }}
                    className="flex size-7 shrink-0 cursor-grab items-center justify-center rounded text-muted-foreground outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring/50 active:cursor-grabbing"
                  >
                    <GripVertical className="size-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => selectArea(area.id)}
                    className="flex min-w-0 flex-1 items-center gap-3 text-left"
                  >
                    <span
                      aria-hidden="true"
                      className="size-9 shrink-0 rounded-md shadow-xs ring-1 ring-black/5"
                      style={{ backgroundColor: area.color }}
                    />
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-bold">
                        {area.name}
                      </span>
                      <span className="block truncate text-[11px] text-muted-foreground">
                        {linked} {linked === 1 ? "processo" : "processos"} •{" "}
                        {area.color.toUpperCase()}
                      </span>
                    </span>
                  </button>

                  <div className="flex shrink-0 items-center gap-0.5">
                    <button
                      type="button"
                      aria-label={`Editar ${area.name}`}
                      title="Editar área"
                      onClick={() => selectArea(area.id)}
                      className="flex size-7 items-center justify-center rounded text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                    >
                      <Pencil className="size-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Excluir ${area.name}`}
                      title="Excluir área"
                      onClick={() => {
                        if (linked > 0) {
                          selectArea(area.id);
                          setDeleteError(
                            `A área ${area.name} tem ${linked} ${
                              linked === 1
                                ? "processo vinculado"
                                : "processos vinculados"
                            }. Mova os processos para outra área antes de excluir.`,
                          );
                          return;
                        }
                        setDeleteError(null);
                        setPendingDeleteId(area.id);
                        setDeleteConfirmOpen(true);
                      }}
                      className="flex size-7 items-center justify-center rounded text-muted-foreground transition-colors hover:bg-red-50 hover:text-red-600"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}

            <button
              type="button"
              onClick={startNewArea}
              className="mt-1 flex h-10 items-center justify-center gap-1.5 rounded-lg border border-dashed border-border text-sm font-semibold text-primary transition-colors hover:bg-muted/50"
            >
              <Plus className="size-4" />
              Nova área
            </button>

            {deleteError ? (
              <p className="rounded-md border border-red-200 bg-red-50 px-2.5 py-2 text-xs text-red-700">
                {deleteError}
              </p>
            ) : null}

          </div>
        </section>

        <section className="overflow-hidden rounded-xl bg-card shadow-xs ring-1 ring-foreground/10">
          <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3">
            <h2 className="flex items-center gap-2 text-sm font-bold tracking-wide uppercase">
              {mode === "new" ? "Nova Área" : "Editar Área"}
              {mode === "new" ? (
                <span className="rounded-full bg-primary px-2 py-0.5 text-[10px] font-bold tracking-wide text-primary-foreground normal-case">
                  criando
                </span>
              ) : null}
            </h2>
            <span className="text-xs text-muted-foreground">
              {mode === "new" ? "Preencha os campos abaixo" : (selectedArea?.name ?? "—")}
            </span>
          </header>

          <div className="p-4">
            <Label htmlFor="area-name">
              Nome da área <span className="text-destructive">*</span>
            </Label>
            <Input
              id="area-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Ex.: Comercial"
              className="mt-1.5"
              aria-invalid={Boolean(error && !name.trim())}
            />

            <Label className="mt-4 block">
              Cor da área <span className="text-destructive">*</span>
            </Label>
            <div className="mt-1.5 flex flex-wrap gap-2">
              {AREA_COLOR_PALETTE.map((swatch) => {
                const active = color.toUpperCase() === swatch.toUpperCase();
                const swatchText = readableTextColor(swatch);
                return (
                  <button
                    key={swatch}
                    type="button"
                    aria-label={`Selecionar cor ${swatch}`}
                    aria-pressed={active}
                    title={swatch}
                    onClick={() => {
                      setColor(swatch);
                      setError(null);
                    }}
                    className={cn(
                      "flex size-8 items-center justify-center rounded-md shadow-xs ring-1 ring-black/10 transition-transform hover:scale-105",
                      active &&
                        "ring-2 ring-navy ring-offset-2 ring-offset-card",
                    )}
                    style={{ backgroundColor: swatch, color: swatchText }}
                  >
                    {active ? <Check className="size-4" /> : null}
                  </button>
                );
              })}
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-2">
              <span
                aria-hidden="true"
                className="size-9 shrink-0 rounded-md border border-border"
                style={{ backgroundColor: displayColor }}
              />
              <Input
                value={color}
                onChange={(event) => {
                  setColor(event.target.value.toUpperCase());
                  setError(null);
                }}
                aria-label="Código hexadecimal da cor"
                aria-invalid={!colorIsValid}
                maxLength={7}
                className="w-32 font-mono uppercase"
              />
              <label className="relative inline-flex h-9 cursor-pointer items-center rounded-lg border border-border bg-card px-3 text-sm font-medium transition-colors hover:bg-muted">
                Cor personalizada
                <input
                  type="color"
                  value={colorIsValid ? color : "#0369A1"}
                  onChange={(event) => {
                    setColor(event.target.value.toUpperCase());
                    setError(null);
                  }}
                  aria-label="Escolher cor personalizada"
                  className="absolute inset-0 cursor-pointer opacity-0"
                />
              </label>
            </div>

            <div
              className={cn(
                "mt-3 rounded-lg border px-2.5 py-2 text-xs",
                colorIsValid
                  ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                  : "border-red-200 bg-red-50 text-red-700",
              )}
            >
              {colorIsValid ? (
                <>
                  <span className="inline-flex items-center rounded bg-white px-1.5 py-0.5 font-bold">
                    Texto {contrast.colorName}
                  </span>{" "}
                  <span className="ml-1">
                    • contraste {contrast.label} — o texto do cabeçalho é
                    escolhido automaticamente
                  </span>
                </>
              ) : (
                "Informe uma cor hexadecimal válida (ex.: #0369A1)."
              )}
            </div>

            {error ? (
              <p className="mt-3 rounded-md border border-red-200 bg-red-50 px-2.5 py-2 text-xs text-red-700">
                {error}
              </p>
            ) : null}

            <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-border pt-3">
              {mode === "edit" && selectedArea ? (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    const linked = processes.filter(
                      (process) => process.areaId === selectedArea.id,
                    ).length;
                    if (linked > 0) {
                      setDeleteError(
                        `A área ${selectedArea.name} tem ${linked} ${
                          linked === 1
                            ? "processo vinculado"
                            : "processos vinculados"
                        }. Mova os processos para outra área antes de excluir.`,
                      );
                      return;
                    }
                    setDeleteError(null);
                    setPendingDeleteId(selectedArea.id);
                    setDeleteConfirmOpen(true);
                  }}
                  className="gap-1.5 text-destructive hover:bg-red-50 hover:text-red-700"
                >
                  <Trash2 className="size-3.5" />
                  Excluir área
                </Button>
              ) : null}

              <div className="ml-auto flex flex-wrap items-center gap-2">
                <Button variant="outline" onClick={discardChanges}>
                  {mode === "new" ? "Cancelar" : "Descartar alterações"}
                </Button>
                <Button
                  onClick={handleSave}
                  className="bg-navy text-navy-foreground hover:bg-navy/90"
                >
                  {mode === "new" ? "Criar área" : "Salvar alterações"}
                </Button>
              </div>
            </div>
          </div>
        </section>

        <section className="overflow-hidden rounded-xl bg-card shadow-xs ring-1 ring-foreground/10">
          <header className="border-b border-border px-4 py-3">
            <h2 className="text-sm font-bold tracking-wide uppercase">
              Pré-visualização
            </h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Como a área aparece no Panorama, nas tabelas e nos gráficos.
            </p>
          </header>

          <div className="p-4">
            <div className="overflow-hidden rounded-lg border border-border">
              <div
                className="flex items-center justify-between gap-2 px-3 py-2"
                style={{ backgroundColor: displayColor, color: textColor }}
              >
                <span className="truncate text-xs font-extrabold tracking-wide uppercase">
                  {name.trim() || "Nome da área"}
                </span>
                <span
                  className="shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold"
                  style={{ borderColor: `${textColor}66` }}
                >
                  {previewProcesses.length}{" "}
                  {previewProcesses.length === 1 ? "processo" : "processos"}
                </span>
              </div>

              <div className="flex flex-col gap-2 bg-card p-2">
                {previewProcesses.slice(0, 2).map((process) => (
                  <div
                    key={process.id}
                    className="flex items-center justify-between gap-2 rounded-md border border-border bg-card px-2 py-1.5"
                    style={{ borderLeft: `4px solid ${displayColor}` }}
                  >
                    <span className="truncate text-xs font-semibold text-black transition-colors group-hover:text-primary">
                      {process.name}
                    </span>
                    <span
                      className={cn(
                        "shrink-0 text-[11px] font-semibold",
                        STATUS_META[process.status].textClass,
                      )}
                    >
                      {STATUS_META[process.status].label}
                    </span>
                  </div>
                ))}

                {previewProcesses.length === 0 ? (
                  <p className="px-2 py-6 text-center text-[11px] text-muted-foreground">
                    Nenhum processo vinculado a esta área.
                  </p>
                ) : null}

                {previewProcesses.length > 2 ? (
                  <p className="px-1 text-[10px] text-muted-foreground">
                    + {previewProcesses.length - 2}{" "}
                    {previewProcesses.length - 2 === 1
                      ? "outro processo"
                      : "outros processos"}
                  </p>
                ) : null}
              </div>
            </div>
          </div>
        </section>
      </div>

      <AlertDialog open={deleteConfirmOpen} onOpenChange={setDeleteConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir área?</AlertDialogTitle>
            <AlertDialogDescription>
              A área{" "}
              <strong>
                {areas.find((item) => item.id === pendingDeleteId)?.name ?? ""}
              </strong>{" "}
              será removida do Panorama. Esta ação não pode ser desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="flex flex-wrap justify-end gap-2">
            <AlertDialogClose onClick={() => setDeleteConfirmOpen(false)}>
              Cancelar
            </AlertDialogClose>
            <AlertDialogClose
              onClick={() => {
                if (pendingDeleteId) handleDelete(pendingDeleteId);
              }}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Excluir
            </AlertDialogClose>
          </div>
        </AlertDialogContent>
      </AlertDialog>
    </PanoramaShell>
  );
}
