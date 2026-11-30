"use client";

import { useRouter } from "next/navigation";
import { useToast } from "@/components/ui/toast";
import type { AppRole } from "@/lib/permissions";
import { CreateUserForm } from "@/app/admin/novo-usuario/create-user-form";

/** Formulário de registro para quem não é admin (ex.: manager). */
export function RegisterUserPanel({ allowedRoles }: { allowedRoles: AppRole[] }) {
  const router = useRouter();
  const { toast } = useToast();

  return (
    <CreateUserForm
      allowedRoles={allowedRoles}
      // Mantém a tela aberta e limpa o formulário para registrar outro.
      onSuccess={() =>
        toast({
          title: "Usuário registrado com sucesso.",
          description: "A conta já pode entrar com o e-mail e a senha definidos.",
          type: "success",
        })
      }
      onCancel={() => router.push("/user/panorama")}
    />
  );
}
