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
  if (url) {
    // Use Supabase transaction pooler (port 6543) with pgbouncer=true to avoid
    // connection timeouts on port 5432.
    url = url.replace("pooler.supabase.com:5432", "pooler.supabase.com:6543");
    if (url.includes("pooler.supabase.com:6543") && !url.includes("pgbouncer=")) {
      url += (url.includes("?") ? "&" : "?") + "pgbouncer=true";
    }
    if (!url.includes("sslmode")) {
      url += (url.includes("?") ? "&" : "?") + "sslmode=no-verify";
    }
  }
  return url;
}

const prismaClientSingleton = () => {
  const url = getSanitizedDbUrl();
  return new PrismaClient({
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
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });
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

export default prisma;

if (process.env.NODE_ENV !== "production") globalThis.prismaGlobal = client;

