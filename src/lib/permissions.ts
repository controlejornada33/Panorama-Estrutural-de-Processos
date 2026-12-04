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
  // Pessoas: "update" = pessoas por escala; "update-target" = objetivo do
  // processo; "manage-shifts" = cadastro das escalas (global) e
  // vínculo delas com os processos.
  headcount: ["update", "update-target", "manage-shifts"],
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
  headcount: ["update", "update-target", "manage-shifts"],
  catalog: ["update"],
});

/**
 * Todo o Panorama e gestão de contas: vê, edita e registra managers e perfis
 * abaixo (`ASSIGNABLE_ROLES.manager`); ativa/desativa e redefine a senha só dos
 * perfis abaixo (`SUBORDINATE_ROLES.manager`), além da própria senha.
 * As permissões de `user` abaixo valem para qualquer conta no Better Auth; o
 * hook em `auth.ts` e as APIs `/api/admin/users*` restringem o alvo a esses perfis.
 */
export const manager = ac.newRole({
  user: ["create", "list", "set-role", "update", "set-email", "set-password", "ban"],
  area: ["create", "update", "delete"],
  process: ["create", "update", "delete"],
  action: ["create", "update", "delete", "update-due-date"],
  headcount: ["update", "update-target", "manage-shifts"],
});

/** Igual ao manager, mas não altera o prazo de ações já cadastradas. */
export const gerente = ac.newRole({
  area: ["create", "update", "delete"],
  process: ["create", "update", "delete"],
  action: ["create", "update", "delete"],
  headcount: ["update", "update-target", "manage-shifts"],
});

/** Vê, cria e edita processos (e suas ações) somente nas áreas/processos liberados no cadastro. */
export const supervisor = ac.newRole({
  process: ["create", "update"],
  action: ["create", "update"],
  headcount: ["update"],
});

/**
 * Vê e edita somente os processos das áreas/processos liberados no cadastro e
 * cria/edita ações (plano de ação) nesses processos. O servidor só aceita ação
 * nova em processo que o usuário pode editar (não "só visualizar").
 */
export const user = ac.newRole({
  process: ["update"],
  action: ["create", "update"],
  headcount: ["update"],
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
 * Perfis abaixo de cada perfil: cujas contas ele pode ativar/desativar e cujas
 * senhas pode redefinir. Admin: todos.
 */
export const SUBORDINATE_ROLES: Record<AppRole, AppRole[]> = {
  admin: APP_ROLES,
  // Manager não mexe em senha/status de admin nem de outros managers.
  manager: ["gerente", "supervisor", "user"],
  gerente: [],
  supervisor: [],
  user: [],
};

/**
 * Perfis que cada perfil pode atribuir (registro e troca de perfil). Admin: todos.
 * O manager registra outros managers e os perfis abaixo (nunca admin).
 */
export const ASSIGNABLE_ROLES: Record<AppRole, AppRole[]> = {
  ...SUBORDINATE_ROLES,
  manager: ["manager", ...SUBORDINATE_ROLES.manager],
};

/** Perfis cujas contas cada perfil pode ver e editar (inclui o mesmo nível). */
export const MANAGEABLE_ROLES: Record<AppRole, AppRole[]> = ASSIGNABLE_ROLES;

/**
 * Perfis que `viewer` pode escolher ao editar uma conta: os que ele atribui mais
 * o perfil atual da conta (para salvar sem mudá-lo). Quem não é admin não troca
 * o próprio perfil.
 */
export function editableRoles(viewer: AppRole, target: AppRole, isSelf: boolean): AppRole[] {
  if (viewer === "admin") return APP_ROLES;
  if (isSelf) return [target];
  return APP_ROLES.filter((role) => role === target || ASSIGNABLE_ROLES[viewer].includes(role));
}

/** Pode redefinir a senha da conta: a própria ou as de perfis abaixo de `viewer`. */
export function canSetPassword(viewer: AppRole, target: AppRole, isSelf: boolean) {
  return canManageUsers(viewer) && (isSelf || SUBORDINATE_ROLES[viewer].includes(target));
}

/** Pode ativar/desativar a conta: as de perfis abaixo de `viewer`, nunca a própria. */
export function canToggleActive(viewer: AppRole, target: AppRole, isSelf: boolean) {
  return (
    !isSelf && roleCan(viewer, { user: ["ban"] }) && SUBORDINATE_ROLES[viewer].includes(target)
  );
}

/** Pode abrir a tela de registro de usuários. */
export function canRegisterUsers(role: string | null | undefined) {
  return roleCan(role, { user: ["create"] });
}

/** Pode editar contas e redefinir senhas (o alvo é restrito por `MANAGEABLE_ROLES`/`ASSIGNABLE_ROLES`). */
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
      "Registra, edita, ativa e desativa usuários e redefine senhas",
      "Gerencia status operacionais e ícones de suporte",
    ],
    cannot: [],
  },
  manager: {
    can: [
      "Todas as áreas: cria, edita e exclui áreas, processos e ações",
      "Altera o prazo de ações já cadastradas",
      "Pessoas: cadastra escalas, objetivos e pessoas",
      "Registra, vê e edita contas de managers e perfis abaixo",
      "Redefine senhas dos perfis abaixo e a própria",
      "Ativa e desativa contas dos perfis abaixo",
    ],
    cannot: [
      "Ver ou editar contas admin",
      "Desativar outros managers ou redefinir a senha deles",
      "Gerenciar catálogos",
    ],
  },
  gerente: {
    can: [
      "Todas as áreas: cria, edita e exclui áreas, processos e ações",
      "Define o prazo ao criar a ação",
      "Pessoas: cadastra escalas, objetivos e pessoas",
    ],
    cannot: ["Alterar o prazo de ações já cadastradas", "Gerenciar usuários"],
  },
  supervisor: {
    can: [
      "Só as áreas e processos liberados abaixo",
      "Cria e edita processos e ações",
      "Define o prazo ao criar a ação",
      "Pessoas: informa as pessoas por escala",
    ],
    cannot: [
      "Excluir",
      "Alterar o prazo de ações já cadastradas",
      "Gerenciar áreas",
      "Alterar escalas e objetivos da aba Pessoas",
    ],
  },
  user: {
    can: [
      "Só as áreas e processos liberados abaixo",
      "Edita processos e ações",
      "Cria ações (plano de ação) nos seus processos",
      "Pessoas: informa as pessoas por escala",
    ],
    cannot: [
      "Criar processos ou excluir",
      "Mover processo de área",
      "Alterar o prazo de ações já cadastradas",
      "Alterar escalas e objetivos da aba Pessoas",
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
  headcount: { update: boolean; updateTarget: boolean; manageShifts: boolean };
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
    headcount: {
      update: can({ headcount: ["update"] }),
      updateTarget: can({ headcount: ["update-target"] }),
      manageShifts: can({ headcount: ["manage-shifts"] }),
    },
    catalog: { update: can({ catalog: ["update"] }) },
  };
}
