import "server-only";

import { cache } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";

/**
 * Lê a sessão no servidor com deduplicação por renderização RSC.
 * Layout não deve ser a única camada que decide proteger a rota.
 */
export const getSession = cache(async () => {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  return session;
});

/**
 * Protege rotas de usuário autenticado (admin também pode acessar).
 */
export async function requireUser() {
  const session = await getSession();

  if (!session?.user) {
    redirect("/sign-in");
  }

  return session;
}
