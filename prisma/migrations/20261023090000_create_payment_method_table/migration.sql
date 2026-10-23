-- CreateTable
CREATE TABLE "payment_method" (
    "id" "PaymentMethod" NOT NULL,
    "name_en" TEXT NOT NULL,
    "name_vi" TEXT,
    "description_en" TEXT NOT NULL,
    "description_vi" TEXT,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "payment_method_pkey" PRIMARY KEY ("id")
);

-- Baseline catalog. `simulated` is usable here only because the previous
-- migration added it to the "PaymentMethod" enum: PostgreSQL refuses to use a
-- new enum value in the transaction that adds it.
INSERT INTO "payment_method" (
    "id", "name_en", "name_vi", "description_en", "description_vi", "sort_order"
) VALUES
    ('simulated', 'Simulated Payment', 'Thanh toán mô phỏng',
     'Demo flow — no real money moves', 'Luồng demo — không phát sinh giao dịch thật', 0),
    ('momo', 'MoMo E-Wallet', 'Ví MoMo',
     'Fast & Secure', 'Nhanh & an toàn', 1),
    ('vnpay', 'VNPAY', 'VNPAY',
     'Bank Transfer', 'Chuyển khoản ngân hàng', 2);
