import { SessionGate, SessionHeader } from "@/components/session-gate";
import { CatalogManager } from "../catalog-manager";

export const metadata = { title: "Ícones de suporte" };

export default function AdminDimensionsPage() {
  return (
    <SessionGate require="admin">
      <div className="flex min-h-screen flex-col bg-background">
        <SessionHeader variant="admin" current="dimensions" />
        <main className="flex-1 bg-background">
          <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-8 sm:px-6">
            <div className="flex flex-col gap-1">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                Administração
              </p>
              <h1 className="text-2xl font-semibold tracking-tight">
                Ícones de suporte (dimensões)
              </h1>
              <p className="max-w-2xl text-sm text-muted-foreground">
                Cadastre as dimensões exibidas como ícones nos processos e na
                legenda do Panorama. As alterações valem para todos os usuários.
              </p>
            </div>
            <CatalogManager kind="dimension" />
          </div>
        </main>
      </div>
    </SessionGate>
  );
}
