-- CreateTable
CREATE TABLE "action_step" (
    "id" TEXT NOT NULL,
    "actionId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "responsible" TEXT NOT NULL,
    "dueDate" TEXT NOT NULL,
    "done" BOOLEAN NOT NULL DEFAULT false,
    "order" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "action_step_pkey" PRIMARY KEY ("actionId","id")
);

-- AddForeignKey
ALTER TABLE "action_step" ADD CONSTRAINT "action_step_actionId_fkey" FOREIGN KEY ("actionId") REFERENCES "action"("id") ON DELETE CASCADE ON UPDATE CASCADE;
