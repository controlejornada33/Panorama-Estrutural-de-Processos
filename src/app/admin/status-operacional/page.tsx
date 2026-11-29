import { AppHeader } from "@/components/app-header";
import { requireAdmin } from "@/lib/admin";
import { CatalogManager } from "../catalog-manager";

export const metadata = { title: "Status operacional" };

// A página lê a sessão do usuário; com Cache Components ela não pode ser pré-renderizada.
export const instant = false;

export default async function AdminStatusPage() {
  const session = await requireAdmin();

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <AppHeader
        user={{
          name: session.user.name,
          email: session.user.email,
          role: session.user.role,
        }}
        variant="admin"
        current="status"
      />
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
  );
}
