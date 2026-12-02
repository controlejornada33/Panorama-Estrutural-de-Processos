"use client";

import { useState } from "react";
import { Pencil } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { authClient } from "@/lib/auth-client";
import { fieldErrors, updateUserSchema } from "@/lib/validation/auth";
import { toAppRole, type AppRole } from "@/lib/permissions";
import {
  EMPTY_SCOPE,
  UserRoleFields,
  fetchUserScope,
  saveUserScope,
  scopeError,
  scopeForRole,
  type UserScope,
} from "./user-role-fields";

type EditUserDialogUser = {
  id: string;
  name: string;
  email: string;
  role?: string | null;
};

/**
 * Botão que abre uma sheet lateral (igual a "Registrar usuário") para editar
 * dados, perfil e áreas/processos liberados do usuário (admin ou manager).
 * A alteração é feita pelo plugin `admin()` do Better Auth (`updateUser`).
 * Senha permanece no dialog separado `ChangePasswordDialog`.
 */
export function EditUserDialog({
  user,
  onSuccess,
  roles,
}: {
  user: EditUserDialogUser;
  onSuccess?: (message: string) => void;
  /** Perfis que quem está editando pode atribuir (padrão: todos). */
  roles?: AppRole[];
}) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(user.name);
  const [email, setEmail] = useState(user.email);
  const [role, setRole] = useState<AppRole>(toAppRole(user.role));
  const [scope, setScope] = useState<UserScope>(EMPTY_SCOPE);
  const [scopeLoading, setScopeLoading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const fieldId = `edit-${user.id}`;

  function resetForm() {
    setName(user.name);
    setEmail(user.email);
    setRole(toAppRole(user.role));
    setScope(EMPTY_SCOPE);
    setErrors({});
    setFormError(null);
  }

  async function loadScope() {
    setScopeLoading(true);
    try {
      setScope(await fetchUserScope(user.id));
    } catch (failure) {
      setFormError((failure as Error).message);
    } finally {
      setScopeLoading(false);
    }
  }

  function handleOpenChange(nextOpen: boolean) {
    setOpen(nextOpen);
    resetForm();
    if (nextOpen) void loadScope();
  }

  async function handleUpdateUser(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    setErrors({});

    const parsed = updateUserSchema.safeParse({ name, email, role });
    const missingScope = scopeError(role, scope);
    if (!parsed.success || missingScope) {
      setErrors({
        ...(parsed.success ? {} : fieldErrors(parsed.error)),
        ...(missingScope ? { scope: missingScope } : {}),
      });
      return;
    }

    setIsSaving(true);
    try {
      const result = await authClient.admin.updateUser({
        userId: user.id,
        data: {
          name: parsed.data.name,
          email: parsed.data.email.toLowerCase(),
          role,
        },
      });

      if (result.error) {
        setFormError(result.error.message ?? "Não foi possível editar usuário");
        return;
      }

      // Áreas/processos liberados (vazio para perfis com acesso total).
      await saveUserScope(user.id, scopeForRole(role, scope));

      await queryClient.invalidateQueries({ queryKey: ["admin-users"] });

      resetForm();
      setOpen(false);
      onSuccess?.(`Usuário ${parsed.data.email.toLowerCase()} atualizado.`);
    } catch (failure) {
      setFormError(
        failure instanceof Error && failure.message
          ? failure.message
          : "Não foi possível conectar ao servidor. Tente novamente.",
      );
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

      <Sheet open={open} onOpenChange={handleOpenChange}>
        <SheetContent side="right" className="w-full gap-0 sm:max-w-lg">
          <SheetHeader className="border-b">
            <SheetTitle>Editar usuário</SheetTitle>
            <SheetDescription>
              Atualize nome, e-mail, perfil e áreas/processos liberados de{" "}
              {user.name}. Para senha, use Alterar senha.
            </SheetDescription>
          </SheetHeader>

          <form
            onSubmit={handleUpdateUser}
            noValidate
            className="flex min-h-0 flex-1 flex-col"
          >
            {/* Só o corpo rola; cabeçalho e botões ficam fixos. */}
            <div className="flex flex-1 flex-col gap-4 overflow-y-auto p-4">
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

              <UserRoleFields
                idPrefix={fieldId}
                roles={roles}
                role={role}
                onRoleChange={setRole}
                scope={scope}
                onScopeChange={setScope}
                error={errors.scope ?? errors.role}
                disabled={scopeLoading}
              />

              {formError ? (
                <p role="alert" className="text-sm text-destructive">
                  {formError}
                </p>
              ) : null}
            </div>

            <SheetFooter className="mt-0 flex-row justify-end border-t">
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
            </SheetFooter>
          </form>
        </SheetContent>
      </Sheet>
    </>
  );
}
