import type { ReactNode } from "react";
import { SessionGate } from "@/components/session-gate";

/** Cadastro de áreas: somente perfis com permissão de gerenciar áreas. */
export default function AreasLayout({ children }: { children: ReactNode }) {
  return <SessionGate require="areas">{children}</SessionGate>;
}
