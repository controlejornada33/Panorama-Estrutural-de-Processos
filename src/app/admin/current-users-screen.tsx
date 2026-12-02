"use client";

import { useCurrentSession } from "@/components/session-gate";
import { UsersScreen } from "./users-screen";

/** Tela de usuários com o usuário da sessão atual (vem do `<SessionGate>`). */
export function CurrentUsersScreen() {
  const { user } = useCurrentSession();
  return <UsersScreen currentUserId={user.id} currentRole={user.role} />;
}
