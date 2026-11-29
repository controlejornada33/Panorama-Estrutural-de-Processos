import "dotenv/config";
import { PrismaLibSql } from "@prisma/adapter-libsql";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  throw new Error("DATABASE_URL is not set");
}

/**
 * SQLite/libSQL hoje; PostgreSQL automaticamente quando DATABASE_URL usar
 * `postgres://` ou `postgresql://`. Para migrar de vez:
 *   1. trocar `provider` em prisma/schema.prisma para "postgresql"
 *   2. `bun run db:generate` e `bunx prisma migrate deploy`
 * Nenhuma consulta ou modelo precisa mudar.
 */
const isPostgres = /^postgres(?:ql)?:\/\//i.test(databaseUrl);
const adapter = isPostgres
  ? new PrismaPg(databaseUrl)
  : new PrismaLibSql({ url: databaseUrl });

const globalForPrisma = globalThis as unknown as {
  prisma?: PrismaClient;
};

export const prisma = globalForPrisma.prisma ?? new PrismaClient({ adapter });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
