import { PrismaClient } from "@prisma/client";
import { AsyncLocalStorage } from "node:async_hooks";
import dotenv from "dotenv";
import { fileURLToPath } from "node:url";
import path from "node:path";

// Ensure .env is loaded even if prisma.js is imported directly
const configDir = path.dirname(fileURLToPath(import.meta.url));
const envPath = path.resolve(configDir, "../.env");
if (!process.env.DATABASE_URL) {
  dotenv.config({ path: envPath });
}

function getSanitizedDbUrl() {
  let url = process.env.DATABASE_URL || process.env.DIRECT_URL;
  if (!url) return url;
  // Use Supabase transaction pooler (port 6543) with pgbouncer=true to avoid
  // connection timeouts on port 5432.
  if (url.includes("pooler.supabase.com:5432")) {
    url = url.replace("pooler.supabase.com:5432", "pooler.supabase.com:6543");
  }
  if (url.includes("pooler.supabase.com:6543")) {
    const sep = url.includes("?") ? "&" : "?";
    if (!url.includes("pgbouncer=")) {
      url += `${sep}pgbouncer=true`;
    }
    if (!url.includes("sslmode")) {
      url += "&sslmode=no-verify";
    }
    if (/connection_limit=\d+/.test(url)) {
      url = url.replace(/connection_limit=\d+/, "connection_limit=5");
    } else {
      url += "&connection_limit=5";
    }
    if (/pool_timeout=\d+/.test(url)) {
      url = url.replace(/pool_timeout=\d+/, "pool_timeout=30");
    } else {
      url += "&pool_timeout=30";
    }
    if (!url.includes("connect_timeout=")) {
      url += "&connect_timeout=30";
    }
    if (!url.includes("socket_timeout=")) {
      url += "&socket_timeout=30";
    }
  }
  return url;
}

const prismaClientSingleton = () => {
  const url = getSanitizedDbUrl();
  const instance = new PrismaClient({
    datasources: url
      ? {
          db: {
            url,
          },
        }
      : undefined,
    transactionOptions: {
      maxWait: 10000,
      timeout: 25000,
    },
    log:
      process.env.NODE_ENV === "development"
        ? [{ level: "error", emit: "event" }, "warn"]
        : [{ level: "error", emit: "event" }],
  });

  instance.$on("error", (event) => {
    const msg = event?.message || "";
    // Supabase pooler closes idle TCP sockets (Os code 10054); Prisma reconnects automatically.
    if (msg.includes("10054") || msg.includes("ConnectionReset")) return;
    console.error("prisma:error", msg);
  });

  return instance;
};

const client = globalThis.prismaGlobal ?? prismaClientSingleton();

// Per-request query counting (enabled with PRISMA_LOG_QUERIES=true). Used by the
// perf middleware to report DB query counts without adding overhead when off.
export const prismaQueryStorage = new AsyncLocalStorage();

if (process.env.PRISMA_LOG_QUERIES === "true") {
  client.$on("query", (event) => {
    const store = prismaQueryStorage.getStore();
    if (store) store.queryCount += 1;
    if (event.duration > 250) {
      console.log(`[prisma-slow] ${event.duration}ms ${event.query.slice(0, 240)}`);
    }
  });
}

export function getPrismaQueryCount() {
  return prismaQueryStorage.getStore()?.queryCount || 0;
}

// Retry wrapper for transient database errors (deadlocks, connection resets,
// pooler timeouts). The remote Supabase pooler occasionally returns 40P01
// deadlocks or P1001 connection errors under concurrent load. Retrying with
// backoff avoids surfacing these to the user as page load failures.
const RETRYABLE_CODES = new Set(["P1001", "P2028", "40P01"]);

export async function withDbRetry(fn, { maxRetries = 3, baseDelayMs = 300 } = {}) {
  let lastError;
  for (let attempt = 0; attempt < maxRetries; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;
      const code = error.code || (error.meta && error.meta.code) || "";
      const isRetryable = RETRYABLE_CODES.has(code) || error.message.includes("ConnectionReset") || error.message.includes("deadlock");
      if (!isRetryable || attempt === maxRetries - 1) break;
      const delay = baseDelayMs * Math.pow(2, attempt) + Math.floor(Math.random() * 200);
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }
  throw lastError;
}

// Provide compatibility aliases between singular and plural/snake_case model access
const modelAliases = {
  attendances: "attendance",
  employees: "employee",
  materials: "material",
  suppliers: "supplier",
  notifications: "notification",
  leave_requests: "leaveRequest",
  stock_movements: "stockMovement",
  material_categories: "materialCategory",
  daily_site_activities: "dailySiteActivity",
};

const prisma = new Proxy(client, {
  get(target, prop, receiver) {
    if (prop in target) {
      return Reflect.get(target, prop, receiver);
    }
    const alias = modelAliases[prop];
    if (alias && alias in target) {
      return Reflect.get(target, alias, receiver);
    }
    return Reflect.get(target, prop, receiver);
  },
});

// Backward-compatible aliases for repositories accessing models with plural names
if (!prisma.employees) prisma.employees = prisma.employee;
if (!prisma.attendances) prisma.attendances = prisma.attendance;
if (!prisma.notifications) prisma.notifications = prisma.notification;
if (!prisma.materials) prisma.materials = prisma.material;

// Idempotent startup column guard: only runs missing DDL sequentially after a single lightweight check
if (!globalThis.__schemaColumnsEnsured) {
  globalThis.__schemaColumnsEnsured = true;
  (async () => {
    try {
      const checks = await client.$queryRawUnsafe(`
        SELECT
          EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'materials' AND column_name = 'unitPrice') AS has_mat_price,
          EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'stock_movements' AND column_name = 'costCode') AS has_mv_cost_code,
          EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'projects' AND column_name = 'city') AS has_proj_city,
          EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'notifications' AND column_name = 'checkpoint') AS has_notif_checkpoint,
          EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'purchase_orders') AS has_po_table,
          EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'purchase_order_lines') AS has_po_lines_table
      `);
      const row = checks?.[0];
      if (row?.has_mat_price && row?.has_mv_cost_code && row?.has_proj_city && row?.has_notif_checkpoint && row?.has_po_table && row?.has_po_lines_table) {
        return;
      }

      const statements = [
        'ALTER TABLE public.materials ADD COLUMN IF NOT EXISTS "unitPrice" DECIMAL(15, 2) NOT NULL DEFAULT 0.00',
        'ALTER TABLE public.stock_movements ADD COLUMN IF NOT EXISTS "unitPrice" DECIMAL(15, 2)',
        'ALTER TABLE public.stock_movements ADD COLUMN IF NOT EXISTS "totalCost" DECIMAL(15, 2)',
        'ALTER TABLE public.stock_movements ADD COLUMN IF NOT EXISTS "sivNumber" TEXT',
        'ALTER TABLE public.stock_movements ADD COLUMN IF NOT EXISTS "materialRequestId" TEXT',
        'ALTER TABLE public.stock_movements ADD COLUMN IF NOT EXISTS "materialRequestItemId" TEXT',
        'ALTER TABLE public.stock_movements ADD COLUMN IF NOT EXISTS "recipientName" TEXT',
        'ALTER TABLE public.stock_movements ADD COLUMN IF NOT EXISTS "binLocation" TEXT',
        'ALTER TABLE public.stock_movements ADD COLUMN IF NOT EXISTS "gatePassRef" TEXT',
        'ALTER TABLE public.stock_movements ADD COLUMN IF NOT EXISTS "costCode" TEXT',
        'ALTER TABLE public.projects ADD COLUMN IF NOT EXISTS "projectType" TEXT',
        'ALTER TABLE public.projects ADD COLUMN IF NOT EXISTS "region" TEXT',
        'ALTER TABLE public.projects ADD COLUMN IF NOT EXISTS "city" TEXT',
        'ALTER TABLE public.notifications ADD COLUMN IF NOT EXISTS "location" TEXT',
        'ALTER TABLE public.notifications ADD COLUMN IF NOT EXISTS "ownership" TEXT',
        'ALTER TABLE public.notifications ADD COLUMN IF NOT EXISTS "checkpoint" TEXT',
        'CREATE INDEX IF NOT EXISTS "notifications_ownership_idx" ON public.notifications("ownership")',
        'CREATE INDEX IF NOT EXISTS "notifications_checkpoint_idx" ON public.notifications("checkpoint")',
        `ALTER TYPE "MovementType" ADD VALUE IF NOT EXISTS 'RETURN'`,
        `ALTER TYPE "MovementType" ADD VALUE IF NOT EXISTS 'ADJUSTMENT'`,
        `CREATE TABLE IF NOT EXISTS public.purchase_orders (
          id TEXT PRIMARY KEY,
          "orderNumber" TEXT UNIQUE NOT NULL,
          kind TEXT NOT NULL,
          status TEXT NOT NULL DEFAULT 'DRAFT',
          "projectId" TEXT NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
          "supplierId" TEXT REFERENCES public.suppliers(id) ON DELETE SET NULL,
          "supplierName" TEXT,
          "materialRequestId" TEXT REFERENCES public.material_requests(id) ON DELETE SET NULL,
          "equipmentRequestId" TEXT REFERENCES public.equipment_requests(id) ON DELETE SET NULL,
          "equipmentId" TEXT REFERENCES public.equipment(id) ON DELETE SET NULL,
          "subtotalETB" DECIMAL(15, 2) NOT NULL DEFAULT 0.00,
          "vatRatePercent" DECIMAL(6, 2) NOT NULL DEFAULT 15.00,
          "vatAmountETB" DECIMAL(15, 2) NOT NULL DEFAULT 0.00,
          "totalETB" DECIMAL(15, 2) NOT NULL DEFAULT 0.00,
          "deliveryDate" TIMESTAMP(3),
          "periodStartDate" TIMESTAMP(3),
          "periodEndDate" TIMESTAMP(3),
          notes TEXT,
          terms JSONB DEFAULT '[]'::jsonb,
          history JSONB DEFAULT '[]'::jsonb,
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
          "createdById" TEXT REFERENCES public.users(id) ON DELETE SET NULL,
          "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
        )`,
        `CREATE TABLE IF NOT EXISTS public.purchase_order_lines (
          id TEXT PRIMARY KEY,
          "purchaseOrderId" TEXT NOT NULL REFERENCES public.purchase_orders(id) ON DELETE CASCADE,
          "itemName" TEXT NOT NULL,
          description TEXT,
          quantity DECIMAL(12, 2) NOT NULL,
          unit TEXT NOT NULL DEFAULT 'PCS',
          "unitRateETB" DECIMAL(15, 2) NOT NULL DEFAULT 0.00,
          "lineTotalETB" DECIMAL(15, 2) NOT NULL DEFAULT 0.00,
          "receivedQuantity" DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
          "materialRequestItemId" TEXT,
          "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
        )`,
      ];
      for (const sql of statements) {
        await client.$executeRawUnsafe(sql);
      }
    } catch (err) {
      console.warn("Schema column guard warning:", err.message);
    }
  })();
}

export default prisma;

if (process.env.NODE_ENV !== "production") globalThis.prismaGlobal = client;

