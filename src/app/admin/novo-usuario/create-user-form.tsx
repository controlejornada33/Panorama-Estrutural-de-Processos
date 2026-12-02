"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { authClient } from "@/lib/auth-client";
import { createUserSchema, fieldErrors } from "@/lib/validation/auth";
import { DEFAULT_ROLE, type AppRole } from "@/lib/permissions";
import {
  EMPTY_SCOPE,
  UserRoleFields,
  hasScope,
  saveUserScope,
  scopeError,
  scopeForRole,
  type UserScope,
} from "../user-role-fields";

type CreateUserFormProps = {
  onSuccess?: () => void;
  onCancel?: () => void;
  /** Perfis que quem está registrando pode atribuir (padrão: todos). */
  allowedRoles?: AppRole[];
  /** Destino após registrar / ao cancelar, quando não há onSuccess/onCancel. */
  returnTo?: string;
};

/**
 * Formulário de registro de usuário (somente admin).
 * A conta é criada pelo plugin `admin()` do Better Auth (`createUser`) com o perfil
 * escolhido; supervisor/usuário recebem em seguida as áreas e processos liberados.
 */
export function CreateUserForm({
  onSuccess,
  onCancel,
  allowedRoles,
  returnTo = "/admin",
}: CreateUserFormProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<AppRole>(DEFAULT_ROLE);
  const [scope, setScope] = useState<UserScope>(EMPTY_SCOPE);
  const [error, setError] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isLoading, setIsLoading] = useState(false);

  async function handleCreate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isLoading) return;
    setError(null);
    setErrors({});

    const parsed = createUserSchema.safeParse({ name, email, password, role });
    const missingScope = scopeError(role, scope);
    if (!parsed.success || missingScope) {
      setErrors({
        ...(parsed.success ? {} : fieldErrors(parsed.error)),
        ...(missingScope ? { scope: missingScope } : {}),
      });
      return;
    }

    setIsLoading(true);
    try {
      const result = await authClient.admin.createUser({
        name: parsed.data.name,
        email: parsed.data.email,
        password: parsed.data.password,
        role: role,
      });

      if (result.error) {
        setError(result.error.message ?? "Não foi possível criar a conta");
        return;
      }

      const createdId = result.data?.user?.id;
      const finalScope = scopeForRole(role, scope);
      if (createdId && hasScope(finalScope)) {
        try {
          await saveUserScope(createdId, finalScope);
        } catch (scopeFailure) {
          setError(
            `Conta criada, mas as áreas e processos liberados não foram salvos: ${
              (scopeFailure as Error).message
            } Edite o usuário para tentar de novo.`,
          );
          await queryClient.invalidateQueries({ queryKey: ["admin-users"] });
          return;
        }
      }

      await queryClient.invalidateQueries({ queryKey: ["admin-users"] });

      if (onSuccess) {
        setName("");
        setEmail("");
        setPassword("");
        setRole(DEFAULT_ROLE);
        setScope(EMPTY_SCOPE);
        setError(null);
        setErrors({});
        onSuccess();
        return;
      }

      router.push(returnTo);
      router.refresh();
    } catch {
      setError("Não foi possível conectar ao servidor. Tente novamente.");
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <form onSubmit={handleCreate} noValidate className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <Label htmlFor="name">Nome</Label>
        <Input
          id="name"
          autoComplete="name"
          placeholder="Nome completo"
          value={name}
          onChange={(event) => setName(event.target.value)}
          aria-invalid={Boolean(errors.name)}
          aria-describedby={errors.name ? "name-error" : undefined}
        />
        {errors.name ? (
          <p id="name-error" className="text-sm text-destructive">
            {errors.name}
          </p>
        ) : null}
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="email">E-mail</Label>
        <Input
          id="email"
          type="email"
          autoComplete="email"
          placeholder="usuario@empresa.com"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          aria-invalid={Boolean(errors.email)}
          aria-describedby={errors.email ? "email-error" : undefined}
        />
        {errors.email ? (
          <p id="email-error" className="text-sm text-destructive">
            {errors.email}
          </p>
        ) : null}
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="password">Senha inicial</Label>
        <Input
          id="password"
          type="password"
          autoComplete="new-password"
          placeholder="Mínimo de 8 caracteres"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          aria-invalid={Boolean(errors.password)}
          aria-describedby={
            errors.password ? "password-error" : "password-hint"
          }
        />
        {errors.password ? (
          <p id="password-error" className="text-sm text-destructive">
            {errors.password}
          </p>
        ) : (
          <p id="password-hint" className="text-xs text-muted-foreground">
            A senha deve ter pelo menos 8 caracteres.
          </p>
        )}
      </div>

      <UserRoleFields
        idPrefix="create-user"
        roles={allowedRoles}
        role={role}
        onRoleChange={setRole}
        scope={scope}
        onScopeChange={setScope}
        error={errors.scope}
      />

      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}

      <div className="flex flex-wrap items-center gap-2">
        <Button type="submit" disabled={isLoading}>
          {isLoading ? "Registrando..." : "Registrar usuário"}
        </Button>
        {onCancel ? (
          <Button type="button" variant="outline" onClick={onCancel}>
            Cancelar
          </Button>
        ) : (
          <Link
            href={returnTo}
            className={buttonVariants({ variant: "outline" })}
          >
            Cancelar
          </Link>
        )}
      </div>
    </form>
  );
}
