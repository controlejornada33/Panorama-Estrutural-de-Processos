import { prisma } from "@/lib/prisma";
import { getPanoramaAccess } from "@/lib/panorama/server/access";
import { panoramaMetaSchema } from "@/lib/panorama/schema";
import {
  getPanoramaMeta,
  invalidatePanoramaDocument,
  invalidatePanoramaMeta,
} from "@/lib/panorama/server/data";
import { emitRealtimeEvent } from "@/lib/realtime";

function unauthorized() {
  return Response.json({ error: "Não autenticado." }, { status: 401 });
}

export async function GET() {
  if (!(await getPanoramaAccess())) return unauthorized();

  // Leitura com cache compartilhado (Redis quando configurado).
  return Response.json(await getPanoramaMeta());
}

/** Substitui o catálogo global (criação/edição/exclusão em uma escrita). */
export async function PUT(request: Request) {
  const access = await getPanoramaAccess();
  if (!access) return unauthorized();
  if (!access.catalog.update) {
    return Response.json(
      { error: "Somente administradores alteram o catálogo." },
      { status: 403 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "JSON inválido." }, { status: 400 });
  }

  const parsed = panoramaMetaSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      { error: "Catálogo inválido.", issues: parsed.error.issues },
      { status: 400 },
    );
  }

  const { statuses, dimensions, renames } = parsed.data;
  const statusRenames = Object.entries(renames?.statuses ?? {}).filter(
    ([from, to]) => from !== to,
  );
  const dimensionRenames = Object.entries(renames?.dimensions ?? {}).filter(
    ([from, to]) => from !== to,
  );
  const migrated = statusRenames.length > 0 || dimensionRenames.length > 0;

  try {
    await prisma.$transaction(async (tx) => {
      // Troca de ID: os processos acompanham o novo ID do catálogo.
      for (const [from, to] of statusRenames) {
        await tx.process.updateMany({ where: { status: from }, data: { status: to } });
      }
      for (const [from, to] of dimensionRenames) {
        // Evita chave duplicada se o processo já tiver o ID novo.
        const already = await tx.processDimension.findMany({
          where: { dimension: to },
          select: { processId: true },
        });
        await tx.processDimension.deleteMany({
          where: { dimension: from, processId: { in: already.map((row) => row.processId) } },
        });
        await tx.processDimension.updateMany({
          where: { dimension: from },
          data: { dimension: to },
        });
      }
      if (migrated) {
        const now = new Date();
        await tx.documentMeta.upsert({
          where: { id: "global" },
          create: { id: "global", updatedAt: now },
          update: { updatedAt: now },
        });
      }

      await tx.operationalStatus.deleteMany();
      await tx.supportDimension.deleteMany();
      await tx.operationalStatus.createMany({
        data: statuses.map((status) => ({
          id: status.id,
          label: status.label,
          shortLabel: status.shortLabel,
          description: status.description,
          hex: status.hex,
          icon: status.icon,
          order: status.order,
        })),
      });
      await tx.supportDimension.createMany({
        data: dimensions.map((dimension) => ({
          id: dimension.id,
          label: dimension.label,
          shortLabel: dimension.shortLabel,
          description: dimension.description,
          icon: dimension.icon,
          order: dimension.order,
        })),
      });
    });
  } catch (error) {
    console.error("Erro ao persistir catálogo:", error);
    return Response.json({ error: "Não foi possível salvar o catálogo." }, { status: 400 });
  }

  invalidatePanoramaMeta();
  emitRealtimeEvent({ topic: "panorama-meta", type: "updated", entity: "catalog" });
  if (migrated) {
    invalidatePanoramaDocument();
    emitRealtimeEvent({ topic: "panorama", type: "updated", entity: "document" });
  }
  return Response.json({ statuses, dimensions });
}
