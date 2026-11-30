-- Relógio global do documento (atualizado a cada escrita).
CREATE TABLE "document_meta" (
    "id" TEXT NOT NULL PRIMARY KEY DEFAULT 'global',
    "updatedAt" DATETIME NOT NULL
);
INSERT INTO "document_meta" ("id", "updatedAt") VALUES ('global', '2026-01-01T00:00:00.000Z');
