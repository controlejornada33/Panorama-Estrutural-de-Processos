"use client";

import { useEffect, useRef, useState } from "react";
import { Cpu, RefreshCw, Trash2, Users } from "lucide-react";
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
import { useToast } from "@/components/ui/toast";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { IconPicker } from "@/components/panorama/icon-picker";
import { ActionStatusBadge, StatusIcon } from "@/components/panorama/status";
import { usePanorama } from "@/lib/panorama/store";
import {
  DIMENSIONS,
  DIMENSION_META,
  PROCESS_STATUSES,
  STATUS_META,
  type Dimension,
  type Process,
  type ProcessStatus,
} from "@/lib/panorama/types";
import { cn } from "@/lib/utils";

const STATUS_CARD_CLASS: Record<ProcessStatus, string> = {
  critico: "border-red-500 bg-red-50 text-red-700",
  alerta: "border-amber-500 bg-amber-50 text-amber-800",
  estruturando: "border-sky-500 bg-sky-50 text-sky-800",
  funcionando: "border-emerald-500 bg-emerald-50 text-emerald-800",
};

const DIMENSION_ICON = {
  pe: Users,
  pr: RefreshCw,
  t: Cpu,
} satisfies Record<Dimension, typeof Users>;

export function ProcessDialog({
  open,
  onOpenChange,
  process,
  defaultAreaId,
  onCreateAction,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  process: Process | null;
  defaultAreaId?: string;
  onCreateAction?: (processId: string) => void;
}) {
  const {
    areas,
    actions,
    addProcess,
    updateProcess,
    removeProcess,
  } = usePanorama();
  const { toast } = useToast();

  const [name, setName] = useState("");
  const [areaId, setAreaId] = useState("");
  const [status, setStatus] = useState<ProcessStatus>("estruturando");
  const [dimensions, setDimensions] = useState<Dimension[]>([]);
  const [icon, setIcon] = useState("layers");
  const [manager, setManager] = useState("");
  const [scope, setScope] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [confirmOpen, setConfirmOpen] = useState(false);

  const formKey = `${open ? "open" : "closed"}:${process?.id ?? "new"}:${
    defaultAreaId ?? ""
  }`;
  const lastKey = useRef("");

  useEffect(() => {
    if (!open || lastKey.current === formKey) return;
    lastKey.current = formKey;

    setName(process?.name ?? "");
    setAreaId(process?.areaId ?? defaultAreaId ?? areas[0]?.id ?? "");
    setStatus(process?.status ?? "estruturando");
    setDimensions(process?.dimensions ?? []);
    setIcon(process?.icon ?? "layers");
    setManager(process?.manager ?? "");
    setScope(process?.scope ?? "");
    setErrors({});
    setConfirmOpen(false);
  }, [areas, defaultAreaId, formKey, open, process]);

  const linkedActions = process
    ? actions.filter((action) => action.processId === process.id)
    : [];
  const area = areas.find((item) => item.id === areaId);

  function toggleDimension(dimension: Dimension) {
    setDimensions((previous) =>
      previous.includes(dimension)
        ? previous.filter((item) => item !== dimension)
        : [...previous, dimension],
    );
  }

  function handleSave() {
    const nextErrors: Record<string, string> = {};
    if (!name.trim()) nextErrors.name = "Informe o nome do processo.";
    if (!areaId) nextErrors.areaId = "Selecione a macro-área.";

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    const input = {
      name: name.trim(),
      areaId,
      status,
      dimensions,
      icon,
      manager: manager.trim(),
      scope: scope.trim(),
    };

    if (process) {
      updateProcess(process.id, input);
      toast({
        title: "Processo atualizado com sucesso.",
        type: "success",
      });
    } else {
      addProcess(input);
      toast({
        title: "Processo cadastrado com sucesso.",
        type: "success",
      });
    }

    onOpenChange(false);
  }

  function handleRemoveProcess() {
    if (!process) return;
    removeProcess(process.id);
    setConfirmOpen(false);
    onOpenChange(false);
    toast({
      title: "Processo removido com sucesso.",
      type: "success",
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle className="text-base font-bold">
            {process
              ? `Processo: ${process.name} (${area?.name ?? "—"})`
              : "Novo Processo"}
          </DialogTitle>
          <DialogDescription>
            Configure o status de maturidade e as dimensões de suporte
            (Pessoas, Processo, Tecnologia).
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="grid gap-1.5">
            <Label htmlFor="process-name">
              Nome do Processo <span className="text-destructive">*</span>
            </Label>
            <Input
              id="process-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Ex.: Programador Veículo"
              aria-invalid={Boolean(errors.name)}
            />
            {errors.name ? (
              <p className="text-xs text-destructive">{errors.name}</p>
            ) : null}
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor="process-area">
              Macro-Área <span className="text-destructive">*</span>
            </Label>
            <Select
              items={areas.map((item) => ({
                value: item.id,
                label: item.name,
              }))}
              value={areaId || null}
              onValueChange={(nextValue) => setAreaId(nextValue ?? "")}
            >
              <SelectTrigger
                id="process-area"
                aria-label="Macro-Área"
                aria-invalid={Boolean(errors.areaId)}
                className="w-full"
              >
                <SelectValue placeholder="Selecione…" />
              </SelectTrigger>
              <SelectContent>
                {areas.map((item) => (
                  <SelectItem key={item.id} value={item.id}>
                    {item.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {errors.areaId ? (
              <p className="text-xs text-destructive">{errors.areaId}</p>
            ) : null}
          </div>
        </div>

        <div className="grid gap-2">
          <Label>
            Status Atual do Processo{" "}
            <span className="text-destructive">*</span>
          </Label>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {PROCESS_STATUSES.map((item) => {
              const active = status === item;
              return (
                <button
                  key={item}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setStatus(item)}
                  className={cn(
                    "flex flex-col items-center justify-center gap-1.5 rounded-lg border-2 px-2 py-3 transition-colors",
                    active
                      ? STATUS_CARD_CLASS[item]
                      : "border-border bg-card text-foreground hover:bg-muted/60",
                  )}
                >
                  <StatusIcon status={item} size="lg" />
                  <span className="text-xs font-semibold">
                    {STATUS_META[item].label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid gap-2">
          <Label>Dimensões de Suporte Envolvidas (Pe • Pr • T)</Label>
          <div className="grid gap-2 sm:grid-cols-3">
            {DIMENSIONS.map((dimension) => {
              const active = dimensions.includes(dimension);
              const Icon = DIMENSION_ICON[dimension];
              return (
                <button
                  key={dimension}
                  type="button"
                  aria-pressed={active}
                  onClick={() => toggleDimension(dimension)}
                  className={cn(
                    "flex items-start gap-2.5 rounded-lg border-2 px-3 py-2.5 text-left transition-colors",
                    active
                      ? "border-navy bg-slate-50"
                      : "border-border bg-card hover:bg-muted/60",
                  )}
                >
                  <span
                    className={cn(
                      "flex size-8 shrink-0 items-center justify-center rounded-md",
                      active
                        ? "bg-navy text-navy-foreground"
                        : "bg-muted text-muted-foreground",
                    )}
                  >
                    <Icon className="size-4" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold">
                      {DIMENSION_META[dimension].label} (
                      {DIMENSION_META[dimension].shortLabel})
                    </span>
                    <span className="mt-0.5 block text-[11px] leading-snug text-muted-foreground">
                      {dimension === "pe"
                        ? "Equipe e capacitação"
                        : dimension === "pr"
                          ? "Fluxo e regras POP"
                          : "Sistemas e automação"}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="grid gap-1.5">
            <Label>Ícone Representativo</Label>
            <IconPicker value={icon} onChange={setIcon} />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="process-manager">
              Gestor / Responsável pelo Processo
            </Label>
            <Input
              id="process-manager"
              value={manager}
              onChange={(event) => setManager(event.target.value)}
              placeholder="Ex: Marcos Oliveira"
            />
          </div>
        </div>

        <div className="grid gap-1.5">
          <Label htmlFor="process-scope">Escopo e Diagnóstico do Processo</Label>
          <Textarea
            id="process-scope"
            value={scope}
            onChange={(event) => setScope(event.target.value)}
            placeholder="Descreva as entregas, gargalos atuais ou sistemas envolvidos…"
            className="min-h-24"
          />
        </div>

        <div className="rounded-lg border border-sky-200 bg-sky-50/60 p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-semibold">
              Iniciativas no Plano de Ação ({linkedActions.length})
            </p>
            {process ? (
              <button
                type="button"
                onClick={() => onCreateAction?.(process.id)}
                className="text-xs font-semibold text-primary hover:underline"
              >
                + Criar Ação para {process.name}
              </button>
            ) : (
              <span className="text-[11px] text-muted-foreground">
                Salve o processo para criar uma ação.
              </span>
            )}
          </div>

          {linkedActions.length > 0 ? (
            <ul className="mt-2 flex flex-col gap-1.5">
              {linkedActions.slice(0, 4).map((action) => (
                <li
                  key={action.id}
                  className="flex items-center gap-2 rounded-md bg-white/70 px-2 py-1.5 text-xs"
                >
                  <span className="font-semibold">{action.id}</span>
                  <span className="min-w-0 flex-1 truncate">
                    {action.action}
                  </span>
                  <ActionStatusBadge status={action.status} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-1 text-xs text-muted-foreground">
              Nenhuma ação cadastrada especificamente para este processo.
            </p>
          )}
        </div>

        <DialogFooter className="flex-wrap items-center gap-2 sm:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            {process ? (
              <Button
                variant="destructive"
                size="sm"
                onClick={() => setConfirmOpen(true)}
                className="gap-1.5"
              >
                <Trash2 className="size-3.5" />
                Remover
              </Button>
            ) : null}
          </div>

          <div className="ml-auto flex items-center gap-2">
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button onClick={handleSave} className="bg-navy text-navy-foreground hover:bg-navy/90">
              Salvar Processo
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
      {process ? (
        <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
          <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Remover processo?</AlertDialogTitle>
                <AlertDialogDescription>
                  O processo{" "}
                  <strong>{process.name}</strong> e as ações vinculadas serão
                  removidos permanentemente. Esta ação não pode ser
                  desfeita.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <div className="flex flex-wrap justify-end gap-2">
                <AlertDialogClose onClick={() => setConfirmOpen(false)}>
                  Cancelar
                </AlertDialogClose>
                <AlertDialogClose
                  onClick={handleRemoveProcess}
                  className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                >
                  Remover
                </AlertDialogClose>
              </div>
            </AlertDialogContent>
        </AlertDialog>
      ) : null}
    </Dialog>
  );
}
