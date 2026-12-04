import type * as React from "react";

import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "cn";

// Chip de status (DESIGN.md › Chips): 11px semibold, rounded-md, tinta de 10%,
// anel interno de 33% e texto num tom mais escuro da mesma cor, para passar
// de 4.5:1 sobre a tinta (o tom cheio do catálogo fica no ponto/anel).
const statusVariants = cva("inline-flex w-fit shrink-0 items-center gap-1.5 overflow-hidden rounded-md px-2 py-1 text-[11px] leading-none font-semibold whitespace-nowrap ring-1 ring-inset transition-colors", {
  variants: {
    variant: {
      default: "bg-muted text-muted-foreground ring-foreground/10 **:data-[slot=status-indicator]:bg-muted-foreground",
      success: "bg-green-600/10 text-green-800 ring-green-600/33 **:data-[slot=status-indicator]:bg-green-600 dark:bg-green-400/10 dark:text-green-300 dark:ring-green-400/33 **:data-[slot=status-indicator]:dark:bg-green-400",
      error: "bg-red-600/10 text-red-800 ring-red-600/33 **:data-[slot=status-indicator]:bg-red-600 dark:bg-red-400/10 dark:text-red-300 dark:ring-red-400/33 **:data-[slot=status-indicator]:dark:bg-red-400",
      warning: "bg-amber-500/10 text-amber-800 ring-amber-500/33 **:data-[slot=status-indicator]:bg-amber-500 dark:bg-amber-400/10 dark:text-amber-300 dark:ring-amber-400/33 **:data-[slot=status-indicator]:dark:bg-amber-400",
      info: "bg-sky-600/10 text-sky-800 ring-sky-600/33 **:data-[slot=status-indicator]:bg-sky-600 dark:bg-sky-400/10 dark:text-sky-300 dark:ring-sky-400/33 **:data-[slot=status-indicator]:dark:bg-sky-400",
    },
  },
  defaultVariants: {
    variant: "default",
  },
});

interface StatusProps
  extends
    VariantProps<typeof statusVariants>,
    React.ComponentProps<"div">,
    useRender.ComponentProps<"div"> {}

function Status(props: StatusProps) {
  const { className, variant = "default", render, ...rootProps } = props;

  return useRender({
    defaultTagName: "div",
    props: mergeProps<"div">(
      {
        className: cn(statusVariants({ variant }), className),
      },
      rootProps,
    ),
    render,
    state: {
      slot: "status",
      variant,
    },
  });
}

function StatusIndicator(props: React.ComponentProps<"div">) {
  const { className, ...indicatorProps } = props;

  return (
    <div
      data-slot="status-indicator"
      {...indicatorProps}
      className={cn("relative flex size-2 shrink-0 rounded-full before:absolute before:inset-0 motion-safe:before:animate-ping motion-safe:before:[animation-iteration-count:3] before:rounded-full before:bg-inherit after:absolute after:inset-0.5 after:rounded-full after:bg-inherit", className)}
    />
  );
}

function StatusLabel(props: React.ComponentProps<"div">) {
  const { className, ...labelProps } = props;

  return (
    <div
      data-slot="status-label"
      {...labelProps}
      className={cn("leading-none", className)}
    />
  );
}

export { Status, StatusIndicator, StatusLabel, statusVariants };
