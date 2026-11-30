-- CreateTable
CREATE TABLE "user_area" (
    "userId" TEXT NOT NULL,
    "areaId" TEXT NOT NULL,
    "access" TEXT NOT NULL DEFAULT 'edit',

    CONSTRAINT "user_area_pkey" PRIMARY KEY ("userId","areaId")
);

-- CreateTable
CREATE TABLE "user_process" (
    "userId" TEXT NOT NULL,
    "processId" TEXT NOT NULL,
    "access" TEXT NOT NULL DEFAULT 'edit',

    CONSTRAINT "user_process_pkey" PRIMARY KEY ("userId","processId")
);

-- CreateIndex
CREATE INDEX "user_area_areaId_idx" ON "user_area"("areaId");

-- CreateIndex
CREATE INDEX "user_process_processId_idx" ON "user_process"("processId");

-- AddForeignKey
ALTER TABLE "user_area" ADD CONSTRAINT "user_area_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_process" ADD CONSTRAINT "user_process_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Perfis: o antigo "user" (acesso total ao Panorama) passa a ser "manager".
-- O novo "user" é restrito às áreas e processos atribuídos no cadastro.
UPDATE "user" SET "role" = 'manager' WHERE "role" IS NULL OR "role" = 'user';
