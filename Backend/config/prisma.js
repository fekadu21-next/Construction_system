import { PrismaClient } from "@prisma/client";
import dotenv from "dotenv";
import { fileURLToPath } from "node:url";
import path from "node:path";

// Ensure .env is loaded even if prisma.js is imported directly
const configDir = path.dirname(fileURLToPath(import.meta.url));
const envPath = path.resolve(configDir, "../.env");
dotenv.config({ path: envPath, override: true });

function getSanitizedDbUrl() {
  let url = process.env.DATABASE_URL || process.env.DIRECT_URL;
  if (url && url.includes("pooler.supabase.com:5432")) {
    url = url.replace("pooler.supabase.com:5432", "pooler.supabase.com:6543");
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
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });
};

const prisma = globalThis.prismaGlobal ?? prismaClientSingleton();

// Backward-compatible aliases for repositories accessing models with plural names
if (!prisma.employees) prisma.employees = prisma.employee;
if (!prisma.attendances) prisma.attendances = prisma.attendance;
if (!prisma.notifications) prisma.notifications = prisma.notification;
if (!prisma.materials) prisma.materials = prisma.material;

export default prisma;

if (process.env.NODE_ENV !== "production") globalThis.prismaGlobal = prisma;

