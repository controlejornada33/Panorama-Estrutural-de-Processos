"use client";

import { useState, type FormEvent } from "react";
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
  const [saving, setSaving] = useState(false);
  // ID da escala em criação: tentar de novo após uma falha não cria outra.
  const [draftId, setDraftId] = useState(() => uid("shift"));

  function startForm(shift: WorkShift | null) {
    setEditing(shift);
    setDraftId(uid("shift"));
    setName(shift?.name ?? "");
    setDescription(shift?.description ?? "");
    setError(null);
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (saving) return;
    const input = { name: name.trim(), description: description.trim() };
    if (!input.name) return setError("Informe o nome da escala.");
    if (isShiftNameTaken(shifts, input.name, editing?.id)) {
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
        if (!next) startForm(null);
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
                    aria-label={`Editar escala ${shift.name}`}
                    onClick={() => startForm(shift)}
                  >
                    <Pencil className="size-3.5" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Excluir escala ${shift.name}`}
                    onClick={() => setDeleting(shift)}
                    className="text-destructive hover:bg-destructive/10 hover:text-destructive"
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
                value={name}
                maxLength={60}
                onChange={(event) => {
                  setName(event.target.value);
                  setError(null);
                }}
                placeholder="Ex.: 12x36 noite"
                aria-invalid={Boolean(error)}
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
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Excluir escala
            </AlertDialogClose>
          </div>
        </AlertDialogContent>
      </AlertDialog>
    </Dialog>
  );
}
