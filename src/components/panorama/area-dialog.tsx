"use client";

import { useEffect, useRef, useState } from "react";
import { Check } from "lucide-react";
import {
  AlertDialog,
  AlertDialogClose,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/components/ui/toast";
import { usePanorama } from "@/lib/panorama/store";
import {
  AREA_COLOR_PALETTE,
  contrastLabel,
  isValidHex,
  readableTextColor,
} from "@/lib/panorama/colors";
import { statusInfo } from "@/lib/panorama/lookup";
import type { Area } from "@/lib/panorama/types";
import { cn } from "@/lib/utils";

function normalizeName(value: string) {
  return value
    .trim()
    .toLocaleLowerCase("pt-BR")
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "");
}

/** Primeira cor da paleta ainda não usada por outra área. */
function nextFreeColor(used: string[]) {
  const taken = new Set(used.map((color) => color.toUpperCase()));
  return (
    AREA_COLOR_PALETTE.find((color) => !taken.has(color.toUpperCase())) ??
    AREA_COLOR_PALETTE[0]
  );
}

/**
 * Janela de criar/editar área. O modo fica explícito no título e no botão
 * principal ("Nova área" / "Criar área" × "Editar área" / "Salvar alterações").
 */
export function AreaDialog({
  open,
  onOpenChange,
  area,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** `null` = criar uma nova área. */
  area: Area | null;
}) {
  const { areas, processes, statuses, addArea, updateArea } = usePanorama();
  const { toast } = useToast();
  const isNew = area === null;

  const [name, setName] = useState("");
  const [color, setColor] = useState<string>(AREA_COLOR_PALETTE[0]);
  const [initial, setInitial] = useState({ name: "", color: "" });
  const [error, setError] = useState<string | null>(null);
  const [confirmDiscard, setConfirmDiscard] = useState(false);

  // Reinicia o formulário a cada abertura (não ao re-renderizar).
  const lastKey = useRef("");
  useEffect(() => {
    if (!open) {
      lastKey.current = "";
      return;
    }
    const key = area?.id ?? "new";
    if (lastKey.current === key) return;
    lastKey.current = key;
    const startName = area?.name ?? "";
    const startColor = area?.color ?? nextFreeColor(areas.map((a) => a.color));
    setName(startName);
    setColor(startColor.toUpperCase());
    setInitial({ name: startName, color: startColor.toUpperCase() });
    setError(null);
    setConfirmDiscard(false);
  }, [area, areas, open]);

  const colorIsValid = isValidHex(color);
  const displayColor = colorIsValid ? color : "#94a3b8";
  const textColor = readableTextColor(displayColor);
  const contrast = contrastLabel(displayColor);
  const isDirty =
    name.trim() !== initial.name.trim() ||
    color.toUpperCase() !== initial.color.toUpperCase();

  const linkedProcesses = area
    ? processes.filter((process) => process.areaId === area.id)
    : [];
  const colorInUse = areas.find(
    (item) =>
      item.id !== area?.id && item.color.toUpperCase() === color.toUpperCase(),
  );

  function requestClose() {
    if (isDirty) setConfirmDiscard(true);
    else onOpenChange(false);
  }

  function handleSave() {
    // Janela fechando: ignora o segundo clique.
    if (!open) return;
    const trimmed = name.trim();
    if (!trimmed) {
      setError("Informe o nome da área.");
      return;
    }
    const duplicate = areas.some(
      (item) =>
        item.id !== area?.id && normalizeName(item.name) === normalizeName(trimmed),
    );
    if (duplicate) {
      setError(`Já existe uma área chamada "${trimmed}".`);
      return;
    }
    if (!colorIsValid) {
      setError("Informe uma cor hexadecimal válida (ex.: #0369A1).");
      return;
    }

    if (isNew) {
      addArea({ name: trimmed, color });
      toast({ title: `Área "${trimmed}" criada.`, type: "success" });
    } else {
      updateArea(area.id, { name: trimmed, color });
      toast({ title: `Área "${trimmed}" atualizada.`, type: "success" });
    }
    onOpenChange(false);
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next) onOpenChange(true);
        else requestClose();
      }}
    >
      <DialogContent className="sm:max-w-2xl [&>*]:min-w-0">
        <form
          id="area-form"
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            handleSave();
          }}
          className="grid min-w-0 gap-4"
        >
          <DialogHeader>
            <DialogTitle className="text-base font-bold">
              {isNew ? "Nova área" : "Editar área"}
            </DialogTitle>
            <DialogDescription>
              {isNew ? (
                "A área vira uma coluna no Panorama e agrupa processos e ações."
              ) : (
                <>
                  <span className="font-medium text-foreground">{area.name}</span>{" "}
                  · {linkedProcesses.length}{" "}
                  {linkedProcesses.length === 1 ? "processo" : "processos"}
                </>
              )}
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-5 sm:grid-cols-[1fr_15rem]">
            <div className="grid min-w-0 content-start gap-4">
              <div className="grid gap-1.5">
                <Label htmlFor="area-name">
                  Nome da área <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="area-name"
                  value={name}
                  onChange={(event) => {
                    setName(event.target.value);
                    setError(null);
                  }}
                  placeholder="Ex.: Comercial"
                  autoFocus
                  aria-invalid={Boolean(error && !name.trim())}
                />
              </div>

              <fieldset className="grid gap-2">
                <legend className="mb-2 text-sm leading-none font-medium">
                  Cor da área <span className="text-destructive">*</span>
                </legend>
                <div role="radiogroup" aria-label="Paleta de cores" className="flex flex-wrap gap-2">
                  {AREA_COLOR_PALETTE.map((swatch) => {
                    const active = color.toUpperCase() === swatch.toUpperCase();
                    const usedBy = areas.find(
                      (item) =>
                        item.id !== area?.id &&
                        item.color.toUpperCase() === swatch.toUpperCase(),
                    );
                    return (
                      <button
                        key={swatch}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        aria-label={`Cor ${swatch}${usedBy ? ` (usada por ${usedBy.name})` : ""}`}
                        title={usedBy ? `${swatch} · usada por ${usedBy.name}` : swatch}
                        onClick={() => {
                          setColor(swatch.toUpperCase());
                          setError(null);
                        }}
                        className={cn(
                          "relative flex size-8 items-center justify-center rounded-md shadow-xs ring-1 ring-black/10 transition-transform hover:scale-105 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none",
                          active && "ring-2 ring-navy ring-offset-2 ring-offset-popover",
                        )}
                        style={{
                          backgroundColor: swatch,
                          color: readableTextColor(swatch),
                        }}
                      >
                        {active ? (
                          <Check className="size-4" />
                        ) : usedBy ? (
                          // Pontinho: cor já usada por outra área.
                          <span className="size-1.5 rounded-full bg-current opacity-80" />
                        ) : null}
                      </button>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Input
                    value={color}
                    onChange={(event) => {
                      setColor(event.target.value.toUpperCase());
                      setError(null);
                    }}
                    aria-label="Código hexadecimal da cor"
                    aria-invalid={!colorIsValid}
                    maxLength={7}
                    className="w-28 font-mono uppercase"
                  />
                  <label className="relative inline-flex h-8 cursor-pointer items-center gap-2 rounded-lg border border-border bg-card px-2.5 text-sm font-medium transition-[background-color,transform] duration-150 ease-out hover:bg-muted motion-safe:active:scale-[0.97]">
                    <span
                      aria-hidden="true"
                      className="size-4 rounded-sm ring-1 ring-black/10"
                      style={{ backgroundColor: displayColor }}
                    />
                    Outra cor…
                    <input
                      type="color"
                      value={colorIsValid ? color : "#0369A1"}
                      onChange={(event) => {
                        setColor(event.target.value.toUpperCase());
                        setError(null);
                      }}
                      aria-label="Escolher outra cor"
                      className="absolute inset-0 cursor-pointer opacity-0"
                    />
                  </label>
                </div>

                <p
                  className={cn(
                    "text-xs",
                    colorIsValid ? "text-muted-foreground" : "text-destructive",
                  )}
                >
                  {colorIsValid
                    ? `Texto ${contrast.colorName} no cabeçalho · contraste ${contrast.label}`
                    : "Informe uma cor hexadecimal válida (ex.: #0369A1)."}
                  {colorIsValid && colorInUse
                    ? ` · mesma cor de ${colorInUse.name}`
                    : ""}
                </p>
              </fieldset>

              {error ? (
                <p
                  role="alert"
                  className="rounded-md border border-destructive/30 bg-destructive/5 px-2.5 py-2 text-xs text-destructive"
                >
                  {error}
                </p>
              ) : null}
            </div>

            {/* Pré-visualização ao lado dos campos, atualizada ao digitar. */}
            <div className="min-w-0">
              <p className="mb-1.5 text-xs font-semibold text-muted-foreground">
                Como aparece no Panorama
              </p>
              <div className="overflow-hidden rounded-lg ring-1 ring-foreground/10">
                <div
                  className="flex items-center justify-between gap-2 px-3 py-2"
                  style={{
                    backgroundColor: displayColor,
                    backgroundImage: `linear-gradient(135deg, ${displayColor} 0%, color-mix(in oklab, ${displayColor} 82%, ${textColor === "#ffffff" ? "black" : "white"}) 100%)`,
                    color: textColor,
                  }}
                >
                  <span className="truncate text-xs font-extrabold tracking-wide uppercase">
                    {name.trim() || "Nome da área"}
                  </span>
                  <span
                    className="shrink-0 rounded-full border px-2 py-0.5 text-xs font-semibold"
                    style={{ borderColor: `${textColor}66` }}
                  >
                    {linkedProcesses.length}{" "}
                    {linkedProcesses.length === 1 ? "processo" : "processos"}
                  </span>
                </div>
                <div className="flex flex-col gap-1.5 bg-card p-2">
                  {linkedProcesses.slice(0, 2).map((process) => (
                    <div
                      key={process.id}
                      className="flex items-center justify-between gap-2 rounded-md border border-border bg-card px-2 py-1.5"
                      style={{ borderLeft: `4px solid ${displayColor}` }}
                    >
                      <span className="truncate text-xs font-semibold">
                        {process.name}
                      </span>
                      <span
                        className="shrink-0 text-xs font-semibold"
                        style={{ color: statusInfo(process.status, statuses).hex }}
                      >
                        {statusInfo(process.status, statuses).label}
                      </span>
                    </div>
                  ))}
                  {linkedProcesses.length === 0 ? (
                    <p className="px-2 py-4 text-center text-xs text-muted-foreground">
                      {isNew
                        ? "Os processos aparecem aqui depois de criados."
                        : "Nenhum processo nesta área."}
                    </p>
                  ) : null}
                  {linkedProcesses.length > 2 ? (
                    <p className="px-1 text-xs text-muted-foreground">
                      + {linkedProcesses.length - 2}{" "}
                      {linkedProcesses.length - 2 === 1 ? "outro" : "outros"}
                    </p>
                  ) : null}
                </div>
              </div>
            </div>
          </div>
        </form>

        <DialogFooter className="sticky -bottom-4 z-10 flex-row items-center justify-end gap-2 bg-popover">
          <Button type="button" variant="outline" onClick={requestClose}>
            Cancelar
          </Button>
          <Button
            type="submit"
            form="area-form"
            className="bg-navy text-navy-foreground hover:bg-navy/90"
          >
            {isNew ? "Criar área" : "Salvar alterações"}
          </Button>
        </DialogFooter>
      </DialogContent>

      <AlertDialog open={confirmDiscard} onOpenChange={setConfirmDiscard}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Descartar alterações?</AlertDialogTitle>
            <AlertDialogDescription>
              {isNew
                ? "A nova área ainda não foi criada e o que você preencheu será perdido."
                : "As alterações nesta área ainda não foram salvas e serão perdidas."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="flex flex-wrap justify-end gap-2">
            <AlertDialogClose>Continuar editando</AlertDialogClose>
            <AlertDialogClose
              onClick={() => {
                setConfirmDiscard(false);
                onOpenChange(false);
              }}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Descartar
            </AlertDialogClose>
          </div>
        </AlertDialogContent>
      </AlertDialog>
    </Dialog>
  );
}
