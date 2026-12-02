-- CreateTable
CREATE TABLE "work_shift" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "work_shift_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "process_headcount_target" (
    "processId" TEXT NOT NULL,
    "target" INTEGER NOT NULL,

    CONSTRAINT "process_headcount_target_pkey" PRIMARY KEY ("processId")
);

-- CreateTable
CREATE TABLE "process_headcount" (
    "processId" TEXT NOT NULL,
    "shiftId" TEXT NOT NULL,
    "people" INTEGER NOT NULL,

    CONSTRAINT "process_headcount_pkey" PRIMARY KEY ("processId","shiftId")
);

-- CreateIndex
CREATE INDEX "process_headcount_shiftId_idx" ON "process_headcount"("shiftId");

-- AddForeignKey
ALTER TABLE "process_headcount" ADD CONSTRAINT "process_headcount_shiftId_fkey" FOREIGN KEY ("shiftId") REFERENCES "work_shift"("id") ON DELETE CASCADE ON UPDATE CASCADE;

