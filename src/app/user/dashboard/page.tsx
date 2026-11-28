
import { requireUser } from "@/lib/session";

export const metadata = { title: "Dashboard" };
export const instant = false;

export default async function DashboardPage() {
  const session = await requireUser();

  return (
    <div className="flex flex-1 flex-col gap-4">
      <h1 className="text-2xl font-bold tracking-tight">Dashboard</h1>
      <p className="text-muted-foreground">
        Esta é a página de dashboard. Aqui você pode ver uma visão geral do
        sistema.
      </p>
      <p className="text-sm text-muted-foreground">
        Logado como {session.user.name} ({session.user.email}).
      </p>
    </div>
  );
}
