"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, Trash2 } from "lucide-react";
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
import { DatePicker } from "@/components/ui/date-picker";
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
import { ActionStepsField } from "@/components/panorama/action-steps-field";
import { getBottomNavHeight } from "@/lib/bottom-nav";
import { cn } from "@/lib/utils";
import { statusInfo } from "@/lib/panorama/lookup";
import { usePanorama } from "@/lib/panorama/store";
import { todayISO } from "@/lib/panorama/format";
import { applySteps, stepDueDateError } from "@/lib/panorama/steps";
import {
  ACTION_PRIORITIES,
  ACTION_STATUSES,
  ACTION_STATUS_META,
  PRIORITY_META,
  type Action,
  type ActionPriority,
  type ActionStatus,
  type ActionStep,
} from "@/lib/panorama/types";

function addDaysISO(days: number) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  const offset = date.getTimezoneOffset();
  return new Date(date.getTime() - offset * 60_000)
    .toISOString()
    .slice(0, 10);
}

export function ActionDialog({
  open,
  onOpenChange,
  action,
  defaultProcessId,
  defaultAreaId,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  action: Action | null;
  defaultProcessId?: string;
  defaultAreaId?: string;
}) {
  const {
    areas: allAreas,
    processes: allProcesses,
    statuses,
    addAction,
    updateAction,
    removeAction,
    permissions,
    canEditProcess,
  } = usePanorama();
  // Ação de processo liberado como "só visualizar" abre em modo leitura.
  const editableAction = !action || canEditProcess(action.processId);
  const canSave = action
    ? permissions.action.update && editableAction
    : permissions.action.create;
  // Ao salvar, só oferece processos (e áreas) com nível "Editar".
  const processes = useMemo(
    () =>
      canSave ? allProcesses.filter((item) => canEditProcess(item.id)) : allProcesses,
    [allProcesses, canEditProcess, canSave],
  );
  const areas = useMemo(
    () =>
      canSave
        ? allAreas.filter((area) => processes.some((item) => item.areaId === area.id))
        : allAreas,
    [allAreas, canSave, processes],
  );
  // Prazo de uma ação já cadastrada: só perfis com "update-due-date".
  const dueDateLocked = Boolean(action) && !permissions.action.updateDueDate;
  const { toast } = useToast();

  const [areaId, setAreaId] = useState("");
  const [processId, setProcessId] = useState("");
  const [problem, setProblem] = useState("");
  const [actionText, setActionText] = useState("");
  const [responsible, setResponsible] = useState("");
  const [priority, setPriority] = useState<ActionPriority>("alta");
  const [status, setStatus] = useState<ActionStatus>("pendente");
  const [startDate, setStartDate] = useState(todayISO());
  const [dueDate, setDueDate] = useState(addDaysISO(30));
  const [progress, setProgress] = useState(0);
  const [notes, setNotes] = useState("");
  const [steps, setSteps] = useState<ActionStep[]>([]);
  const [stepErrors, setStepErrors] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmDiscardOpen, setConfirmDiscardOpen] = useState(false);
  // Só no celular: ao criar, os campos com valor padrão começam recolhidos.
  const [showDetails, setShowDetails] = useState(false);
  const contentRef = useRef<HTMLDivElement>(null);

  const formKey = `${open ? "open" : "closed"}:${action?.id ?? "new"}:${
    defaultProcessId ?? ""
  }:${defaultAreaId ?? ""}`;
  const lastKey = useRef("");

  useEffect(() => {
    if (!open) {
      // Ao reabrir, recarrega os dados salvos (descarta o rascunho cancelado).
      lastKey.current = "";
      return;
    }
    if (lastKey.current === formKey) return;
    lastKey.current = formKey;

    const initialProcess =
      processes.find((item) => item.id === defaultProcessId) ??
      processes.find((item) => item.id === action?.processId) ??
      null;
    const initialAreaId =
      action?.areaId ??
      defaultAreaId ??
      initialProcess?.areaId ??
      areas[0]?.id ??
      "";
    const initialProcessId =
      action?.processId ??
      defaultProcessId ??
      processes.find((item) => item.areaId === initialAreaId)?.id ??
      "";

    setAreaId(initialAreaId);
    setProcessId(initialProcessId);
    setProblem(action?.problem ?? "");
    setActionText(action?.action ?? "");
    setResponsible(action?.responsible ?? "");
    setPriority(action?.priority ?? "alta");
    setStatus(action?.status ?? "pendente");
    setStartDate(action?.startDate ?? todayISO());
    setDueDate(action?.dueDate ?? addDaysISO(30));
    setProgress(action?.progress ?? 0);
    setNotes(action?.notes ?? "");
    setSteps(action?.steps ?? []);
    setStepErrors({});
    setErrors({});
    setConfirmOpen(false);
    setConfirmDiscardOpen(false);
    setShowDetails(Boolean(action));
  }, [action, areas, defaultAreaId, defaultProcessId, formKey, open, processes]);

  const areaProcesses = processes.filter(
    (process) => process.areaId === areaId,
  );

  function handleAreaChange(nextAreaId: string) {
    setAreaId(nextAreaId);
    const current = processes.find((item) => item.id === processId);
    if (!current || current.areaId !== nextAreaId) {
      setProcessId(
        processes.find((item) => item.areaId === nextAreaId)?.id ?? "",
      );
    }
  }

  function handleStatusChange(nextStatus: ActionStatus) {
    setStatus(nextStatus);
    if (nextStatus === "concluida") setProgress(100);
  }

  function handleProgressChange(nextProgress: number) {
    setProgress(nextProgress);
    if (nextProgress === 100) {
      setStatus("concluida");
    } else if (status === "concluida") {
      setStatus("em-andamento");
    }
  }

  const hasSteps = steps.length > 0;
  const allStepsDone = hasSteps && steps.every((step) => step.done);

  function handleStepsChange(nextSteps: ActionStep[]) {
    setSteps(nextSteps);
    setStepErrors({});
    // Com etapas, o % e a conclusão da ação vêm delas.
    const next = applySteps({ steps: nextSteps, progress, status });
    setProgress(next.progress);
    setStatus(next.status);
  }

  const isDirty =
    problem !== (action?.problem ?? "") ||
    actionText !== (action?.action ?? "") ||
    responsible !== (action?.responsible ?? "") ||
    notes !== (action?.notes ?? "") ||
    steps !== (action?.steps ?? steps) ||
    (!action && steps.length > 0) ||
    (action !== null &&
      (processId !== action.processId ||
        priority !== action.priority ||
        status !== action.status ||
        startDate !== action.startDate ||
        dueDate !== action.dueDate ||
        progress !== action.progress));

  function requestClose() {
    // Com a barra de abas à vista é fácil tocar fora sem querer: confirma antes
    // de perder o que foi digitado.
    if (canSave && isDirty && getBottomNavHeight() > 0) {
      setConfirmDiscardOpen(true);
      return;
    }
    onOpenChange(false);
  }

  function handleSave() {
    // `open` falso = janela fechando: ignora o segundo clique.
    if (!open || !canSave) return;
    const nextErrors: Record<string, string> = {};
    if (!areaId) nextErrors.areaId = "Selecione a área operacional.";
    if (!processId) nextErrors.processId = "Selecione o processo relacionado.";
    if (!problem.trim())
      nextErrors.problem = "Descreva o problema ou oportunidade.";
    if (!actionText.trim()) nextErrors.action = "Descreva a ação proposta.";
    if (!responsible.trim())
      nextErrors.responsible = "Informe o responsável pela ação.";
    if (startDate && dueDate && dueDate < startDate) {
      nextErrors.dueDate = "O prazo deve ser posterior à data de início.";
    }

    const nextStepErrors: Record<string, string> = {};
    for (const step of steps) {
      const error = step.title.trim()
        ? stepDueDateError(step, { startDate, dueDate })
        : "Informe o nome da etapa.";
      if (error) nextStepErrors[step.id] = error;
    }

    setErrors(nextErrors);
    setStepErrors(nextStepErrors);
    if (Object.keys(nextErrors).length > 0 || Object.keys(nextStepErrors).length > 0) {
      // No celular o erro pode estar fora da tela: rola até o primeiro.
      if (getBottomNavHeight() > 0) {
        requestAnimationFrame(() =>
          contentRef.current
            ?.querySelector('[aria-invalid="true"]')
            ?.scrollIntoView({ block: "center", behavior: "smooth" }),
        );
      }
      return;
    }

    const input = {
      areaId,
      processId,
      problem: problem.trim(),
      action: actionText.trim(),
      responsible: responsible.trim(),
      priority,
      status,
      startDate,
      // Garante que o prazo não muda mesmo se o campo for manipulado.
      dueDate: dueDateLocked && action ? action.dueDate : dueDate,
      progress,
      notes: notes.trim(),
      steps,
    };

    if (action) {
      updateAction(action.id, input);
      toast({
        title: "Ação atualizada com sucesso.",
        type: "success",
      });
    } else {
      addAction(input);
      toast({
        title: "Ação cadastrada com sucesso.",
        type: "success",
      });
    }

    onOpenChange(false);
  }

  function handleRemoveAction() {
    if (!action) return;
    removeAction(action.id);
    setConfirmOpen(false);
    onOpenChange(false);
    toast({
      title: "Ação removida com sucesso.",
      type: "success",
    });
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (nextOpen) onOpenChange(true);
        else requestClose();
      }}
    >
      <DialogContent ref={contentRef} className="sm:max-w-3xl [&>*]:min-w-0">
        <DialogHeader>
          <DialogTitle className="pr-8 text-base font-bold">
            {!action
              ? "Nova Iniciativa no Plano de Ação"
              : canSave
                ? "Editar Iniciativa no Plano de Ação"
                : "Iniciativa (somente visualização)"}
          </DialogTitle>
          <DialogDescription className="max-sm:sr-only">
            Os indicadores desta iniciativa atualizam automaticamente o
            Dashboard Executivo.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="grid gap-1.5">
            <Label htmlFor="action-area">
              Área Operacional <span className="text-destructive">*</span>
            </Label>
            <Select
              items={areas.map((area) => ({
                value: area.id,
                label: area.name,
              }))}
              value={areaId || null}
              onValueChange={(nextValue) => handleAreaChange(nextValue ?? "")}
            >
              <SelectTrigger
                id="action-area"
                aria-label="Área Operacional"
                aria-invalid={Boolean(errors.areaId)}
                className="w-full"
              >
                <SelectValue placeholder="Selecione…" />
              </SelectTrigger>
              <SelectContent>
                {areas.map((area) => (
                  <SelectItem key={area.id} value={area.id}>
                    {area.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {errors.areaId ? (
              <p className="text-xs text-destructive">{errors.areaId}</p>
            ) : null}
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor="action-process">
              Processo Relacionado <span className="text-destructive">*</span>
            </Label>
            <Select
              items={areaProcesses.map((process) => ({
                value: process.id,
                label: `${process.name} (${statusInfo(process.status, statuses).label})`,
              }))}
              value={processId || null}
              onValueChange={(nextValue) => setProcessId(nextValue ?? "")}
            >
              <SelectTrigger
                id="action-process"
                aria-label="Processo Relacionado"
                aria-invalid={Boolean(errors.processId)}
                className="w-full"
              >
                <SelectValue placeholder="Selecione…" />
              </SelectTrigger>
              <SelectContent>
                {areaProcesses.map((process) => (
                  <SelectItem key={process.id} value={process.id}>
                    {process.name} ({statusInfo(process.status, statuses).label})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {errors.processId ? (
              <p className="text-xs text-destructive">{errors.processId}</p>
            ) : null}
          </div>
        </div>

        <div className="grid gap-1.5">
          <Label htmlFor="action-problem">
            Problema / Oportunidade Identificada{" "}
            <span className="text-destructive">*</span>
          </Label>
          <Textarea
            id="action-problem"
            value={problem}
            onChange={(event) => setProblem(event.target.value)}
            placeholder="Descreva o gargalo, risco ou oportunidade no processo…"
            className="min-h-20"
            aria-invalid={Boolean(errors.problem)}
          />
          {errors.problem ? (
            <p className="text-xs text-destructive">{errors.problem}</p>
          ) : null}
        </div>

        <div className="grid gap-1.5">
          <Label htmlFor="action-plan">
            Ação Proposta (Plano de Execução){" "}
            <span className="text-destructive">*</span>
          </Label>
          <Textarea
            id="action-plan"
            value={actionText}
            onChange={(event) => setActionText(event.target.value)}
            placeholder="Detalhe a ação prática a ser executada…"
            className="min-h-20"
            aria-invalid={Boolean(errors.action)}
          />
          {errors.action ? (
            <p className="text-xs text-destructive">{errors.action}</p>
          ) : null}
        </div>

        <div className="grid grid-cols-2 gap-4 *:min-w-0 sm:grid-cols-3">
          <div className="grid gap-1.5 max-sm:col-span-2">
            <Label htmlFor="action-responsible">
              Responsável <span className="text-destructive">*</span>
            </Label>
            <Input
              id="action-responsible"
              value={responsible}
              onChange={(event) => setResponsible(event.target.value)}
              placeholder="Nome do responsável"
              aria-invalid={Boolean(errors.responsible)}
            />
            {errors.responsible ? (
              <p className="text-xs text-destructive">{errors.responsible}</p>
            ) : null}
          </div>

          <div className={cn("grid gap-1.5", !showDetails && "max-sm:col-span-2")}>
            <Label htmlFor="action-priority">Prioridade</Label>
            <Select
              items={ACTION_PRIORITIES.map((item) => ({
                value: item,
                label: PRIORITY_META[item].label,
              }))}
              value={priority}
              onValueChange={(nextValue) =>
                setPriority((nextValue ?? "media") as ActionPriority)
              }
            >
              <SelectTrigger id="action-priority" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {ACTION_PRIORITIES.map((item) => (
                  <SelectItem key={item} value={item}>
                    {PRIORITY_META[item].label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className={cn("grid gap-1.5", !showDetails && "max-sm:hidden")}>
            <Label htmlFor="action-status">Status de Execução</Label>
            <Select
              items={ACTION_STATUSES.map((item) => ({
                value: item,
                label: ACTION_STATUS_META[item].label,
              }))}
              value={status}
              disabled={allStepsDone}
              onValueChange={(nextValue) =>
                handleStatusChange((nextValue ?? "pendente") as ActionStatus)
              }
            >
              <SelectTrigger id="action-status" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {ACTION_STATUSES.map((item) => (
                  <SelectItem
                    key={item}
                    value={item}
                    // Com etapas em aberto, a ação só conclui por elas.
                    disabled={item === "concluida" && hasSteps && !allStepsDone}
                  >
                    {ACTION_STATUS_META[item].label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4 *:min-w-0 sm:grid-cols-3">
          <div className={cn("grid gap-1.5", !showDetails && "max-sm:hidden")}>
            <Label htmlFor="action-start">Data de Início</Label>
            <DatePicker
              id="action-start"
              value={startDate}
              onValueChange={setStartDate}
            />
          </div>

          <div className={cn("grid gap-1.5", !showDetails && "max-sm:col-span-2")}>
            <Label htmlFor="action-due">Prazo Limite</Label>
            <DatePicker
              id="action-due"
              value={dueDate}
              onValueChange={setDueDate}
              min={startDate}
              aria-invalid={Boolean(errors.dueDate)}
              disabled={dueDateLocked}
              aria-describedby={dueDateLocked ? "action-due-locked" : undefined}
            />
            {dueDateLocked ? (
              <p id="action-due-locked" className="text-xs text-muted-foreground">
                Seu perfil não altera o prazo de ações já cadastradas.
              </p>
            ) : null}
            {errors.dueDate ? (
              <p className="text-xs text-destructive">{errors.dueDate}</p>
            ) : null}
          </div>

          <div
            className={cn(
              "grid gap-1.5 max-sm:col-span-2",
              !showDetails && "max-sm:hidden",
            )}
          >
            <Label htmlFor="action-progress">
              % Concluído ({progress}%)
            </Label>
            <input
              id="action-progress"
              type="range"
              min={0}
              max={100}
              step={5}
              value={progress}
              disabled={hasSteps}
              aria-describedby={hasSteps ? "action-progress-auto" : undefined}
              onChange={(event) =>
                handleProgressChange(Number(event.target.value))
              }
              className="mt-2 h-2 w-full cursor-pointer accent-[#0f172a] disabled:cursor-not-allowed disabled:opacity-60"
            />
            <div className="flex justify-between text-[10px] text-muted-foreground">
              <span>0%</span>
              <span>100%</span>
            </div>
            {hasSteps ? (
              <p id="action-progress-auto" className="text-xs text-muted-foreground">
                Calculado pelas etapas concluídas.
              </p>
            ) : null}
          </div>
        </div>

        {showDetails ? null : (
          <Button
            type="button"
            variant="outline"
            onClick={() => setShowDetails(true)}
            className="gap-1.5 sm:hidden"
          >
            <ChevronDown className="size-4" />
            Mais detalhes: etapas, status, início, notas
          </Button>
        )}

        <div className={cn("min-w-0", !showDetails && "max-sm:hidden")}>
          <ActionStepsField
            steps={steps}
            onChange={handleStepsChange}
            savedIds={new Set(action?.steps.map((step) => step.id))}
            canChangeSaved={permissions.action.updateDueDate}
            readOnly={!canSave}
            minDate={startDate}
            maxDate={dueDate}
            actionResponsible={responsible}
            errors={stepErrors}
          />
        </div>

        <div className={cn("grid gap-1.5", !showDetails && "max-sm:hidden")}>
          <Label htmlFor="action-notes">Observações / Evidências</Label>
          <Textarea
            id="action-notes"
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            placeholder="Registre evidências, links de POP, indicadores alcançados ou bloqueios…"
            className="min-h-20"
          />
        </div>

        <DialogFooter className="flex-row flex-wrap items-center gap-2 sm:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            {action && permissions.action.delete && editableAction ? (
              <Button
                variant="destructive"
                size="sm"
                onClick={() => setConfirmOpen(true)}
                aria-label="Remover ação"
                className="gap-1.5"
              >
                <Trash2 className="size-3.5" />
                <span className="hidden sm:inline">Remover</span>
              </Button>
            ) : null}
          </div>

          <div className="ml-auto flex items-center gap-2">
            <Button variant="outline" onClick={requestClose}>
              Cancelar
            </Button>
            {canSave ? (
              <Button
                onClick={handleSave}
                className="bg-navy text-navy-foreground hover:bg-navy/90"
              >
                {action ? "Salvar Alterações" : "Cadastrar Ação"}
              </Button>
            ) : null}
          </div>
        </DialogFooter>
      </DialogContent>
      {action ? (
        <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
          <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Remover ação?</AlertDialogTitle>
                <AlertDialogDescription>
                  A iniciativa{" "}
                  <strong>{action ? `${action.id} · ${action.problem}` : ""}</strong>{" "}
                  será removida do Plano de Ação. Esta ação não pode ser
                  desfeita.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <div className="flex flex-wrap justify-end gap-2">
                <AlertDialogClose onClick={() => setConfirmOpen(false)}>
                  Cancelar
                </AlertDialogClose>
                <AlertDialogClose
                  onClick={handleRemoveAction}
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
              O que você preencheu nesta ação ainda não foi salvo e será perdido.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="flex flex-wrap justify-end gap-2">
            <AlertDialogClose>Continuar editando</AlertDialogClose>
            <AlertDialogClose
              onClick={() => onOpenChange(false)}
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
