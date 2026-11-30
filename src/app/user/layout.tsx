import { AppHeader } from "@/components/app-header";
import { ToastProvider } from "@/components/ui/toast";
import { PanoramaProvider } from "@/lib/panorama/store";
import { requireUser } from "@/lib/session";
import type { ReactNode } from "react";

// O layout lê a sessão para montar o menu da conta e proteger a área.
export const instant = false;

export default async function UserLayout({ children }: { children: ReactNode }) {
  const session = await requireUser();

  return (
    <ToastProvider>
      <PanoramaProvider role={session.user.role}>
        <div className="min-h-screen font-sans">
          <AppHeader
            user={{
              name: session.user.name,
              email: session.user.email,
              role: session.user.role,
            }}
          />
          <main className="mx-auto max-w-375 px-4 py-6 sm:px-6">
            {children}
          </main>
        </div>
      </PanoramaProvider>
    </ToastProvider>
  );
}
