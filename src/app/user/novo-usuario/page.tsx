import { SessionGate } from "@/components/session-gate";
import { CurrentUsersScreen } from "@/app/admin/current-users-screen";

export const metadata = { title: "Usuários" };

/**
 * Tela de usuários para perfis com `user:create` que não são admin (ex.:
 * manager): mesma lista do /admin, restrita às contas que ele pode ver e editar
 * (`MANAGEABLE_ROLES`, inclui registrar managers); senha e status só para `SUBORDINATE_ROLES` (e a própria senha). O servidor
 * (hook do Better Auth e APIs de usuários/escopo) revalida perfil e permissões.
 */
export default function UsersPage() {
  return (
    <SessionGate require="register-users">
      <CurrentUsersScreen />
    </SessionGate>
  );
}
