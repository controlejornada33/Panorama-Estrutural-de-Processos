import { headers } from "next/headers";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { emitRealtimeEvent } from "@/lib/realtime";
import { ASSIGNABLE_ROLES, toAppRole } from "@/lib/permissions";

/**
 * Áreas e processos que o admin seleciona no cadastro do usuário (supervisor e user).
 * Não tem relação com o campo "Gestor" do processo.
 * Área sem processo marcado = todos os processos da área.
 * Cada área/processo liberado tem nível "edit" (editar) ou "view" (só visualizar).
 * Admin (`user:update`) lê e grava sempre. Quem só registra usuários
 * (`user:create`, ex.: manager) grava apenas no cadastro: usuário com perfil que
 * ele pode atribuir e que ainda não tem nenhuma área/processo liberado.
 */

const levelSchema = z.enum(["edit", "view"]);
const scopeSchema = z.object({
  areas: z
    .array(z.object({ id: z.string().min(1).max(200), access: levelSchema }))
    .max(500),
  processes: z
    .array(z.object({ id: z.string().min(1).max(200), access: levelSchema }))
    .max(2000),
});

async function authorize(targetUserId?: string) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user) {
    return Response.json({ error: "Não autenticado." }, { status: 401 });
  }
  const canUpdate = await auth.api.userHasPermission({
    body: { userId: session.user.id, permissions: { user: ["update"] } },
  });
  if (canUpdate.success) return null;

  // Registro feito por quem não é admin: só o acesso inicial do novo usuário.
  if (targetUserId) {
    const canCreate = await auth.api.userHasPermission({
      body: { userId: session.user.id, permissions: { user: ["create"] } },
    });
    if (canCreate.success) {
      const [requester, target] = await Promise.all([
        prisma.user.findUnique({ where: { id: session.user.id }, select: { role: true } }),
        prisma.user.findUnique({
          where: { id: targetUserId },
          select: {
            role: true,
            _count: { select: { areaScopes: true, processScopes: true } },
          },
        }),
      ]);
      const assignable = ASSIGNABLE_ROLES[toAppRole(requester?.role)];
      const fresh =
        target &&
        target._count.areaScopes === 0 &&
        target._count.processScopes === 0 &&
        assignable.includes(toAppRole(target.role));
      if (fresh) return null;
    }
  }
  return Response.json({ error: "Acesso negado." }, { status: 403 });
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const denied = await authorize();
  if (denied) return denied;
  const { id } = await params;

  const [areas, processes] = await Promise.all([
    prisma.userArea.findMany({
      where: { userId: id },
      select: { areaId: true, access: true },
    }),
    prisma.userProcess.findMany({
      where: { userId: id },
      select: { processId: true, access: true },
    }),
  ]);
  return Response.json({
    areas: areas.map((row) => ({ id: row.areaId, access: row.access })),
    processes: processes.map((row) => ({ id: row.processId, access: row.access })),
  });
}

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const denied = await authorize(id);
  if (denied) return denied;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "JSON inválido." }, { status: 400 });
  }
  const parsed = scopeSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      { error: "Atribuições inválidas.", issues: parsed.error.issues },
      { status: 400 },
    );
  }

  const user = await prisma.user.findUnique({ where: { id }, select: { id: true } });
  if (!user) {
    return Response.json({ error: "Usuário não encontrado." }, { status: 404 });
  }

  // Só aceita IDs que existem hoje; processos precisam estar nas áreas escolhidas.
  const areaLevel = new Map(parsed.data.areas.map((item) => [item.id, item.access]));
  const processLevel = new Map(
    parsed.data.processes.map((item) => [item.id, item.access]),
  );
  const areas = await prisma.area.findMany({
    where: { id: { in: [...areaLevel.keys()] } },
    select: { id: true },
  });
  const areaIds = areas.map((area) => area.id);
  const processes = await prisma.process.findMany({
    where: { id: { in: [...processLevel.keys()] }, areaId: { in: areaIds } },
    select: { id: true },
  });
  const areaRows = areaIds.map((areaId) => ({
    userId: id,
    areaId,
    access: areaLevel.get(areaId) ?? "edit",
  }));
  const processRows = processes.map((process) => ({
    userId: id,
    processId: process.id,
    access: processLevel.get(process.id) ?? "edit",
  }));

  await prisma.$transaction([
    prisma.userArea.deleteMany({ where: { userId: id } }),
    prisma.userProcess.deleteMany({ where: { userId: id } }),
    prisma.userArea.createMany({ data: areaRows }),
    prisma.userProcess.createMany({ data: processRows }),
  ]);

  // O usuário afetado recarrega o Panorama com o novo recorte.
  emitRealtimeEvent({ topic: "panorama", type: "updated", entity: "document" });
  emitRealtimeEvent({ topic: "users", type: "updated", entity: "user", entityId: id });

  return Response.json({
    areas: areaRows.map((row) => ({ id: row.areaId, access: row.access })),
    processes: processRows.map((row) => ({ id: row.processId, access: row.access })),
  });
}
