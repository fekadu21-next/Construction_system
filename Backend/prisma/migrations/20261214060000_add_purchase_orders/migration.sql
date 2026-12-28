-- Purchase orders & rental agreements (procurement commitment registry)
CREATE TABLE IF NOT EXISTS "purchase_orders" (
    "id" TEXT NOT NULL,
    "orderNumber" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "projectId" TEXT NOT NULL,
    "supplierId" TEXT,
    "supplierName" TEXT,
    "materialRequestId" TEXT,
    "equipmentRequestId" TEXT,
    "equipmentId" TEXT,
    "subtotalETB" DECIMAL(15,2) NOT NULL DEFAULT 0.00,
    "vatRatePercent" DECIMAL(6,2) NOT NULL DEFAULT 15.00,
    "vatAmountETB" DECIMAL(15,2) NOT NULL DEFAULT 0.00,
    "totalETB" DECIMAL(15,2) NOT NULL DEFAULT 0.00,
    "deliveryDate" TIMESTAMP(3),
    "periodStartDate" TIMESTAMP(3),
    "periodEndDate" TIMESTAMP(3),
    "notes" TEXT,
    "terms" JSONB DEFAULT '[]',
    "history" JSONB DEFAULT '[]',
    "requiresGmApproval" BOOLEAN NOT NULL DEFAULT false,
    "gmDecision" TEXT,
    "gmDecisionNotes" TEXT,
    "gmApprovedById" TEXT,
    "gmApprovedAt" TIMESTAMP(3),
    "issuedById" TEXT,
    "issuedAt" TIMESTAMP(3),
    "closedById" TEXT,
    "closedAt" TIMESTAMP(3),
    "receivedAt" TIMESTAMP(3),
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "purchase_orders_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "purchase_orders_orderNumber_key" ON "purchase_orders"("orderNumber");
CREATE INDEX IF NOT EXISTS "purchase_orders_projectId_idx" ON "purchase_orders"("projectId");
CREATE INDEX IF NOT EXISTS "purchase_orders_status_idx" ON "purchase_orders"("status");
CREATE INDEX IF NOT EXISTS "purchase_orders_kind_idx" ON "purchase_orders"("kind");
CREATE INDEX IF NOT EXISTS "purchase_orders_supplierId_idx" ON "purchase_orders"("supplierId");
CREATE INDEX IF NOT EXISTS "purchase_orders_createdAt_idx" ON "purchase_orders"("createdAt");

ALTER TABLE "purchase_orders" ADD CONSTRAINT "purchase_orders_projectId_fkey"
    FOREIGN KEY ("projectId") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "purchase_orders" ADD CONSTRAINT "purchase_orders_supplierId_fkey"
    FOREIGN KEY ("supplierId") REFERENCES "suppliers"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "purchase_orders" ADD CONSTRAINT "purchase_orders_materialRequestId_fkey"
    FOREIGN KEY ("materialRequestId") REFERENCES "material_requests"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "purchase_orders" ADD CONSTRAINT "purchase_orders_equipmentRequestId_fkey"
    FOREIGN KEY ("equipmentRequestId") REFERENCES "equipment_requests"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "purchase_orders" ADD CONSTRAINT "purchase_orders_equipmentId_fkey"
    FOREIGN KEY ("equipmentId") REFERENCES "equipment"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "purchase_orders" ADD CONSTRAINT "purchase_orders_createdById_fkey"
    FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE IF NOT EXISTS "purchase_order_lines" (
    "id" TEXT NOT NULL,
    "purchaseOrderId" TEXT NOT NULL,
    "itemName" TEXT NOT NULL,
    "description" TEXT,
    "quantity" DECIMAL(12,2) NOT NULL,
    "unit" TEXT NOT NULL DEFAULT 'PCS',
    "unitRateETB" DECIMAL(15,2) NOT NULL DEFAULT 0.00,
    "lineTotalETB" DECIMAL(15,2) NOT NULL DEFAULT 0.00,
    "receivedQuantity" DECIMAL(12,2) NOT NULL DEFAULT 0.00,
    "materialRequestItemId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "purchase_order_lines_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "purchase_order_lines_purchaseOrderId_idx" ON "purchase_order_lines"("purchaseOrderId");

ALTER TABLE "purchase_order_lines" ADD CONSTRAINT "purchase_order_lines_purchaseOrderId_fkey"
    FOREIGN KEY ("purchaseOrderId") REFERENCES "purchase_orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;
