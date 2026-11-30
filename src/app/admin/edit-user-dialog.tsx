"use client";

import { useState } from "react";
import { Pencil } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { authClient } from "@/lib/auth-client";
import { fieldErrors, updateUserSchema } from "@/lib/validation/auth";

type EditUserDialogUser = {
  id: string;
  name: string;
  email: string;
  role?: string | null;
};

/**
 * Botão que abre um dialog para o admin editar dados básicos do usuário.
 * A alteração é feita pelo plugin `admin()` do Better Auth (`updateUser`).
 * Senha permanece no dialog separado `ChangePasswordDialog`.
 */
export function EditUserDialog({
  user,
  onSuccess,
}: {
  user: EditUserDialogUser;
  onSuccess?: (message: string) => void;
}) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(user.name);
  const [email, setEmail] = useState(user.email);
  const [role, setRole] = useState(user.role === "admin" ? "admin" : "user");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const fieldId = `edit-${user.id}`;

  function resetForm() {
    setName(user.name);
    setEmail(user.email);
    setRole(user.role === "admin" ? "admin" : "user");
    setErrors({});
    setFormError(null);
  }

  function handleOpenChange(nextOpen: boolean) {
    setOpen(nextOpen);
    if (nextOpen) resetForm();
    else resetForm();
  }

  async function handleUpdateUser(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    setErrors({});

    const parsed = updateUserSchema.safeParse({ name, email, role });
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error));
      return;
    }

    setIsSaving(true);
    try {
      const result = await authClient.admin.updateUser({
        userId: user.id,
        data: {
          name: parsed.data.name,
          email: parsed.data.email.toLowerCase(),
          role: parsed.data.role,
        },
      });

      if (result.error) {
        setFormError(result.error.message ?? "Não foi possível editar usuário");
        return;
      }

      await queryClient.invalidateQueries({ queryKey: ["admin-users"] });

      resetForm();
      setOpen(false);
      onSuccess?.(`Usuário ${parsed.data.email.toLowerCase()} atualizado.`);
    } catch {
      setFormError("Não foi possível conectar ao servidor. Tente novamente.");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => handleOpenChange(true)}
        aria-haspopup="dialog"
      >
        <Pencil data-icon="inline-start" />
        Editar
      </Button>

      <Dialog open={open} onOpenChange={handleOpenChange}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Editar usuário</DialogTitle>
            <DialogDescription>
              Atualize nome, e-mail e perfil de {user.name}. Para senha, use
              Alterar senha.
            </DialogDescription>
          </DialogHeader>

          <form
            onSubmit={handleUpdateUser}
            noValidate
            className="flex flex-col gap-4"
          >
            <div className="flex flex-col gap-2">
              <Label htmlFor={`${fieldId}-name`}>Nome</Label>
              <Input
                id={`${fieldId}-name`}
                autoComplete="name"
                autoFocus
                value={name}
                onChange={(event) => setName(event.target.value)}
                aria-invalid={Boolean(errors.name)}
                aria-describedby={errors.name ? `${fieldId}-name-error` : undefined}
              />
              {errors.name ? (
                <p
                  id={`${fieldId}-name-error`}
                  className="text-sm text-destructive"
                >
                  {errors.name}
                </p>
              ) : null}
            </div>

            <div className="flex flex-col gap-2">
              <Label htmlFor={`${fieldId}-email`}>E-mail</Label>
              <Input
                id={`${fieldId}-email`}
                type="email"
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                aria-invalid={Boolean(errors.email)}
                aria-describedby={
                  errors.email ? `${fieldId}-email-error` : undefined
                }
              />
              {errors.email ? (
                <p
                  id={`${fieldId}-email-error`}
                  className="text-sm text-destructive"
                >
                  {errors.email}
                </p>
              ) : null}
            </div>

            <div className="flex flex-col gap-2">
              <Label htmlFor={`${fieldId}-role`}>Perfil</Label>
              <select
                id={`${fieldId}-role`}
                value={role}
                onChange={(event) => setRole(event.target.value)}
                className="h-9 rounded-md border border-input bg-background px-3 py-1 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
                aria-invalid={Boolean(errors.role)}
                aria-describedby={
                  errors.role ? `${fieldId}-role-error` : undefined
                }
              >
                <option value="user">Usuário</option>
                <option value="admin">Admin</option>
              </select>
              {errors.role ? (
                <p
                  id={`${fieldId}-role-error`}
                  className="text-sm text-destructive"
                >
                  {errors.role}
                </p>
              ) : null}
            </div>

            {formError ? (
              <p role="alert" className="text-sm text-destructive">
                {formError}
              </p>
            ) : null}

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => handleOpenChange(false)}
                disabled={isSaving}
              >
                Cancelar
              </Button>
              <Button type="submit" disabled={isSaving}>
                {isSaving ? "Salvando..." : "Salvar alterações"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
