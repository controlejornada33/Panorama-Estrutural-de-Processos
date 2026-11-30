import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { panoramaDataSchema } from "@/lib/panorama/schema";
import {
  getPanoramaDocument,
  invalidatePanoramaDocument,
  readPanoramaDocument,
} from "@/lib/panorama/server/data";
import { emitRealtimeEvent } from "@/lib/realtime";

async function currentUserId(): Promise<string | null> {
  const session = await auth.api.getSession({ headers: await headers() });
  return session?.user?.id ?? null;
}

function unauthorized() {
  return Response.json({ error: "Não autenticado." }, { status: 401 });
}

export async function GET() {
  if (!(await currentUserId())) return unauthorized();

  // Leitura com cache compartilhado (Redis quando configurado).
  const data = await getPanoramaDocument();
  return Response.json({
    data,
    updatedAt: data.updatedAt,
  });
}

export async function PUT(request: Request) {
  if (!(await currentUserId())) return unauthorized();

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "JSON inválido." }, { status: 400 });
  }

  const parsed = panoramaDataSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      { error: "Dados inválidos.", issues: parsed.error.issues },
      { status: 400 },
    );
  }

  const document = parsed.data;
  const now = new Date();

  try {
    await prisma.$transaction(async (tx) => {
      // Substituição completa do documento (última escrita vence).
      await tx.action.deleteMany();
      await tx.processDimension.deleteMany();
      await tx.process.deleteMany();
      await tx.area.deleteMany();

      await tx.area.createMany({
        data: document.areas.map((area, index) => ({
          id: area.id,
          name: area.name,
          color: area.color,
          order: index,
        })),
      });

      await tx.process.createMany({
        data: document.processes.map((process) => ({
          id: process.id,
          areaId: process.areaId,
          name: process.name,
          status: process.status,
          icon: process.icon,
          manager: process.manager,
          scope: process.scope,
          updatedAt: new Date(process.updatedAt),
        })),
      });

      await tx.processDimension.createMany({
        data: document.processes.flatMap((process) =>
          process.dimensions.map((dimension) => ({
            processId: process.id,
            dimension,
          })),
        ),
      });

      await tx.action.createMany({
        data: document.actions.map((action) => ({
          id: action.id,
          processId: action.processId,
          areaId: action.areaId,
          problem: action.problem,
          action: action.action,
          responsible: action.responsible,
          priority: action.priority,
          status: action.status,
          startDate: action.startDate,
          dueDate: action.dueDate,
          progress: action.progress,
          notes: action.notes,
          createdAt: new Date(action.createdAt),
        })),
      });

      await tx.documentMeta.upsert({
        where: { id: "global" },
        create: { id: "global", updatedAt: now },
        update: { updatedAt: now },
      });
    });
  } catch (error) {
    console.error("Erro ao persistir panorama:", error);
    return Response.json(
      { error: "Não foi possível salvar. Verifique IDs e vínculos." },
      { status: 400 },
    );
  }

  // Expira o cache na hora e responde com o que acabou de ser salvo.
  invalidatePanoramaDocument();
  // Notifica outras sessões/instâncias em tempo real.
  emitRealtimeEvent({ topic: "panorama", type: "updated", entity: "document" });
  return Response.json({
    data: await readPanoramaDocument(),
    updatedAt: now.toISOString(),
  });
}
