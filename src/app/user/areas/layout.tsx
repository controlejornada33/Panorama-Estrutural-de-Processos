import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { panoramaPermissions } from "@/lib/permissions";
import { requireUser } from "@/lib/session";

// Lê a sessão para decidir o acesso; não pode ser pré-renderizado.
export const instant = false;

/** Cadastro de áreas: somente perfis com permissão de gerenciar áreas. */
export default async function AreasLayout({ children }: { children: ReactNode }) {
  const session = await requireUser();
  if (!panoramaPermissions(session.user.role).area.create) {
    redirect("/user/panorama");
  }
  return children;
}
