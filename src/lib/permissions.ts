import { createAccessControl } from "better-auth/plugins/access";
import { adminAc, defaultStatements } from "better-auth/plugins/admin/access";

/**
 * Controle de acesso (RBAC) do plugin `admin()` do Better Auth.
 *
 * Este arquivo é compartilhado entre servidor (`auth.ts`, rotas de API) e
 * cliente (`auth-client.ts`, telas), por isso não importa nada server-only.
 *
 * O RBAC define O QUE cada perfil pode fazer. ONDE ele pode fazer (todas as
 * áreas ou só as áreas/processos liberados no cadastro do usuário) é o escopo do
 * perfil (`ROLE_SCOPE`), aplicado pelo servidor em `server/access.ts`.
 */
export const statement = {
  ...defaultStatements,
  area: ["create", "update", "delete"],
  process: ["create", "update", "delete"],
  // "update-due-date": alterar o prazo limite de uma ação JÁ cadastrada.
  // Definir o prazo ao criar a ação só exige "create".
  action: ["create", "update", "delete", "update-due-date"],
  // Catálogo global (status operacionais e ícones de suporte).
  catalog: ["update"],
} as const;

export const ac = createAccessControl(statement);

/** Acesso total: gestão de usuários + tudo do Panorama. */
export const admin = ac.newRole({
  ...adminAc.statements,
  area: ["create", "update", "delete"],
  process: ["create", "update", "delete"],
  action: ["create", "update", "delete", "update-due-date"],
  catalog: ["update"],
});

/**
 * Todo o Panorama e gestão das contas com perfil abaixo do dele
 * (`ASSIGNABLE_ROLES.manager`): vê, registra, edita e redefine a senha.
 * As permissões de `user` abaixo valem para qualquer conta no Better Auth; o
 * hook em `auth.ts` e as APIs `/api/admin/users*` restringem o alvo a esses perfis.
 */
export const manager = ac.newRole({
  user: ["create", "list", "set-role", "update", "set-email", "set-password"],
  area: ["create", "update", "delete"],
  process: ["create", "update", "delete"],
  action: ["create", "update", "delete", "update-due-date"],
});

/** Igual ao manager, mas não altera o prazo de ações já cadastradas. */
export const gerente = ac.newRole({
  area: ["create", "update", "delete"],
  process: ["create", "update", "delete"],
  action: ["create", "update", "delete"],
});

/** Vê, cria e edita processos (e suas ações) somente nas áreas/processos liberados no cadastro. */
export const supervisor = ac.newRole({
  process: ["create", "update"],
  action: ["create", "update"],
});

/**
 * Vê e edita somente os processos das áreas/processos liberados no cadastro e
 * cria/edita ações (plano de ação) nesses processos. O servidor só aceita ação
 * nova em processo que o usuário pode editar (não "só visualizar").
 */
export const user = ac.newRole({
  process: ["update"],
  action: ["create", "update"],
});

export const roles = { admin, manager, gerente, supervisor, user };

export type AppRole = keyof typeof roles;

export const APP_ROLES: AppRole[] = [
  "admin",
  "manager",
  "gerente",
  "supervisor",
  "user",
];

export const DEFAULT_ROLE: AppRole = "user";

/**
 * Perfis cujas contas cada perfil pode ver e gerenciar (lista, registro,
 * edição e senha). Admin: todos.
 */
export const ASSIGNABLE_ROLES: Record<AppRole, AppRole[]> = {
  admin: APP_ROLES,
  // Só perfis abaixo do manager: ele não vê nem gerencia admin e outros managers.
  manager: ["gerente", "supervisor", "user"],
  gerente: [],
  supervisor: [],
  user: [],
};

/** Pode abrir a tela de registro de usuários. */
export function canRegisterUsers(role: string | null | undefined) {
  return roleCan(role, { user: ["create"] });
}

/** Pode editar contas e redefinir senhas (admin; manager só nos perfis abaixo dele). */
export function canManageUsers(role: string | null | undefined) {
  return roleCan(role, { user: ["update", "set-password"] });
}

export const ROLE_LABELS: Record<AppRole, string> = {
  admin: "Admin",
  manager: "Manager",
  gerente: "Gerente",
  supervisor: "Supervisor",
  user: "Usuário",
};

export const ROLE_DESCRIPTIONS: Record<AppRole, string> = {
  admin: "Acesso total, incluindo usuários e catálogos.",
  manager: "Todo o Panorama (áreas, processos e plano de ação) e registra usuários.",
  gerente:
    "Todo o Panorama, mas não altera o prazo de ações já cadastradas (só define ao criar).",
  supervisor:
    "Vê, cria e edita processos e ações apenas nas áreas e processos liberados no cadastro. Não altera prazos.",
  user:
    "Vê e edita apenas as áreas e processos liberados no cadastro e cria ações nesses processos. Não cria processos, não exclui e não altera prazos de ações já cadastradas.",
};

/** O que cada perfil pode e não pode fazer (destaque no cadastro de usuários). */
export const ROLE_CAPABILITIES: Record<AppRole, { can: string[]; cannot: string[] }> = {
  admin: {
    can: [
      "Todo o Panorama, em todas as áreas",
      "Registra e edita usuários e redefine senhas",
      "Gerencia status operacionais e ícones de suporte",
    ],
    cannot: [],
  },
  manager: {
    can: [
      "Todas as áreas: cria, edita e exclui áreas, processos e ações",
      "Altera o prazo de ações já cadastradas",
      "Vê todas as contas e registra usuários (exceto admin)",
    ],
    cannot: ["Editar contas ou redefinir senhas", "Gerenciar catálogos"],
  },
  gerente: {
    can: [
      "Todas as áreas: cria, edita e exclui áreas, processos e ações",
      "Define o prazo ao criar a ação",
    ],
    cannot: ["Alterar o prazo de ações já cadastradas", "Gerenciar usuários"],
  },
  supervisor: {
    can: [
      "Só as áreas e processos liberados abaixo",
      "Cria e edita processos e ações",
      "Define o prazo ao criar a ação",
    ],
    cannot: ["Excluir", "Alterar o prazo de ações já cadastradas", "Gerenciar áreas"],
  },
  user: {
    can: [
      "Só as áreas e processos liberados abaixo",
      "Edita processos e ações",
      "Cria ações (plano de ação) nos seus processos",
    ],
    cannot: [
      "Criar processos ou excluir",
      "Mover processo de área",
      "Alterar o prazo de ações já cadastradas",
    ],
  },
};

/**
 * Escopo de dados de cada perfil:
 * - "all": todo o documento;
 * - "areas": somente as áreas e processos selecionados no cadastro do usuário
 *   (área sem processo marcado = todos os processos da área).
 */
export type RoleScope = "all" | "areas";

export const ROLE_SCOPE: Record<AppRole, RoleScope> = {
  admin: "all",
  manager: "all",
  gerente: "all",
  supervisor: "areas",
  user: "areas",
};

export function isAppRole(value: unknown): value is AppRole {
  return typeof value === "string" && value in roles;
}

/** Normaliza o campo `role` do Better Auth (pode vir nulo ou com vários perfis). */
export function toAppRole(value: string | null | undefined): AppRole {
  const first = value?.split(",")[0]?.trim();
  return isAppRole(first) ? first : DEFAULT_ROLE;
}

type Statement = typeof statement;
type PermissionRequest = {
  [K in keyof Statement]?: Statement[K][number][];
};

/** Verificação síncrona com o mesmo `authorize` que o Better Auth usa. */
export function roleCan(role: string | null | undefined, permissions: PermissionRequest) {
  return roles[toAppRole(role)].authorize(permissions).success;
}

export type PanoramaPermissions = {
  role: AppRole;
  scope: RoleScope;
  area: { create: boolean; update: boolean; delete: boolean };
  process: { create: boolean; update: boolean; delete: boolean; changeArea: boolean };
  action: { create: boolean; update: boolean; delete: boolean; updateDueDate: boolean };
  catalog: { update: boolean };
};

export function panoramaPermissions(roleValue: string | null | undefined): PanoramaPermissions {
  const role = toAppRole(roleValue);
  const can = (permissions: PermissionRequest) => roleCan(role, permissions);
  const scope = ROLE_SCOPE[role];

  return {
    role,
    scope,
    area: {
      create: can({ area: ["create"] }),
      update: can({ area: ["update"] }),
      delete: can({ area: ["delete"] }),
    },
    process: {
      create: can({ process: ["create"] }),
      update: can({ process: ["update"] }),
      delete: can({ process: ["delete"] }),
      // Mover processo entre áreas exige poder criar processos (user não pode).
      changeArea: can({ process: ["create", "update"] }),
    },
    action: {
      create: can({ action: ["create"] }),
      update: can({ action: ["update"] }),
      delete: can({ action: ["delete"] }),
      updateDueDate: can({ action: ["update-due-date"] }),
    },
    catalog: { update: can({ catalog: ["update"] }) },
  };
}
