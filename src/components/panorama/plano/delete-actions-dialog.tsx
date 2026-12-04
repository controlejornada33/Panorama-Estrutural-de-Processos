"use client";

import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import type { Action } from "@/lib/panorama/types";

/** Pedido de exclusão: o que pode ser excluído e o que é só de visualização. */
export type DeleteRequest = { deletable: Action[]; blocked: Action[] };

const MAX_LISTED_IDS = 5;

/** "A-001, A-002, A-003, A-004, A-005 e mais 3". */
function listIds(actions: Action[]) {
  const ids = actions.slice(0, MAX_LISTED_IDS).map((action) => action.id);
  const rest = actions.length - ids.length;
  return rest > 0 ? `${ids.join(", ")} e mais ${rest}` : ids.join(", ");
}

/** Confirmação de exclusão de uma ou várias ações (com desfazer depois). */
export function DeleteActionsDialog({
  request,
  onOpenChange,
  onConfirm,
}: {
  request: DeleteRequest | null;
  onOpenChange: (open: boolean) => void;
  onConfirm: (actions: Action[]) => void;
}) {
  const deletable = request?.deletable ?? [];
  const blocked = request?.blocked ?? [];
  const total = deletable.length + blocked.length;
  const single = deletable.length === 1 && blocked.length === 0;

  return (
    <AlertDialog open={request !== null} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {deletable.length === 0
              ? "Nenhuma ação pode ser excluída"
              : single
                ? "Excluir ação?"
                : `Excluir ${deletable.length} ações?`}
          </AlertDialogTitle>
          <AlertDialogDescription render={<div />}>
            {deletable.length === 0 ? (
              <p>
                {total === 1
                  ? "A ação selecionada é de um processo que você só pode visualizar."
                  : `As ${total} ações selecionadas são de processos que você só pode visualizar.`}
              </p>
            ) : single ? (
              <p>
                A ação <strong>{deletable[0].id}</strong> sai do plano:{" "}
                <span className="line-clamp-2 font-medium text-foreground">
                  {deletable[0].action}
                </span>
              </p>
            ) : (
              <p>
                {blocked.length > 0 ? (
                  <>
                    <strong className="text-foreground">
                      {deletable.length} de {total}
                    </strong>{" "}
                    podem ser excluídas;{" "}
                    {blocked.length === 1
                      ? "1 é de processo só de visualização e fica no plano."
                      : `${blocked.length} são de processos só de visualização e ficam no plano.`}{" "}
                  </>
                ) : null}
                Saem do plano:{" "}
                <strong className="text-foreground tabular-nums">
                  {listIds(deletable)}
                </strong>
                .
              </p>
            )}
            {deletable.length > 0 ? (
              <p className="mt-2">Você pode desfazer logo depois de excluir.</p>
            ) : null}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <div className="flex flex-wrap justify-end gap-2">
          {deletable.length === 0 ? (
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Entendi
            </Button>
          ) : (
            <>
              <Button variant="outline" onClick={() => onOpenChange(false)}>
                Cancelar
              </Button>
              <Button
                variant="destructive"
                onClick={() => {
                  onConfirm(deletable);
                  onOpenChange(false);
                }}
              >
                {single ? "Excluir" : `Excluir ${deletable.length}`}
              </Button>
            </>
          )}
        </div>
      </AlertDialogContent>
    </AlertDialog>
  );
}
