/*
  Layout compartilhado por Dialog e AlertDialog.
  - Celular (< sm): folha presa logo acima da barra de abas, largura total.
  - sm ou mais: centralizado no espaço que sobra acima da barra.
  `--bottom-nav-height` vale 0px quando a barra não está visível.
*/
export const modalPopupClassName =
  "fixed z-50 grid w-full gap-4 overflow-y-auto overscroll-contain bg-popover p-4 text-sm text-popover-foreground ring-1 ring-foreground/10 duration-100 outline-none data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0 max-sm:inset-x-0 max-sm:bottom-(--bottom-nav-height) max-sm:max-h-[calc(100dvh-var(--bottom-nav-height)-env(safe-area-inset-top)-1.5rem)] max-sm:max-w-none max-sm:rounded-t-2xl max-sm:duration-200 max-sm:data-open:slide-in-from-bottom-8 max-sm:data-closed:slide-out-to-bottom-8 sm:top-[calc((100dvh-var(--bottom-nav-height))/2)] sm:left-1/2 sm:max-h-[calc(100dvh-var(--bottom-nav-height)-2rem)] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-xl sm:data-open:zoom-in-95 sm:data-closed:zoom-out-95"

/** No celular o rodapé fica preso: os botões seguem à vista ao rolar. */
export const modalFooterClassName =
  "-mx-4 -mb-4 flex flex-col-reverse gap-2 border-t bg-muted/50 p-4 max-sm:sticky max-sm:-bottom-4 max-sm:z-10 max-sm:bg-popover sm:flex-row sm:justify-end sm:rounded-b-xl"

/** Alvo de toque maior no celular. */
export const modalCloseClassName = "absolute top-2 right-2 max-sm:size-10"
