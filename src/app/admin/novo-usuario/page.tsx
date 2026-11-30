import Link from "next/link";
import { ArrowLeft, UserPlus } from "lucide-react";
import { AppHeader } from "@/components/app-header";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { requireAdmin } from "@/lib/admin";
import { CreateUserForm } from "./create-user-form";

export const metadata = { title: "Registrar usuário" };

// A página lê a sessão do usuário; com Cache Components ela não pode ser pré-renderizada.
export const instant = false;

export default async function AdminCreateUserPage() {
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
      <main className="flex-1 bg-background">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-8 sm:px-6">
          <div className="flex flex-col gap-3">
            <Link
              href="/admin"
              className="inline-flex w-fit items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
            >
              <ArrowLeft className="size-4" />
              Voltar para usuários
            </Link>
            <div className="flex flex-col gap-1">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                Administração
              </p>
              <h1 className="text-2xl font-semibold tracking-tight">
                Registrar usuário
              </h1>
              <p className="max-w-2xl text-sm text-muted-foreground">
                Crie uma nova conta e defina o perfil de acesso. Supervisores
                e usuários são vinculados às áreas e processos que podem acessar.
              </p>
            </div>
          </div>

          <Card className="w-full max-w-xl">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <span className="flex size-7 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                  <UserPlus className="size-4" />
                </span>
                Nova conta
              </CardTitle>
              <CardDescription>
                Informe os dados do usuário e defina a senha inicial de acesso.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <CreateUserForm />
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}
