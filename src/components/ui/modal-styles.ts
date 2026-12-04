/*
  Layout compartilhado por Dialog e AlertDialog.
  - Celular (< sm): Dialog ocupa a tela toda acima da barra de abas, que fica
    sempre visível; AlertDialog (confirmação curta) é uma folha junto a ela.
  - sm ou mais: centralizado no espaço que sobra acima da barra.
  `--bottom-nav-height` vale 0px quando a barra não está visível.
*/
const popupBaseClassName =
  "fixed z-50 grid w-full gap-4 overflow-y-auto overscroll-contain bg-popover p-4 text-sm text-popover-foreground shadow-2xl shadow-black/10 ring-1 ring-foreground/10 duration-200 ease-out outline-none data-closed:duration-150 data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0 max-sm:inset-x-0 max-sm:bottom-(--bottom-nav-height) max-sm:max-w-none max-sm:duration-300 max-sm:ease-(--ease-drawer) max-sm:data-closed:duration-200 max-sm:data-open:slide-in-from-bottom-8 max-sm:data-closed:slide-out-to-bottom-8 sm:top-[calc((100dvh-var(--bottom-nav-height))/2)] sm:left-1/2 sm:max-h-[calc(100dvh-var(--bottom-nav-height)-2rem)] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-2xl sm:data-open:zoom-in-95 sm:data-closed:zoom-out-[0.97]"

/** Coluna flexível: em formulários curtos o rodapé desce até a barra. */
export const dialogPopupClassName = `${popupBaseClassName} max-sm:top-0 max-sm:flex max-sm:flex-col max-sm:pt-[calc(1rem+env(safe-area-inset-top))] max-sm:*:shrink-0`

export const alertDialogPopupClassName = `${popupBaseClassName} max-sm:max-h-[calc(100dvh-var(--bottom-nav-height)-env(safe-area-inset-top)-1.5rem)] max-sm:rounded-t-2xl`

/** No celular o rodapé fica preso: os botões seguem à vista ao rolar. */
export const modalFooterClassName =
  "-mx-4 -mb-4 flex flex-col-reverse gap-2 border-t bg-muted/50 p-4 max-sm:sticky max-sm:-bottom-4 max-sm:mt-auto max-sm:z-10 max-sm:bg-popover sm:flex-row sm:justify-end sm:rounded-b-2xl"

/** Alvo de toque maior no celular. */
export const modalCloseClassName = "absolute top-2 right-2 max-sm:size-10"

/** Em tela cheia não há fundo para tocar: o X acompanha a rolagem. */
export const dialogCloseClassName = `${modalCloseClassName} max-sm:fixed max-sm:top-[calc(0.25rem+env(safe-area-inset-top))] max-sm:z-20 max-sm:rounded-full max-sm:bg-popover`
