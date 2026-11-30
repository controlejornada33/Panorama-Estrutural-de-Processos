"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function PanoramaShell({
  title,
  subtitle,
  titleActions,
  titleHidden = false,
  children,
}: {
  title?: string;
  subtitle?: string;
  /**
   * Esconde o cabeçalho visual (a aba do menu já identifica a tela) e mantém
   * o título só para leitores de tela.
   */
  titleHidden?: boolean;
  titleActions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-4">
      {title && titleHidden ? <h1 className="sr-only">{title}</h1> : null}
      {title && !titleHidden ? (
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-xl font-bold tracking-tight sm:text-2xl">
              {title}
            </h1>
            {subtitle ? (
              <p className="mt-1 max-w-3xl text-sm text-muted-foreground">
                {subtitle}
              </p>
            ) : null}
          </div>
          {titleActions ? (
            <div className="flex flex-wrap items-center gap-2">
              {titleActions}
            </div>
          ) : null}
        </div>
      ) : null}

      {children}
    </div>
  );
}

export function ManagePlanLink({ className }: { className?: string }) {
  return (
    <Link
      href="/user/plano-de-acao"
      className={cn(
        "text-sm font-semibold text-primary no-underline hover:underline",
        className,
      )}
    >
      Gerenciar Plano de Ação →
    </Link>
  );
}
