-- CreateTable
CREATE TABLE "change_log" (
    "id" TEXT NOT NULL,
    "at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "userId" TEXT,
    "userName" TEXT NOT NULL DEFAULT '',
    "entity" TEXT NOT NULL,
    "entityId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "areaId" TEXT,
    "processId" TEXT,
    "before" JSONB,
    "after" JSONB,

    CONSTRAINT "change_log_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "change_log_entity_entityId_at_idx" ON "change_log"("entity", "entityId", "at");

-- CreateIndex
CREATE INDEX "change_log_at_idx" ON "change_log"("at");
