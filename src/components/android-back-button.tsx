"use client";

import { useEffect } from "react";
import { closeTopModal } from "@/lib/bottom-nav";

/**
 * Botão/gesto Voltar do app Android: fecha o modal de cima (com a confirmação
 * de descarte dele), senão volta de tela; na primeira tela, sai do app.
 */
export function AndroidBackButton() {
  useEffect(() => {
    let active = true;
    let unregister: (() => Promise<void>) | undefined;

    void import("@tauri-apps/api/app").then(async ({ exit, onBackButtonPress }) => {
      const listener = await onBackButtonPress(({ canGoBack }) => {
        if (closeTopModal()) return;
        if (canGoBack) window.history.back();
        else void exit(0);
      });
      if (active) unregister = () => listener.unregister();
      else void listener.unregister();
    });

    return () => {
      active = false;
      void unregister?.();
    };
  }, []);

  return null;
}
