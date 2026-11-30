"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  Home,
  Layers,
  LayoutDashboard,
  ListChecks,
  LogIn,
  Network,
  Shapes,
  UserPlus,
  Users,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { ThemeToggle } from "@/components/theme-toggle";
import { UserMenu, type HeaderUser } from "@/components/user-menu";
import { canRegisterUsers, panoramaPermissions } from "@/lib/permissions";

const APP_LINKS = [
  {
    key: "panorama",
    href: "/user/panorama",
    label: "1. Panorama",
    icon: Network,
  },
  {
    key: "dashboard",
    href: "/user/dashboard",
    label: "2. Dashboard",
    icon: LayoutDashboard,
  },
  {
    key: "plano",
    href: "/user/plano-de-acao",
    label: "3. Plano de Ação",
    icon: ListChecks,
  },
  {
    key: "areas",
    href: "/user/areas",
    label: "4. Áreas",
    icon: Shapes,
  },
  {
    key: "usuarios",
    href: "/user/novo-usuario",
    label: "5. Usuários",
    icon: UserPlus,
  },
];

const ADMIN_LINKS = [
  { key: "home", href: "/user/dashboard", label: "Início", icon: Home },
  { key: "admin", href: "/admin", label: "Usuários", icon: Users },
  {
    key: "status",
    href: "/admin/status-operacional",
    label: "Status operacional",
    icon: Activity,
  },
  {
    key: "dimensions",
    href: "/admin/dimensoes",
    label: "Ícones de suporte",
    icon: Shapes,
  },
];

export function AppHeader({
  user,
  variant = "app",
  current,
}: {
  user: HeaderUser | null;
  variant?: "app" | "admin";
  current?: "home" | "admin" | "status" | "dimensions";
}) {
  const pathname = usePathname();
  // Cadastro de áreas só aparece para perfis que podem gerenciar áreas.
  const canManageAreas = panoramaPermissions(user?.role).area.create;
  // Aba de registro de usuários: manager (o admin usa o painel /admin).
  const canRegister = user?.role !== "admin" && canRegisterUsers(user?.role);
  const links =
    variant === "admin"
      ? ADMIN_LINKS
      : APP_LINKS.filter(
          (link) =>
            (link.key !== "areas" || canManageAreas) &&
            (link.key !== "usuarios" || canRegister),
        );
  const containerClassName =
    variant === "admin" ? "max-w-6xl" : "max-w-[1500px]";

  function isActive(key: string, href: string) {
    if (current) return current === key;
    return href === "/" ? pathname === "/" : pathname.startsWith(href);
  }

  function renderNav(compact = false) {
    return links.map(({ key, href, label, icon: Icon }) => {
      const active = isActive(key, href);

      return (
        <Link
          key={href}
          href={href}
          aria-current={active ? "page" : undefined}
          className={cn(
            "inline-flex h-8 items-center gap-2 rounded-md px-3 text-sm font-medium whitespace-nowrap no-underline outline-none transition-colors focus-visible:ring-2 focus-visible:ring-white/40",
            compact && "flex-1 justify-center px-2 text-xs sm:px-3 sm:text-sm",
            active
              ? "bg-white/15 text-navy-foreground"
              : "text-navy-foreground/70 hover:bg-white/10 hover:text-navy-foreground",
          )}
        >
          <Icon className={cn("size-4", compact && "hidden sm:block")} />
          {label}
        </Link>
      );
    });
  }

  return (
    <header className="sticky top-0 z-40 border-b border-white/10 surface-navy-brand bg-navy text-navy-foreground">
      <div
        className={cn(
          "mx-auto flex h-14 w-full items-center gap-4 px-4 sm:px-6",
          containerClassName,
        )}
      >
        <Link
          href={variant === "admin" ? "/user/dashboard" : "/"}
          className="flex min-w-0 shrink-0 items-center gap-2.5 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-white/40"
        >
          <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-white/10 ring-1 ring-white/20">
            <Layers className="size-4" />
          </span>
          <span className="flex min-w-0 flex-col leading-none">
            <span className="truncate text-sm font-semibold tracking-tight">
              Panorama Estrutural
            </span>
            <span className="mt-1 hidden truncate text-[11px] leading-none text-navy-foreground/70 sm:block">
              Processos · Status · Plano de ação
            </span>
          </span>
        </Link>

        <nav
          aria-label="Navegação principal"
          className={cn(
            "hidden items-center gap-1",
            variant === "admin" ? "md:flex" : "lg:flex",
          )}
        >
          {renderNav()}
        </nav>

        <div className="ml-auto flex items-center gap-1">
          <ThemeToggle variant="navy" />
          {user ? (
            <UserMenu user={user} variant="navy" />
          ) : (
            <Link
              href="/sign-in"
              className="inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-sm font-medium text-navy-foreground/80 no-underline outline-none transition-colors hover:bg-white/10 hover:text-navy-foreground focus-visible:ring-2 focus-visible:ring-white/40"
            >
              <LogIn className="size-4" />
              Entrar
            </Link>
          )}
        </div>
      </div>

      <div
        className={cn(
          "border-t border-white/10",
          variant === "admin" ? "md:hidden" : "lg:hidden",
        )}
      >
        <nav
          aria-label="Navegação principal"
          className={cn(
            "mx-auto flex w-full flex-wrap items-center gap-1 px-4 py-2",
            containerClassName,
          )}
        >
          {renderNav(true)}
        </nav>
      </div>
    </header>
  );
}
