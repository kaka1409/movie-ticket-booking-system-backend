-- CreateTable
CREATE TABLE "ticket_modification" (
    "id" UUID NOT NULL,
    "ticket_id" UUID NOT NULL,
    "actor_id" UUID NOT NULL,
    "from_showtime_id" UUID NOT NULL,
    "to_showtime_id" UUID NOT NULL,
    "from_seat_ids" TEXT[],
    "to_seat_ids" TEXT[],
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ticket_modification_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ticket_modification_ticket_id_key" ON "ticket_modification"("ticket_id");

-- AddForeignKey
ALTER TABLE "ticket_modification" ADD CONSTRAINT "ticket_modification_ticket_id_fkey" FOREIGN KEY ("ticket_id") REFERENCES "ticket"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ticket_modification" ADD CONSTRAINT "ticket_modification_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
