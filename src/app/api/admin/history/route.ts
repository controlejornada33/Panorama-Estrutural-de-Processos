import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getPanoramaAccess } from "@/lib/panorama/server/access";
import { historyDays } from "@/lib/panorama/server/history";
import type { HistoryEntry } from "@/lib/panorama/history";

const PAGE_SIZE = 50;

const querySchema = z.object({
  entity: z.enum(["action", "process", "area"]).optional(),
  kind: z.enum(["create", "update", "delete"]).optional(),
  /** ID do item (ex.: A-039) ou nome de quem alterou. */
  q: z.string().trim().max(200).optional(),
  /** ID da última linha da página anterior (useInfiniteQuery). */
  cursor: z.string().max(100).optional(),
});

/**
 * Histórico completo de alterações para a tela de administração, da mais
 * recente para a mais antiga, em páginas de 50. Somente admin.
 */
export async function GET(request: Request) {
  const access = await getPanoramaAccess();
  if (!access) return Response.json({ error: "Não autenticado." }, { status: 401 });
  if (access.role !== "admin") {
    return Response.json({ error: "Somente administradores." }, { status: 403 });
  }

  const params = Object.fromEntries(new URL(request.url).searchParams);
  const parsed = querySchema.safeParse(params);
  if (!parsed.success) {
    return Response.json({ error: "Filtros inválidos." }, { status: 400 });
  }
  const { entity, kind, q, cursor } = parsed.data;
  const days = historyDays();

  try {
    const rows = await prisma.changeLog.findMany({
      where: {
        at: { gte: new Date(Date.now() - days * 24 * 60 * 60 * 1000) },
        ...(entity ? { entity } : {}),
        ...(kind ? { kind } : {}),
        ...(q
          ? {
              OR: [
                { entityId: { contains: q, mode: "insensitive" as const } },
                { userName: { contains: q, mode: "insensitive" as const } },
              ],
            }
          : {}),
      },
      orderBy: [{ at: "desc" }, { id: "desc" }],
      take: PAGE_SIZE + 1,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    });
    const page = rows.slice(0, PAGE_SIZE);
    const entries: HistoryEntry[] = page.map((row) => ({
      id: row.id,
      at: row.at.toISOString(),
      userName: row.userName,
      entity: row.entity as HistoryEntry["entity"],
      entityId: row.entityId,
      kind: row.kind as HistoryEntry["kind"],
      before: (row.before ?? null) as HistoryEntry["before"],
      after: (row.after ?? null) as HistoryEntry["after"],
    }));
    return Response.json({
      entries,
      nextCursor: rows.length > PAGE_SIZE ? page[page.length - 1]?.id ?? null : null,
      retentionDays: days,
    });
  } catch (error) {
    console.error("Erro ao ler o histórico (admin):", error);
    return Response.json(
      { error: "Histórico indisponível. A migração do histórico já foi aplicada?" },
      { status: 503 },
    );
  }
}
