// Gera src/lib/panorama/lucide-icon-names.ts com UM nome por ícone do Lucide
// (sem os aliases antigos, que apontam para o mesmo desenho).
// Rode após atualizar o lucide-react:  node scripts/generate-lucide-icons.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";

const require = createRequire(import.meta.url);
const pkgDir = dirname(require.resolve("lucide-react/package.json"));
const { version } = JSON.parse(
  readFileSync(join(pkgDir, "package.json"), "utf8"),
);
const source = readFileSync(
  join(pkgDir, "dist/esm/dynamicIconImports.mjs"),
  "utf8",
);

// "nome": () => import('./icons/arquivo.mjs')
const entries = [...source.matchAll(/"([a-z0-9-]+)":\s*\(\)\s*=>\s*import\('\.\/icons\/([a-z0-9-]+)\.mjs'\)/g)];
if (entries.length === 0) throw new Error("Formato do dynamicIconImports mudou.");

// Para cada arquivo (desenho), escolhe o nome igual ao arquivo; se não houver,
// o primeiro nome que aponta para ele.
const byFile = new Map();
for (const [, name, file] of entries) {
  const current = byFile.get(file);
  if (!current || name === file) byFile.set(file, name);
}
const names = [...byFile.values()].sort();

writeFileSync(
  new URL("../src/lib/panorama/lucide-icon-names.ts", import.meta.url),
  `// Gerado por scripts/generate-lucide-icons.mjs (lucide-react ${version}).\n` +
    `// Não edite à mão: rode o script após atualizar o lucide-react.\n` +
    `export const LUCIDE_ICON_NAMES: readonly string[] = ${JSON.stringify(names, null, 0).replace(/","/g, '",\n  "').replace(/^\[/, "[\n  ").replace(/\]$/, ",\n]")};\n`,
);
console.log(`${names.length} ícones (de ${entries.length} nomes, sem aliases).`);
