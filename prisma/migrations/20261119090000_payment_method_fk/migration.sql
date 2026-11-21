-- CreateIndex
CREATE INDEX "payment_method_idx" ON "payment"("method");

-- AddForeignKey
ALTER TABLE "payment" ADD CONSTRAINT "payment_method_fkey" FOREIGN KEY ("method") REFERENCES "payment_method"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
