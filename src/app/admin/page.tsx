import { SessionGate, SessionHeader } from "@/components/session-gate";
import { CurrentUsersScreen } from "./current-users-screen";

export const metadata = { title: "Usuários" };

export default function AdminPage() {
  return (
    <SessionGate require="admin">
      <div className="flex min-h-screen flex-col bg-background">
        <SessionHeader variant="admin" current="admin" />
        <main className="flex-1 bg-background px-4 py-8 sm:px-6">
          <CurrentUsersScreen />
        </main>
      </div>
    </SessionGate>
  );
}
