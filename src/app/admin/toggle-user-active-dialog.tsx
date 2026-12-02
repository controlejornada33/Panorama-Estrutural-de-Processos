"use client";

import { useState } from "react";
import { UserCheck, UserX } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { authClient } from "@/lib/auth-client";

/**
 * Botão que ativa/desativa uma conta, com confirmação.
 * Usa o ban do plugin `admin()` do Better Auth: desativar encerra as sessões e
 * bloqueia o login; os dados e acessos da conta são mantidos.
 */
export function ToggleUserActiveDialog({
  user,
  onSuccess,
}: {
  user: { id: string; name: string; email: string; banned: boolean };
  onSuccess?: (message: string) => void;
}) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  // Fixado ao abrir: o tempo real pode atualizar a lista com o dialog aberto.
  const [activate, setActivate] = useState(user.banned);
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  function handleOpen() {
    setActivate(user.banned);
    setError(null);
    setOpen(true);
  }

  async function handleConfirm() {
    setError(null);
    setIsSaving(true);
    try {
      const result = activate
        ? await authClient.admin.unbanUser({ userId: user.id })
        : await authClient.admin.banUser({
            userId: user.id,
            banReason: "Conta desativada",
          });
      if (result.error) {
        setError(
          result.error.message ??
            `Não foi possível ${activate ? "ativar" : "desativar"} a conta`,
        );
        return;
      }
      await queryClient.invalidateQueries({ queryKey: ["admin-users"] });
      setOpen(false);
      onSuccess?.(`Conta ${user.email} ${activate ? "ativada" : "desativada"}.`);
    } catch {
      setError("Não foi possível conectar ao servidor. Tente novamente.");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={handleOpen}
        aria-haspopup="dialog"
      >
        {user.banned ? (
          <UserCheck data-icon="inline-start" />
        ) : (
          <UserX data-icon="inline-start" />
        )}
        {user.banned ? "Ativar" : "Desativar"}
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{activate ? "Ativar usuário?" : "Desativar usuário?"}</DialogTitle>
            <DialogDescription>
              {activate
                ? `${user.name} (${user.email}) poderá entrar novamente, com o mesmo perfil e acessos.`
                : `${user.name} (${user.email}) perderá o acesso e não poderá entrar até ser ativado novamente. Os dados da conta são mantidos.`}
            </DialogDescription>
          </DialogHeader>
          {error ? (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          ) : null}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
              disabled={isSaving}
            >
              Cancelar
            </Button>
            <Button
              type="button"
              variant={activate ? "default" : "destructive"}
              onClick={() => void handleConfirm()}
              disabled={isSaving}
            >
              {isSaving ? "Salvando..." : activate ? "Ativar" : "Desativar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
