"use client";

import { useRef, useState, type FormEvent } from "react";
import { CalendarRange, Pencil, Plus, Trash2 } from "lucide-react";
import {
  AlertDialog,
  AlertDialogClose,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/components/ui/toast";
import { pluralize } from "@/lib/panorama/format";
import { uid } from "@/lib/panorama/store";
import { isShiftNameTaken, type WorkShift, type WorkShiftInput } from "@/lib/panorama/headcount";

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Tente novamente.";
}

/** Cadastro das escalas: lista, criação, edição e exclusão na mesma janela. */
export function ShiftsDialog({
  open,
  onOpenChange,
  shifts,
  peopleByShift,
  onSave,
  onRemove,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  shifts: WorkShift[];
  peopleByShift: Record<string, number>;
  onSave: (input: WorkShiftInput & { id?: string }, id?: string) => Promise<void>;
  onRemove: (id: string) => Promise<void>;
}) {
  const { toast } = useToast();
  const [editing, setEditing] = useState<WorkShift | null>(null);
  const [deleting, setDeleting] = useState<WorkShift | null>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [error, setError] = useState<string | null>(null);
  // Só erros de nome (vazio/duplicado) marcam o campo como inválido.
  const [nameInvalid, setNameInvalid] = useState(false);
  const nameInputRef = useRef<HTMLInputElement>(null);
  const [saving, setSaving] = useState(false);
  // ID da escala em criação: tentar de novo após uma falha não cria outra.
  const [draftId, setDraftId] = useState(() => uid("shift"));

  function startForm(shift: WorkShift | null) {
    setEditing(shift);
    setDraftId(uid("shift"));
    setName(shift?.name ?? "");
    setDescription(shift?.description ?? "");
    setError(null);
    setNameInvalid(false);
  }

  /** Lápis: abre a edição no formulário de baixo e leva o foco até ele. */
  function startEditing(shift: WorkShift) {
    startForm(shift);
    requestAnimationFrame(() => {
      const input = nameInputRef.current;
      if (!input) return;
      const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      input.scrollIntoView({ block: "nearest", behavior: reduceMotion ? "auto" : "smooth" });
      input.focus({ preventScroll: true });
    });
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (saving) return;
    const input = { name: name.trim(), description: description.trim() };
    if (!input.name) {
      setNameInvalid(true);
      return setError("Informe o nome da escala.");
    }
    if (isShiftNameTaken(shifts, input.name, editing?.id)) {
      setNameInvalid(true);
      return setError(`Já existe uma escala chamada "${input.name}".`);
    }
    setSaving(true);
    try {
      await onSave(editing ? input : { ...input, id: draftId }, editing?.id);
      toast({
        title: `Escala "${input.name}" ${editing ? "atualizada" : "criada"}.`,
        type: "success",
      });
      startForm(null);
    } catch (reason) {
      setNameInvalid(false);
      setError(errorMessage(reason));
    } finally {
      setSaving(false);
    }
  }

  async function confirmDelete() {
    if (!deleting) return;
    const shift = deleting;
    setDeleting(null);
    try {
      await onRemove(shift.id);
      if (editing?.id === shift.id) startForm(null);
      toast({ title: `Escala "${shift.name}" excluída.`, type: "success" });
    } catch (reason) {
      toast({ title: "Escala não excluída", description: errorMessage(reason), type: "error" });
    }
  }

  const deletingPeople = deleting ? (peopleByShift[deleting.id] ?? 0) : 0;

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        // Fechar não descarta o rascunho de uma escala nova; só sai do modo de
        // edição (os valores vêm da escala salva) e limpa o erro.
        if (!next) {
          if (editing) startForm(null);
          else {
            setError(null);
            setNameInvalid(false);
          }
        }
        onOpenChange(next);
      }}
    >
      <DialogContent className="sm:max-w-lg [&>*]:min-w-0">
        <DialogHeader>
          <DialogTitle className="text-base font-bold">Escalas</DialogTitle>
          <DialogDescription>
            Depois de criar, vincule a escala aos processos que a usam, na tabela.
          </DialogDescription>
        </DialogHeader>

        {shifts.length > 0 ? (
          <ul className="flex flex-col gap-1 rounded-lg bg-muted/40 p-1.5">
            {shifts.map((shift) => {
              const people = peopleByShift[shift.id] ?? 0;
              return (
                <li
                  key={shift.id}
                  className="flex items-center gap-2 rounded-md bg-card px-2 py-1.5 ring-1 ring-foreground/5"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{shift.name}</p>
                    {shift.description ? (
                      <p className="truncate text-xs text-muted-foreground">
                        {shift.description}
                      </p>
                    ) : null}
                  </div>
                  <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                    {people} {pluralize(people, "pessoa", "pessoas")}
                  </span>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    className="max-sm:size-11"
                    aria-label={`Editar escala ${shift.name}`}
                    onClick={() => startEditing(shift)}
                  >
                    <Pencil className="size-3.5" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Excluir escala ${shift.name}`}
                    onClick={() => setDeleting(shift)}
                    className="text-destructive hover:bg-destructive/10 hover:text-destructive max-sm:size-11"
                  >
                    <Trash2 className="size-3.5" />
                  </Button>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="flex items-center gap-2 rounded-lg border border-dashed border-border px-3 py-4 text-sm text-muted-foreground">
            <CalendarRange className="size-4 shrink-0" />
            Nenhuma escala cadastrada ainda.
          </p>
        )}

        <form
          noValidate
          onSubmit={handleSubmit}
          className="grid gap-3 border-t border-border pt-4"
        >
          <h3 className="text-sm font-bold">
            {editing ? `Editar escala ${editing.name}` : "Nova escala"}
          </h3>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="grid content-start gap-1.5">
              <Label htmlFor="shift-name">
                Nome <span className="text-destructive">*</span>
              </Label>
              <Input
                id="shift-name"
                ref={nameInputRef}
                value={name}
                maxLength={60}
                onChange={(event) => {
                  setName(event.target.value);
                  setError(null);
                  setNameInvalid(false);
                }}
                placeholder="Ex.: 12x36 noite"
                aria-invalid={nameInvalid || undefined}
                aria-describedby={error && nameInvalid ? "shift-form-error" : undefined}
              />
            </div>
            <div className="grid content-start gap-1.5">
              <Label htmlFor="shift-description">Horário ou observação</Label>
              <Input
                id="shift-description"
                value={description}
                maxLength={200}
                onChange={(event) => setDescription(event.target.value)}
                placeholder="Ex.: 19h às 7h"
              />
            </div>
          </div>
          {error ? (
            <p
              id="shift-form-error"
              role="alert"
              className="rounded-md border border-destructive/30 bg-destructive/5 px-2.5 py-2 text-xs text-destructive"
            >
              {error}
            </p>
          ) : null}
          <div className="flex flex-wrap justify-end gap-2">
            {editing ? (
              <Button type="button" variant="outline" onClick={() => startForm(null)}>
                Cancelar edição
              </Button>
            ) : null}
            <Button
              type="submit"
              disabled={saving}
              className="gap-1.5 bg-navy text-navy-foreground hover:bg-navy/90"
            >
              {editing ? null : <Plus className="size-4" />}
              {editing ? "Salvar alterações" : "Criar escala"}
            </Button>
          </div>
        </form>
      </DialogContent>

      <AlertDialog
        open={deleting !== null}
        onOpenChange={(next) => {
          if (!next) setDeleting(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir a escala {deleting?.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              {deletingPeople > 0
                ? `${deletingPeople} ${pluralize(deletingPeople, "pessoa lançada", "pessoas lançadas")} nesta escala ${pluralize(deletingPeople, "sai", "saem")} do quadro dos processos. `
                : "Não há pessoas lançadas nesta escala. "}
              Esta ação não pode ser desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="flex flex-wrap justify-end gap-2">
            <AlertDialogClose>Cancelar</AlertDialogClose>
            <AlertDialogClose
              onClick={confirmDelete}
              render={<Button variant="destructive" />}
            >
              Excluir escala
            </AlertDialogClose>
          </div>
        </AlertDialogContent>
      </AlertDialog>
    </Dialog>
  );
}
