import { redirect } from "next/navigation";
import { UserPlus } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ASSIGNABLE_ROLES, canRegisterUsers, toAppRole } from "@/lib/permissions";
import { requireUser } from "@/lib/session";
import { RegisterUserPanel } from "./register-user-panel";

export const metadata = { title: "Registrar usuário" };

// Lê a sessão para decidir o acesso; não pode ser pré-renderizada.
export const instant = false;

/**
 * Registro de usuários para perfis com `user:create` que não são admin
 * (ex.: manager). O admin usa /admin. O servidor (hook do Better Auth e API de
 * áreas/processos) revalida perfil e permissões.
 */
export default async function RegisterUserPage() {
  const session = await requireUser();
  const role = toAppRole(session.user.role);
  if (role === "admin") redirect("/admin/novo-usuario");
  if (!canRegisterUsers(role)) redirect("/user/panorama");

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">Registrar usuário</h1>
        <p className="max-w-2xl text-sm text-muted-foreground">
          Crie uma conta, defina o perfil e, para supervisor ou usuário, as áreas
          e processos liberados.
        </p>
      </div>

      <Card className="w-full max-w-xl">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <span className="flex size-7 items-center justify-center rounded-lg bg-muted text-muted-foreground">
              <UserPlus className="size-4" />
            </span>
            Nova conta
          </CardTitle>
          <CardDescription>
            Informe os dados do usuário e defina a senha inicial de acesso.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <RegisterUserPanel allowedRoles={ASSIGNABLE_ROLES[role]} />
        </CardContent>
      </Card>
    </div>
  );
}
