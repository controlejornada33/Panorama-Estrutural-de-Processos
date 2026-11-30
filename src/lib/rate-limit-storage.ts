import type { BetterAuthOptions } from "better-auth";
import { getRedis, REDIS_PREFIX } from "@/lib/redis";

/**
 * Armazenamento do rate limit do Better Auth.
 *
 * Com Redis, o limite vale para todas as instâncias (ex.: 5 tentativas de login
 * por minuto no total, não 5 por servidor). A contagem e o teste acontecem num
 * único passo atômico (INCR + EXPIRE NX), como o Better Auth exige.
 *
 * Se o Redis estiver fora do ar, usa um contador em memória: o limite continua
 * valendo (por instância) em vez de liberar tudo.
 */

type RateLimitStorage = NonNullable<
  NonNullable<BetterAuthOptions["rateLimit"]>["customStorage"]
>;

const memory = new Map<string, { count: number; resetAt: number }>();

function consumeInMemory(key: string, window: number, max: number) {
  const now = Date.now();
  const current = memory.get(key);
  if (!current || current.resetAt <= now) {
    memory.set(key, { count: 1, resetAt: now + window * 1000 });
    return { allowed: true, retryAfter: null };
  }
  if (current.count >= max) {
    return {
      allowed: false,
      retryAfter: Math.max(1, Math.ceil((current.resetAt - now) / 1000)),
    };
  }
  current.count += 1;
  return { allowed: true, retryAfter: null };
}

export const rateLimitStorage: RateLimitStorage = {
  async consume(key, { window, max }) {
    const redis = await getRedis();
    if (!redis) return consumeInMemory(key, window, max);

    const redisKey = `${REDIS_PREFIX}:rate-limit:${key}`;
    try {
      const [count, ttl] = (await redis
        .multi()
        .incr(redisKey)
        .expire(redisKey, window, "NX")
        .ttl(redisKey)
        .exec()) as unknown as [number, number, number];

      if (count <= max) return { allowed: true, retryAfter: null };
      return { allowed: false, retryAfter: ttl > 0 ? ttl : window };
    } catch {
      return consumeInMemory(key, window, max);
    }
  },
};
