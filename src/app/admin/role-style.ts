import type { ComponentType, SVGProps } from "react";
import {
  BriefcaseBusiness,
  ClipboardCheck,
  ShieldCheck,
  User,
  UserCog,
} from "lucide-react";
import type { AppRole } from "@/lib/permissions";

/** Cor e ícone de cada perfil (badge da lista, filtro e quadro do cadastro). */
export const ROLE_STYLE: Record<
  AppRole,
  {
    className: string;
    color: string;
    icon: ComponentType<SVGProps<SVGSVGElement>>;
    /** Fundo/borda/texto suaves para o quadro de descrição do perfil. */
    callout: string;
  }
> = {
  admin: {
    className: "bg-primary text-primary-foreground ring-primary/20",
    color: "#0f172a",
    icon: ShieldCheck,
    callout: "border-primary/25 bg-primary/5 text-foreground",
  },
  manager: {
    className:
      "bg-violet-100 text-violet-800 ring-violet-200 dark:bg-violet-500/15 dark:text-violet-300 dark:ring-violet-500/30",
    color: "#7c3aed",
    icon: BriefcaseBusiness,
    callout:
      "border-violet-200 bg-violet-50 text-violet-950 dark:border-violet-500/30 dark:bg-violet-500/10 dark:text-violet-100",
  },
  gerente: {
    className:
      "bg-sky-100 text-sky-800 ring-sky-200 dark:bg-sky-500/15 dark:text-sky-300 dark:ring-sky-500/30",
    color: "#0284c7",
    icon: UserCog,
    callout:
      "border-sky-200 bg-sky-50 text-sky-950 dark:border-sky-500/30 dark:bg-sky-500/10 dark:text-sky-100",
  },
  supervisor: {
    className:
      "bg-amber-100 text-amber-800 ring-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:ring-amber-500/30",
    color: "#d97706",
    icon: ClipboardCheck,
    callout:
      "border-amber-200 bg-amber-50 text-amber-950 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-100",
  },
  user: {
    className:
      "bg-emerald-100 text-emerald-800 ring-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-500/30",
    color: "#059669",
    icon: User,
    callout:
      "border-emerald-200 bg-emerald-50 text-emerald-950 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-100",
  },
};
