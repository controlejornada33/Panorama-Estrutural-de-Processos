import { headers } from "next/headers";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { APP_ROLES, MANAGEABLE_ROLES, toAppRole } from "@/lib/permissions";
import { buildUsersWhere } from "@/lib/admin-users-query";

/**
 * Lista paginada de usuários para a tela de administração (useInfiniteQuery).
 * Busca e filtros rodam aqui, sobre todos os usuários:
 *  - q: nome ou e-mail;
 *  - role: perfil;
 *  - status: contas ativas (active) ou inativas (inactive); ausente = todas;
 *  - areas / processes: quem acessa a área/processo. Perfis de escopo total
 *    acessam tudo; supervisor/user, o que foi liberado no cadastro (área sem
 *    processo selecionado = todos os processos da área).
 * Somente quem tem `user:list`. O admin vê todas as contas; os demais (manager)
 * só as contas com os perfis que gerenciam (`MANAGEABLE_ROLES`).
 */

const PAGE_SIZE_MAX = 100;

const querySchema = z.object({
  offset: z.coerce.number().int().min(0).default(0),
  limit: z.coerce.number().int().min(1).max(PAGE_SIZE_MAX).default(25),
  q: z.string().trim().max(200).default(""),
  role: z.enum(APP_ROLES as [string, ...string[]]).optional(),
  status: z.enum(["active", "inactive"]).optional(),
  areas: z.array(z.string().min(1).max(200)).max(200).default([]),
  processes: z.array(z.string().min(1).max(200)).max(500).default([]),
});

export async function GET(request: Request) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user) {
    return Response.json({ error: "Não autenticado." }, { status: 401 });
  }
  const permission = await auth.api.userHasPermission({
    body: { userId: session.user.id, permissions: { user: ["list"] } },
  });
  if (!permission.success) {
    return Response.json({ error: "Acesso negado." }, { status: 403 });
  }

  const params = new URL(request.url).searchParams;
  const parsed = querySchema.safeParse({
    offset: params.get("offset") ?? undefined,
    limit: params.get("limit") ?? undefined,
    q: params.get("q") ?? undefined,
    role: params.get("role") || undefined,
    status: params.get("status") || undefined,
    areas: params.getAll("area"),
    processes: params.getAll("process"),
  });
  if (!parsed.success) {
    return Response.json(
      { error: "Parâmetros inválidos.", issues: parsed.error.issues },
      { status: 400 },
    );
  }
  const { offset, limit, q, role, status, areas, processes } = parsed.data;

  // Perfil atual no banco (o cookie de sessão pode estar desatualizado).
  const requester = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { role: true, banned: true },
  });
  if (!requester || requester.banned) {
    return Response.json({ error: "Acesso negado." }, { status: 403 });
  }
  const requesterRole = toAppRole(requester.role);
  const allowedRoles = requesterRole === "admin" ? undefined : MANAGEABLE_ROLES[requesterRole];
  const visible = allowedRoles ? { role: { in: allowedRoles } } : {};

  const where = await buildUsersWhere({ q, role, status, allowedRoles, areas, processes });

  const [users, total, totalAll, adminCount] = await Promise.all([
    prisma.user.findMany({
      where,
      orderBy: [{ name: "asc" }, { id: "asc" }],
      skip: offset,
      take: limit,
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        banned: true,
        areaScopes: { select: { areaId: true, access: true } },
        processScopes: { select: { processId: true, access: true } },
      },
    }),
    prisma.user.count({ where }),
    prisma.user.count({ where: visible }),
    prisma.user.count({ where: { AND: [visible, { role: "admin" }] } }),
  ]);

  const nextOffset = offset + users.length;
  return Response.json({
    users: users.map((user) => ({
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      banned: Boolean(user.banned),
      scope: {
        areas: user.areaScopes.map((row) => ({ id: row.areaId, access: row.access })),
        processes: user.processScopes.map((row) => ({
          id: row.processId,
          access: row.access,
        })),
      },
    })),
    total,
    totalAll,
    adminCount,
    nextOffset: nextOffset < total ? nextOffset : null,
  });
}
