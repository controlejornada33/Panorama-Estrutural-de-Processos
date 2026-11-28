import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";

/**
 * Garante sessão e permissão de administrador.
 * Usuários autenticados com outro perfil vão para a rota de usuário.
 */
export async function requireAdmin() {
  const session = await getSession();

  if (!session?.user) {
    redirect("/sign-in");
  }

  if (session.user.role !== "admin") {
    redirect("/user/dashboard");
  }

  return session;
}
