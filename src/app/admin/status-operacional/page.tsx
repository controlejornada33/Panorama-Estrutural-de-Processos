import { SessionGate, SessionHeader } from "@/components/session-gate";
import { CatalogManager } from "../catalog-manager";

export const metadata = { title: "Status operacional" };

export default function AdminStatusPage() {
  return (
    <SessionGate require="admin">
      <div className="flex min-h-screen flex-col bg-background">
        <SessionHeader variant="admin" current="status" />
        <main className="flex-1 bg-background">
          <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-8 sm:px-6">
            <div className="flex flex-col gap-1">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                Administração
              </p>
              <h1 className="text-2xl font-semibold tracking-tight">
                Status operacional
              </h1>
              <p className="max-w-2xl text-sm text-muted-foreground">
                Cadastre os status operacionais exibidos na legenda do Panorama.
                As alterações valem para todos os usuários.
              </p>
            </div>
            <CatalogManager kind="status" />
          </div>
        </main>
      </div>
    </SessionGate>
  );
}
