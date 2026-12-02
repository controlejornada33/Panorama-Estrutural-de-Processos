import { prisma } from "@/lib/prisma";
import type { Prisma } from "@/generated/prisma/client";
import { APP_ROLES, ROLE_SCOPE } from "@/lib/permissions";

/** Perfis de escopo total (admin, manager, gerente) acessam qualquer área/processo. */
const FULL_ROLES = APP_ROLES.filter((role) => ROLE_SCOPE[role] === "all");
const fullAccess: Prisma.UserWhereInput = { role: { in: FULL_ROLES } };

export type UsersQuery = {
  q: string;
  role?: string;
  /** Situação da conta; ausente = ativas e inativas. */
  status?: "active" | "inactive";
  /** Restringe a lista a estes perfis (quem não é admin só vê os que gerencia). */
  allowedRoles?: string[];
  areas: string[];
  processes: string[];
};

/**
 * Monta o `where` da lista de usuários: tudo é filtrado no banco, então a busca
 * vale para qualquer volume de usuários (a tela só recebe a página atual).
 */
export async function buildUsersWhere({
  q,
  role,
  status,
  allowedRoles,
  areas,
  processes,
}: UsersQuery): Promise<Prisma.UserWhereInput> {
  const and: Prisma.UserWhereInput[] = [];
  if (allowedRoles) and.push({ role: { in: allowedRoles } });
  if (q) {
    and.push({
      OR: [
        { name: { contains: q, mode: "insensitive" } },
        { email: { contains: q, mode: "insensitive" } },
      ],
    });
  }
  if (role) and.push({ role });
  // `banned` é opcional: nulo também conta como conta ativa.
  if (status === "active") and.push({ OR: [{ banned: false }, { banned: null }] });
  if (status === "inactive") and.push({ banned: true });
  if (areas.length) {
    and.push({ OR: [fullAccess, { areaScopes: { some: { areaId: { in: areas } } } }] });
  }
  if (processes.length) {
    // Processo p (da área A) é acessível se a área A está liberada e: p foi
    // selecionado, ou nenhum processo de A foi selecionado.
    const rows = await prisma.process.findMany({
      where: { id: { in: processes } },
      select: { id: true, areaId: true },
    });
    const siblings = await prisma.process.findMany({
      where: { areaId: { in: rows.map((row) => row.areaId) } },
      select: { id: true, areaId: true },
    });
    and.push({
      OR: [
        fullAccess,
        ...rows.map(
          (row): Prisma.UserWhereInput => ({
            areaScopes: { some: { areaId: row.areaId } },
            OR: [
              { processScopes: { some: { processId: row.id } } },
              {
                processScopes: {
                  none: {
                    processId: {
                      in: siblings
                        .filter((item) => item.areaId === row.areaId)
                        .map((item) => item.id),
                    },
                  },
                },
              },
            ],
          }),
        ),
      ],
    });
  }
  const where: Prisma.UserWhereInput = and.length ? { AND: and } : {};
  return where;
}
