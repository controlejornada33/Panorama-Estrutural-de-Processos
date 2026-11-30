// Limpa o cache do Panorama no Redis.
// Use depois de alterar o banco por fora da aplicação (ex.: `bun run db:seed`,
// scripts SQL, restauração de backup), já que essas escritas não invalidam o cache.
//
//   bun run cache:clear
//
// Só apaga as chaves com o prefixo do app (REDIS_KEY_PREFIX, padrão "panorama");
// não mexe em outras chaves do mesmo Redis. Rate limit do login é preservado,
// a menos que se passe --all.
import "dotenv/config";
import { createClient } from "redis";

const url = process.env.REDIS_URL;
if (!url) {
  console.log("REDIS_URL não definida: não há cache no Redis para limpar.");
  console.log("(Sem Redis, o cache fica em memória e some ao reiniciar o servidor.)");
  process.exit(0);
}

const prefix = process.env.REDIS_KEY_PREFIX || "panorama";
const includeRateLimit = process.argv.includes("--all");
const patterns = [`${prefix}:next-cache:*`];
if (includeRateLimit) patterns.push(`${prefix}:rate-limit:*`);

const client = createClient({ url });
client.on("error", (error) => {
  console.error("Erro no Redis:", error.message);
  process.exit(1);
});
await client.connect();

let removed = 0;
for (const pattern of patterns) {
  // SCAN em vez de KEYS: não trava o Redis com muitas chaves.
  for await (const keys of client.scanIterator({ MATCH: pattern, COUNT: 500 })) {
    const batch = Array.isArray(keys) ? keys : [keys];
    if (batch.length > 0) removed += await client.unlink(batch);
  }
}

await client.quit();
console.log(
  `Cache limpo: ${removed} ${removed === 1 ? "chave removida" : "chaves removidas"}` +
    (includeRateLimit ? " (incluindo rate limit)." : "."),
);
