import { AppHeader } from "@/components/app-header";
import { getSession } from "@/lib/session";
import type { ReactNode } from "react";

// O layout lê a sessão para montar o menu da conta.
export const instant = false;

export default async function UserLayout({ children }: { children: ReactNode }) {
  const session = await getSession();

  return (
    <div className="min-h-screen font-sans">
      <AppHeader
        user={
          session?.user
            ? {
                name: session.user.name,
                email: session.user.email,
                role: session.user.role,
              }
            : null
        }
      />
      <main className="mx-auto max-w-[1500px] px-4 py-6 sm:px-6">
        {children}
      </main>
    </div>
  );
}
