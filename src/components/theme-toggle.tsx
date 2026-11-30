"use client";

import { useSyncExternalStore } from "react";
import { useTheme } from "next-themes";
import { Moon, Sun } from "lucide-react";
import { cn } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button";
import { Swap, SwapOff, SwapOn } from "@/components/ui/swap";

const noopSubscribe = () => () => {};

// `true` só no cliente, depois da hidratação — evita divergência com o HTML do servidor.
function useMounted() {
  return useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );
}

export function ThemeToggle({
  variant = "light",
  className,
}: {
  variant?: "light" | "navy";
  className?: string;
}) {
  const { resolvedTheme, setTheme } = useTheme();
  const mounted = useMounted();
  const isDark = resolvedTheme === "dark";

  const buttonClassName = cn(
    buttonVariants({ variant: "ghost", size: "icon-lg" }),
    "rounded-full [&_svg]:size-4.5",
    variant === "navy" &&
      "text-navy-foreground/80 hover:bg-white/10 hover:text-navy-foreground focus-visible:border-white/40 focus-visible:ring-white/30 dark:hover:bg-white/10",
    className,
  );

  if (!mounted) {
    // Placeholder do mesmo tamanho: o cabeçalho não se desloca ao hidratar.
    return <span aria-hidden="true" className={buttonClassName} />;
  }

  return (
    <Swap
      animation="rotate"
      swapped={isDark}
      onSwappedChange={(dark) => {
        // A sincronização da prop `swapped` também chama este callback;
        // só troca o tema quando o usuário realmente alterna.
        if (dark !== isDark) setTheme(dark ? "dark" : "light");
      }}
      aria-label="Alternar tema"
      data-theme-toggle=""
      title={isDark ? "Usar tema claro" : "Usar tema escuro"}
      className={buttonClassName}
    >
      <SwapOff>
        <Sun aria-hidden="true" />
      </SwapOff>
      <SwapOn>
        <Moon aria-hidden="true" />
      </SwapOn>
    </Swap>
  );
}
