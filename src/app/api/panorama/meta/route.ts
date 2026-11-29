import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { panoramaMetaSchema } from "@/lib/panorama/schema";

async function currentUserId(): Promise<string | null> {
  const session = await auth.api.getSession({ headers: await headers() });
  return session?.user?.id ?? null;
}

function unauthorized() {
  return Response.json({ error: "Não autenticado." }, { status: 401 });
}

export async function GET() {
  if (!(await currentUserId())) return unauthorized();

  const [statuses, dimensions] = await Promise.all([
    prisma.operationalStatus.findMany({ orderBy: [{ order: "asc" }, { id: "asc" }] }),
    prisma.supportDimension.findMany({ orderBy: [{ order: "asc" }, { id: "asc" }] }),
  ]);

  return Response.json({
    statuses: statuses.map((status) => ({
      id: status.id,
      label: status.label,
      shortLabel: status.shortLabel,
      description: status.description,
      hex: status.hex,
      icon: status.icon,
      order: status.order,
    })),
    dimensions: dimensions.map((dimension) => ({
      id: dimension.id,
      label: dimension.label,
      shortLabel: dimension.shortLabel,
      description: dimension.description,
      icon: dimension.icon,
      order: dimension.order,
    })),
  });
}

/** Substitui o catálogo global (criação/edição/exclusão em uma escrita). */
export async function PUT(request: Request) {
  if (!(await currentUserId())) return unauthorized();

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

  const { statuses, dimensions } = parsed.data;

  try {
    await prisma.$transaction(async (tx) => {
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

  return Response.json({ statuses, dimensions });
}
