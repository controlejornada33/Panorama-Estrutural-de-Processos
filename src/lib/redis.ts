import { createClient } from "redis";

/**
 * Cliente Redis da aplicação (rate limit do login, utilitários de cache).
 * Opcional: sem `REDIS_URL`, `getRedis()` devolve `null` e tudo segue sem Redis.
 * O cache do Next (`'use cache: remote'`) usa o handler em
 * `cache-handlers/redis-cache-handler.js`, com conexão própria.
 */
type Client = ReturnType<typeof createClient>;

const globalForRedis = globalThis as unknown as {
  redisClient?: Promise<Client | null>;
  redisErrorLoggedAt?: number;
};

export const REDIS_PREFIX = process.env.REDIS_KEY_PREFIX || "panorama";

function logError(message: string, error: unknown) {
  const now = Date.now();
  if (now - (globalForRedis.redisErrorLoggedAt ?? 0) < 30_000) return;
  globalForRedis.redisErrorLoggedAt = now;
  console.warn(
    `[redis] ${message}:`,
    error instanceof Error ? error.message : error,
  );
}

export function isRedisConfigured() {
  return Boolean(process.env.REDIS_URL);
}

export async function getRedis(): Promise<Client | null> {
  if (!process.env.REDIS_URL) return null;

  if (!globalForRedis.redisClient) {
    const redisUrl = process.env.REDIS_URL;
    const hostname = new URL(redisUrl).hostname;

    const client = createClient({
      url: redisUrl,
      socket: {
        tls: true,
        servername: hostname,
        connectTimeout: 2_000,
        reconnectStrategy: (retries) => Math.min(retries * 200, 5_000),
      },
    });

    client.on("error", (error) => logError("Erro no Redis", error));

    globalForRedis.redisClient = client.connect().catch((error) => {
      logError("Não foi possível conectar ao Redis", error);
      globalForRedis.redisClient = undefined;
      return null;
    });
  }

  const client = await globalForRedis.redisClient;
  return client?.isReady ? client : null;
}