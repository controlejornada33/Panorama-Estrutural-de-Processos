import { AppHeader } from "@/components/app-header";
import { requireAdmin } from "@/lib/admin";
import { UsersScreen } from "./users-screen";

export const metadata = { title: "Usuários" };

// A página lê a sessão do usuário; com Cache Components ela não pode ser pré-renderizada.
export const instant = false;

export default async function AdminPage() {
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
        current="admin"
      />
      <UsersScreen adminId={session.user.id} />
    </div>
  );
}
