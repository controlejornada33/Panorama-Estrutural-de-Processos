-- Remove o documento JSON legado (dados do protótipo, por usuário).
PRAGMA foreign_keys=off;
DROP TABLE IF EXISTS "panorama_data";
PRAGMA foreign_keys=on;

-- Modelo relacional compartilhado, pronto para PostgreSQL.
CREATE TABLE "area" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "color" TEXT NOT NULL,
    "order" INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE "process" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "areaId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "icon" TEXT NOT NULL,
    "manager" TEXT NOT NULL,
    "scope" TEXT NOT NULL,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "process_areaId_fkey" FOREIGN KEY ("areaId") REFERENCES "area" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "process_dimension" (
    "processId" TEXT NOT NULL,
    "dimension" TEXT NOT NULL,
    PRIMARY KEY ("processId", "dimension"),
    CONSTRAINT "process_dimension_processId_fkey" FOREIGN KEY ("processId") REFERENCES "process" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "action" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "areaId" TEXT NOT NULL,
    "processId" TEXT NOT NULL,
    "problem" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "responsible" TEXT NOT NULL,
    "priority" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "startDate" TEXT NOT NULL,
    "dueDate" TEXT NOT NULL,
    "progress" INTEGER NOT NULL,
    "notes" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL,
    CONSTRAINT "action_areaId_fkey" FOREIGN KEY ("areaId") REFERENCES "area" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "action_processId_fkey" FOREIGN KEY ("processId") REFERENCES "process" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "process_areaId_idx" ON "process"("areaId");
CREATE INDEX "action_areaId_idx" ON "action"("areaId");
CREATE INDEX "action_processId_idx" ON "action"("processId");
