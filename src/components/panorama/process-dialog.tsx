"use client";

import Link from "next/link";
import {
  useEffect,
  useRef,
  useMemo,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { ExternalLink, Plus, Trash2 } from "lucide-react";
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
import { getIcon } from "@/lib/panorama/icons";
import { effectiveActionStatus } from "@/lib/panorama/action-status";
import { usePanorama } from "@/lib/panorama/store";
import type { Action, Process } from "@/lib/panorama/types";
import { cn } from "@/lib/utils";

/** Quantas iniciativas listar antes do link "ver todas". */
const ACTIONS_PREVIEW = 4;

type FormValues = {
  name: string;
  areaId: string;
  status: string;
  dimensions: string[];
  icon: string;
  manager: string;
  scope: string;
};

function isSameForm(a: FormValues, b: FormValues) {
  return (
    a.name.trim() === b.name.trim() &&
    a.areaId === b.areaId &&
    a.status === b.status &&
    a.icon === b.icon &&
    a.manager.trim() === b.manager.trim() &&
    a.scope.trim() === b.scope.trim() &&
    a.dimensions.length === b.dimensions.length &&
    a.dimensions.every((dimension) => b.dimensions.includes(dimension))
  );
}

function normalizeName(value: string) {
  return value
    .trim()
    .toLocaleLowerCase("pt-BR")
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "");
}

export function ProcessDialog({
  open,
  onOpenChange,
  process,
  defaultAreaId,
  onCreateAction,
  onOpenAction,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  process: Process | null;
  defaultAreaId?: string;
  onCreateAction?: (processId: string) => void;
  /** Abre uma iniciativa existente para edição. */
  onOpenAction?: (action: Action) => void;
  /**
   * Diálogos aninhados (ex.: o formulário de ação aberto por "Criar ação").
   * Ficam por cima deste e, ao fechar, voltam para ele com as edições intactas.
   */
  children?: ReactNode;
}) {
  const {
    areas: allAreas,
    processes,
    actions,
    statuses,
    dimensionsCatalog,
    addProcess,
    updateProcess,
    removeProcess,
    permissions,
    canEditProcess,
    canEditArea,
  } = usePanorama();
  // Processo liberado como "só visualizar" abre em modo leitura.
  const editableProcess = !process || canEditProcess(process.id);
  const canSave = process
    ? permissions.process.update && editableProcess
    : permissions.process.create;
  // Editando: só move de área quem tem permissão; criando: escolhe entre as áreas visíveis.
  const canChangeArea = canSave && (!process || permissions.process.changeArea);
  // Ao salvar, só oferece áreas com nível "Editar" (mantém a atual do processo).
  const areas = useMemo(
    () =>
      canSave
        ? allAreas.filter(
            (item) => canEditArea(item.id) || item.id === process?.areaId,
          )
        : allAreas,
    [allAreas, canEditArea, canSave, process?.areaId],
  );
  const { toast } = useToast();

  const [values, setValues] = useState<FormValues>({
    name: "",
    areaId: "",
    status: "",
    dimensions: [],
    icon: "layers",
    manager: "",
    scope: "",
  });
  const [initialValues, setInitialValues] = useState<FormValues>(values);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [confirmRemoveOpen, setConfirmRemoveOpen] = useState(false);
  const [confirmDiscardOpen, setConfirmDiscardOpen] = useState(false);
  const statusRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const formKey = `${open ? "open" : "closed"}:${process?.id ?? "new"}:${
    defaultAreaId ?? ""
  }`;
  const lastKey = useRef("");

  useEffect(() => {
    if (!open || lastKey.current === formKey) return;
    lastKey.current = formKey;

    const next: FormValues = {
      name: process?.name ?? "",
      areaId: process?.areaId ?? defaultAreaId ?? areas[0]?.id ?? "",
      status: process?.status ?? statuses[0]?.id ?? "",
      dimensions: process?.dimensions ?? [],
      icon: process?.icon ?? "layers",
      manager: process?.manager ?? "",
      scope: process?.scope ?? "",
    };
    setValues(next);
    setInitialValues(next);
    setErrors({});
    setConfirmRemoveOpen(false);
    setConfirmDiscardOpen(false);
  }, [areas, defaultAreaId, formKey, open, process, statuses]);

  useEffect(() => {
    if (!open) lastKey.current = "";
  }, [open]);

  function setField<K extends keyof FormValues>(key: K, value: FormValues[K]) {
    setValues((previous) => ({ ...previous, [key]: value }));
    if (errors[key]) {
      setErrors((previous) => {
        const next = { ...previous };
        delete next[key];
        return next;
      });
    }
  }

  const isDirty = !isSameForm(values, initialValues);
  const linkedActions = process
    ? actions.filter((action) => action.processId === process.id)
    : [];
  const area = areas.find((item) => item.id === values.areaId);
  const areaChanged = Boolean(process) && values.areaId !== process?.areaId;

  /** Fecha pedindo confirmação se houver alterações não salvas. */
  function requestClose() {
    if (isDirty) {
      setConfirmDiscardOpen(true);
      return;
    }
    onOpenChange(false);
  }

  function toggleDimension(dimension: string) {
    setField(
      "dimensions",
      values.dimensions.includes(dimension)
        ? values.dimensions.filter((item) => item !== dimension)
        : [...values.dimensions, dimension],
    );
  }

  // Setas do teclado escolhem o status (comportamento de grupo de opções).
  function handleStatusKeyDown(event: KeyboardEvent, index: number) {
    const keys: Record<string, number> = {
      ArrowRight: 1,
      ArrowDown: 1,
      ArrowLeft: -1,
      ArrowUp: -1,
    };
    const delta = keys[event.key];
    if (delta === undefined || statuses.length === 0) return;
    event.preventDefault();
    const nextIndex = (index + delta + statuses.length) % statuses.length;
    const next = statuses[nextIndex];
    if (!next) return;
    setField("status", next.id);
    statusRefs.current[nextIndex]?.focus();
  }

  function handleSave() {
    // `open` falso = janela fechando: ignora o segundo clique.
    if (!open || !canSave) return;
    const nextErrors: Record<string, string> = {};
    const name = values.name.trim();
    if (!name) nextErrors.name = "Informe o nome do processo.";
    if (!values.areaId) nextErrors.areaId = "Selecione a macro-área.";
    if (!values.status) nextErrors.status = "Selecione o status do processo.";

    const duplicate = processes.some(
      (item) =>
        item.id !== process?.id &&
        item.areaId === values.areaId &&
        normalizeName(item.name) === normalizeName(name),
    );
    if (name && duplicate) {
      nextErrors.name = `Já existe um processo "${name}" em ${area?.name ?? "nesta área"}.`;
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    const input = {
      name,
      areaId: values.areaId,
      status: values.status,
      dimensions: values.dimensions,
      icon: values.icon,
      manager: values.manager.trim(),
      scope: values.scope.trim(),
    };

    if (process) {
      updateProcess(process.id, input);
      toast({ title: "Processo atualizado com sucesso.", type: "success" });
    } else {
      addProcess(input);
      toast({ title: "Processo cadastrado com sucesso.", type: "success" });
    }

    onOpenChange(false);
  }

  function handleRemoveProcess() {
    if (!process) return;
    removeProcess(process.id);
    setConfirmRemoveOpen(false);
    onOpenChange(false);
    toast({ title: "Processo removido com sucesso.", type: "success" });
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (nextOpen) onOpenChange(true);
        else requestClose();
      }}
    >
      {/* `[&>*]:min-w-0` impede que um texto longo (ex.: uma ação) alargue a
          coluna da grade e faça o formulário sair da tela no celular. */}
      <DialogContent className="sm:max-w-3xl [&>*]:min-w-0">
        <form
          id="process-form"
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            handleSave();
          }}
          className="grid min-w-0 gap-4"
        >
          <DialogHeader>
            <DialogTitle className="text-base font-bold">
              {!process ? "Novo processo" : canSave ? "Editar processo" : "Processo (somente visualização)"}
            </DialogTitle>
            <DialogDescription>
              {process ? (
                <>
                  <span className="font-medium text-foreground">
                    {process.name}
                  </span>
                  {area ? <> · {area.name}</> : null}
                </>
              ) : (
                "Defina a área, o status operacional e as dimensões envolvidas."
              )}
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="grid min-w-0 gap-1.5">
              <Label htmlFor="process-name">
                Nome do processo <span className="text-destructive">*</span>
              </Label>
              <Input
                id="process-name"
                value={values.name}
                onChange={(event) => setField("name", event.target.value)}
                placeholder="Ex.: Programação de veículos"
                aria-invalid={Boolean(errors.name)}
                aria-describedby={errors.name ? "process-name-error" : undefined}
              />
              {errors.name ? (
                <p id="process-name-error" className="text-xs text-destructive">
                  {errors.name}
                </p>
              ) : null}
            </div>

            <div className="grid min-w-0 gap-1.5">
              <Label htmlFor="process-area">
                Macro-área <span className="text-destructive">*</span>
              </Label>
              <Select
                items={areas.map((item) => ({
                  value: item.id,
                  label: item.name,
                }))}
                value={values.areaId || null}
                onValueChange={(nextValue) => setField("areaId", nextValue ?? "")}
                disabled={!canChangeArea}
              >
                <SelectTrigger
                  id="process-area"
                  aria-invalid={Boolean(errors.areaId)}
                  className="w-full"
                >
                  <SelectValue placeholder="Selecione…">
                    {area ? (
                      <span className="flex min-w-0 items-center gap-2">
                        <span
                          aria-hidden="true"
                          className="size-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: area.color }}
                        />
                        <span className="truncate">{area.name}</span>
                      </span>
                    ) : null}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {areas.map((item) => (
                    <SelectItem key={item.id} value={item.id}>
                      <span
                        aria-hidden="true"
                        className="size-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: item.color }}
                      />
                      {item.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {errors.areaId ? (
                <p className="text-xs text-destructive">{errors.areaId}</p>
              ) : areaChanged && linkedActions.length > 0 ? (
                <p className="text-xs text-muted-foreground">
                  {linkedActions.length === 1
                    ? "A ação vinculada também será movida para esta área."
                    : `As ${linkedActions.length} ações vinculadas também serão movidas para esta área.`}
                </p>
              ) : null}
            </div>
          </div>

          <fieldset className="grid min-w-0 gap-2">
            <legend
              id="process-status-label"
              className="mb-2 text-sm leading-none font-medium"
            >
              Status atual <span className="text-destructive">*</span>
            </legend>
            {/* Grade adaptável: todos os status cabem sem um card sobrando
                sozinho numa linha. */}
            <div
              role="radiogroup"
              aria-labelledby="process-status-label"
              className="grid grid-cols-2 gap-2 max-sm:[&>:last-child:nth-child(odd)]:col-span-2 sm:grid-cols-[repeat(auto-fit,minmax(7.5rem,1fr))]"
            >
              {statuses.map((item, index) => {
                const active = values.status === item.id;
                const focusable =
                  active || (!values.status && index === 0);
                return (
                  <button
                    key={item.id}
                    ref={(element) => {
                      statusRefs.current[index] = element;
                    }}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    tabIndex={focusable ? 0 : -1}
                    onClick={() => setField("status", item.id)}
                    onKeyDown={(event) => handleStatusKeyDown(event, index)}
                    title={item.description}
                    className={cn(
                      "flex min-w-0 flex-col items-center justify-center gap-1.5 rounded-lg border-2 px-2 py-2.5 transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                      active
                        ? "shadow-sm"
                        : "border-border bg-card text-foreground hover:bg-muted/60",
                    )}
                    style={
                      active
                        ? {
                            borderColor: item.hex,
                            backgroundColor: `${item.hex}1a`,
                            color: item.hex,
                          }
                        : undefined
                    }
                  >
                    <StatusIcon status={item.id} size="lg" />
                    <span className="max-w-full truncate text-xs font-semibold">
                      {item.label}
                    </span>
                  </button>
                );
              })}
            </div>
            {errors.status ? (
              <p className="text-xs text-destructive">{errors.status}</p>
            ) : null}
          </fieldset>

          <fieldset className="grid min-w-0 gap-2">
            <legend className="mb-2 text-sm leading-none font-medium">
              Dimensões de suporte envolvidas
            </legend>
            <div className="grid gap-2 sm:grid-cols-3">
              {dimensionsCatalog.map((dimension) => {
                const active = values.dimensions.includes(dimension.id);
                const Icon = getIcon(dimension.icon);
                return (
                  <button
                    key={dimension.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggleDimension(dimension.id)}
                    className={cn(
                      "flex min-w-0 items-start gap-2.5 rounded-lg border-2 px-3 py-2.5 text-left transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                      active
                        ? "border-navy bg-navy/5"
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
                        {dimension.label} ({dimension.shortLabel})
                      </span>
                      <span className="mt-0.5 block text-xs leading-snug text-muted-foreground">
                        {dimension.description}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </fieldset>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="grid min-w-0 gap-1.5">
              <Label>Ícone representativo</Label>
              <IconPicker
                value={values.icon}
                onChange={(icon) => setField("icon", icon)}
              />
            </div>
            <div className="grid min-w-0 gap-1.5">
              <Label htmlFor="process-manager">
                Gestor / responsável pelo processo
              </Label>
              <Input
                id="process-manager"
                value={values.manager}
                onChange={(event) => setField("manager", event.target.value)}
                placeholder="Ex.: Marcos Oliveira"
              />
            </div>
          </div>

          <div className="grid min-w-0 gap-1.5">
            <Label htmlFor="process-scope">Escopo e diagnóstico</Label>
            <Textarea
              id="process-scope"
              value={values.scope}
              onChange={(event) => setField("scope", event.target.value)}
              placeholder="Descreva as entregas, gargalos atuais ou sistemas envolvidos…"
              className="min-h-24"
            />
          </div>

          <section
            aria-labelledby="process-actions-title"
            className="min-w-0 rounded-lg border border-primary/20 bg-primary/5 p-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 id="process-actions-title" className="text-sm font-semibold">
                Iniciativas no Plano de Ação ({linkedActions.length})
              </h3>
              {process && permissions.action.create && editableProcess ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => onCreateAction?.(process.id)}
                  className="gap-1 bg-card"
                >
                  <Plus className="size-3.5" />
                  Criar ação
                </Button>
              ) : (
                <span className="text-xs text-muted-foreground">
                  Salve o processo para criar ações.
                </span>
              )}
            </div>

            {linkedActions.length > 0 ? (
              <>
                <ul className="mt-2 flex min-w-0 flex-col gap-1.5">
                  {linkedActions.slice(0, ACTIONS_PREVIEW).map((action) => (
                    <li key={action.id} className="min-w-0">
                      <button
                        type="button"
                        onClick={() => onOpenAction?.(action)}
                        disabled={!onOpenAction}
                        title={`Abrir ${action.id}`}
                        className="flex w-full min-w-0 items-center gap-2 rounded-md bg-card px-2 py-1.5 text-left text-xs ring-1 ring-foreground/5 transition-colors hover:bg-muted disabled:cursor-default disabled:hover:bg-card"
                      >
                        <span className="shrink-0 font-semibold text-primary">
                          {action.id}
                        </span>
                        <span className="min-w-0 flex-1 truncate">
                          {action.action || action.problem}
                        </span>
                        <ActionStatusBadge status={effectiveActionStatus(action)} />
                      </button>
                    </li>
                  ))}
                </ul>
                {process ? (
                  <Link
                    href={`/user/plano-de-acao?area=${encodeURIComponent(process.areaId)}`}
                    className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                  >
                    {linkedActions.length > ACTIONS_PREVIEW
                      ? `Ver todas as ${linkedActions.length} no Plano de Ação`
                      : "Abrir no Plano de Ação"}
                    <ExternalLink className="size-3" />
                  </Link>
                ) : null}
              </>
            ) : (
              <p className="mt-1 text-xs text-muted-foreground">
                Nenhuma ação cadastrada para este processo.
              </p>
            )}
          </section>
        </form>

        {/* Rodapé fixo: Salvar/Cancelar sempre visíveis, mesmo rolando. */}
        <DialogFooter className="sticky -bottom-4 z-10 flex-row flex-wrap items-center gap-2 bg-popover sm:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            {process && permissions.process.delete && editableProcess ? (
              <Button
                type="button"
                variant="destructive"
                size="sm"
                onClick={() => setConfirmRemoveOpen(true)}
                aria-label="Remover processo"
                title="Remover processo"
                className="gap-1.5"
              >
                <Trash2 className="size-3.5" />
                <span className="hidden sm:inline">Remover</span>
              </Button>
            ) : null}
          </div>

          <div className="ml-auto flex items-center gap-2">
            <Button type="button" variant="outline" onClick={requestClose}>
              Cancelar
            </Button>
            {canSave ? (
              <Button
                type="submit"
                form="process-form"
                className="bg-navy text-navy-foreground hover:bg-navy/90"
              >
                Salvar processo
              </Button>
            ) : null}
          </div>
        </DialogFooter>
        {children}
      </DialogContent>

      {process ? (
        <AlertDialog open={confirmRemoveOpen} onOpenChange={setConfirmRemoveOpen}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Remover processo?</AlertDialogTitle>
              <AlertDialogDescription>
                O processo <strong>{process.name}</strong>
                {linkedActions.length > 0 ? (
                  <>
                    {" "}
                    e{" "}
                    <strong>
                      {linkedActions.length === 1
                        ? "a ação vinculada"
                        : `as ${linkedActions.length} ações vinculadas`}
                    </strong>{" "}
                    {linkedActions.length === 1 ? "será removido" : "serão removidos"}
                  </>
                ) : (
                  " será removido"
                )}{" "}
                permanentemente. Esta ação não pode ser desfeita.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <div className="flex flex-wrap justify-end gap-2">
              <AlertDialogClose>Cancelar</AlertDialogClose>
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

      <AlertDialog open={confirmDiscardOpen} onOpenChange={setConfirmDiscardOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Descartar alterações?</AlertDialogTitle>
            <AlertDialogDescription>
              As alterações feitas neste processo ainda não foram salvas e
              serão perdidas.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="flex flex-wrap justify-end gap-2">
            <AlertDialogClose>Continuar editando</AlertDialogClose>
            <AlertDialogClose
              onClick={() => {
                setConfirmDiscardOpen(false);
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
