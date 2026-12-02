import { redirect } from "next/navigation";
import { canRegisterUsers, toAppRole } from "@/lib/permissions";
import { requireUser } from "@/lib/session";
import { UsersScreen } from "@/app/admin/users-screen";

export const metadata = { title: "Usuários" };

// Lê a sessão para decidir o acesso; não pode ser pré-renderizada.
export const instant = false;

/**
 * Tela de usuários para perfis com `user:create` que não são admin (ex.:
 * manager): mesma lista do /admin, com todas as contas visíveis, mas o registro
 * só oferece perfis não-admin e não há edição nem troca de senha. O servidor
 * (hook do Better Auth e APIs de usuários/escopo) revalida perfil e permissões.
 */
export default async function UsersPage() {
  const session = await requireUser();
  const role = toAppRole(session.user.role);
  if (role === "admin") redirect("/admin");
  if (!canRegisterUsers(role)) redirect("/user/panorama");

  return <UsersScreen currentUserId={session.user.id} currentRole={session.user.role} />;
}
