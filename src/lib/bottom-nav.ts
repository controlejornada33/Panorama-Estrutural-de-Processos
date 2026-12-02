"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useSyncExternalStore,
  type RefObject,
} from "react";
import { flushSync } from "react-dom";

/*
  A barra de abas do rodapé (AppHeader) fica sempre por cima dos modais, então
  continua tocável com um modal aberto. Este módulo liga os dois lados:
  - os modais (ui/dialog, ui/alert-dialog, ui/sheet) se registram ao abrir;
  - a barra pede para fechá-los antes de navegar, passando pelo `onOpenChange`
    de cada um — é ali que vive a confirmação de "Descartar alterações?".
*/

type ModalActions = { close: () => void; unmount: () => void };
type ModalActionsRef = RefObject<ModalActions | null>;

/** Modais montados, do mais antigo (embaixo) ao mais recente (em cima). */
const mountedModals = new Map<HTMLElement, ModalActionsRef>();

export const ModalActionsContext = createContext<ModalActionsRef | null>(null);

/** Ref de ações do Root do modal; use a informada por quem chama, se houver. */
export function useModalActionsRef(actionsRef?: ModalActionsRef) {
  const ownRef = useRef<ModalActions | null>(null);
  return actionsRef ?? ownRef;
}

/** Ref do Popup: registra o modal enquanto ele estiver na tela. */
export function useModalPopupRef() {
  const actionsRef = useContext(ModalActionsContext);
  return useCallback(
    (popup: HTMLElement | null) => {
      if (!popup || !actionsRef) return;
      mountedModals.set(popup, actionsRef);
      return () => {
        mountedModals.delete(popup);
      };
    },
    [actionsRef],
  );
}

/**
 * Fecha os modais abertos, de cima para baixo. Devolve `false` se algum se
 * recusou a fechar (ex.: pediu confirmação por ter alterações não salvas).
 */
export function closeOpenModals() {
  for (const [popup, actionsRef] of [...mountedModals].reverse()) {
    if (!popup.hasAttribute("data-open")) continue;
    flushSync(() => actionsRef.current?.close());
    if (popup.isConnected && popup.hasAttribute("data-open")) return false;
  }
  return true;
}

function subscribeResize(onChange: () => void) {
  window.addEventListener("resize", onChange);
  return () => window.removeEventListener("resize", onChange);
}

/**
 * Fecha só o modal de cima (botão Voltar do Android). Devolve `true` se havia
 * um aberto, mesmo que ele tenha pedido confirmação em vez de fechar.
 */
export function closeTopModal() {
  for (const [popup, actionsRef] of [...mountedModals].reverse()) {
    if (!popup.hasAttribute("data-open")) continue;
    actionsRef.current?.close();
    return true;
  }
  return false;
}

/** Altura da barra na tela; 0 quando ela não está visível (desktop). */
export function getBottomNavHeight() {
  return (
    document.querySelector<HTMLElement>("[data-bottom-nav]")?.offsetHeight ?? 0
  );
}

/** Margem padrão do Base UI entre o popup e a borda da tela. */
const COLLISION_PADDING = 5;

/** `collisionPadding` que impede menus e seletores de abrir atrás da barra. */
export function useBottomNavCollisionPadding() {
  const height = useSyncExternalStore(
    subscribeResize,
    getBottomNavHeight,
    () => 0,
  );
  return useMemo(
    () => ({
      top: COLLISION_PADDING,
      right: COLLISION_PADDING,
      bottom: COLLISION_PADDING + height,
      left: COLLISION_PADDING,
    }),
    [height],
  );
}
