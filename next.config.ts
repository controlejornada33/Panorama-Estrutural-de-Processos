import type { NextConfig } from "next";

/**
 * Com REDIS_URL, o cache de `'use cache: remote'` (dados do Panorama) fica no
 * Redis e é compartilhado entre todas as instâncias. Sem ela, o Next usa o
 * cache em memória padrão — nada mais muda, então dev local funciona sem Redis.
 */
const redisCacheHandlers = process.env.REDIS_URL
  ? { remote: require.resolve("./cache-handlers/redis-cache-handler.js") }
  : undefined;

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  ...(redisCacheHandlers ? { cacheHandlers: redisCacheHandlers } : {}),
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
