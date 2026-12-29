import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";

import pool from "./config/db.js";
import authRoutes from "./routes/authRoutes.js";
import userRoutes from "./routes/general-manager/userRoutes.js";
import projectRoutes from "./routes/general-manager/projectRoutes.js";
import dashboardRoutes from "./routes/general-manager/dashboardRoutes.js";
import hrRoutes from "./routes/hr/hrRoutes.js";
import notificationRoutes from "./routes/notificationRoutes.js";
import supervisorRoutes from "./routes/supervisor/supervisorRoutes.js";
import accountantRoutes from "./routes/accountant/accountantRoutes.js";
import aiRoutes from "./routes/aiRoutes.js";
import preferencesRoutes from "./routes/preferencesRoutes.js";
import projectManagerRoutes from "./routes/project-manager/projectManagerRoutes.js";
import siteEngineerRoutes from "./routes/site-engineer/siteEngineerRoutes.js";
import materialRoutes from "./routes/procurement/materialRoutes.js";
import supplierRoutes from "./routes/procurement/supplierRoutes.js";
import procurementDashboardRoutes from "./routes/procurement/dashboardRoutes.js";
import equipmentRoutes from "./routes/procurement/equipmentRoutes.js";
import procurementIntegrationRoutes from "./routes/procurement/integrationRoutes.js";
import procurementRequestRoutes from "./routes/procurement/requestRoutes.js";
import procurementPurchaseOrderRoutes from "./routes/procurement/purchaseOrderRoutes.js";
import procurementGoodsReceivingRoutes from "./routes/procurement/goodsReceivingRoutes.js";
import procurementIssuanceRoutes from "./routes/procurement/issuanceRoutes.js";
import procurementReportsRoutes from "./routes/procurement/reportsRoutes.js";
import { authenticate } from "./middlewares/authMiddleware.js";
import { responseCache } from "./middlewares/responseCache.js";
import { prismaQueryStorage } from "./config/prisma.js";
import prisma from "./config/prisma.js";

const app = express();

// Middleware
app.use(
  cors({
    origin: true,
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "X-Force-Refresh", "Cache-Control", "Pragma"],
    allowedHeaders: ["Content-Type", "Authorization", "Cache-Control", "X-Force-Refresh"],
  })
);
app.use(cookieParser());
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ limit: "10mb", extended: true }));

// Per-request query count/timing (only when PRISMA_LOG_QUERIES=true).
app.use((req, res, next) => {
  if (process.env.PRISMA_LOG_QUERIES !== "true") return next();
  const start = process.hrtime.bigint();
  const store = { queryCount: 0 };
  prismaQueryStorage.run(store, () => {
    res.on("finish", () => {
      const ms = Number(process.hrtime.bigint() - start) / 1e6;
      console.log(`[perf] ${req.method} ${req.originalUrl} ${ms.toFixed(0)}ms queries=${store.queryCount} status=${res.statusCode}`);
    });
    next();
  });
});

app.use(responseCache);

// Log requests in development
if (process.env.NODE_ENV !== "production") {
  app.use((req, res, next) => {
    console.log(`${req.method} ${req.path}`);
    next();
  });
}

// Root route
app.get("/", (req, res) => {
  res.json({
    success: true,
    message: "Welcome to the Supabase Express API!",
  });
});

// Backend health check
app.get("/api/health", (req, res) => {
  res.json({
    success: true,
    message: "Backend is running",
  });
});

// Test the actual PostgreSQL database
app.get("/api/db-test", async (req, res, next) => {
  try {
    const result = await pool.query(`
      SELECT
        current_database() AS database_name,
        NOW() AS server_time
    `);

    res.json({
      success: true,
      message: "Database query successful",
      database: result.rows[0].database_name,
      serverTime: result.rows[0].server_time,
    });
  } catch (error) {
    next(error);
  }
});

// Authentication routes
app.use("/api/auth", authRoutes);

// User management routes (General Manager only)
app.use("/api/users", userRoutes);

// Project management routes (General Manager only)
app.use("/api/projects", projectRoutes);

// Dashboard routes (General Manager only)
app.use("/api/general-manager", dashboardRoutes);

// HR and workforce management routes (HR Manager and General Manager)
app.use(
  "/api/hr",
  authenticate,
  responseCache({
    prefix: "/api/hr",
    invalidatePrefixes: ["/api/project-manager", "/api/site-engineer", "/api/supervisor", "/api/accountant", "/api/shared"],
  }),
  hrRoutes
);

// Site Supervisor routes
app.use(
  "/api/supervisor",
  authenticate,
  responseCache({
    prefix: "/api/supervisor",
    invalidatePrefixes: ["/api/hr", "/api/accountant", "/api/project-manager"],
  }),
  supervisorRoutes
);

// Project Accounting & Cost Control routes
app.use(
  "/api/accountant",
  authenticate,
  responseCache({
    prefix: "/api/accountant",
    invalidatePrefixes: ["/api/project-manager", "/api/general-manager"],
  }),
  accountantRoutes
);

// AI analytics and prediction routes
app.use("/api/ai", aiRoutes);

// Real-time notifications routes
app.use("/api/notifications", notificationRoutes);
// Project Manager routes (supporting standard and v1 endpoints)
app.use(
  "/api/project-manager",
  authenticate,
  responseCache({
    prefix: "/api/project-manager",
    invalidatePrefixes: ["/api/hr", "/api/site-engineer", "/api/supervisor", "/api/accountant", "/api/shared"],
  }),
  projectManagerRoutes
);

// Site Engineer routes (supporting standard and v1 endpoints)
app.use(
  "/api/site-engineer",
  authenticate,
  responseCache({
    prefix: "/api/site-engineer",
    invalidatePrefixes: ["/api/project-manager", "/api/supervisor"],
  }),
  siteEngineerRoutes
);

// User preferences routes
app.use("/api/preferences", preferencesRoutes);

// Procurement routes
app.use("/api/procurement/materials", materialRoutes);
app.use("/api/procurement/suppliers", supplierRoutes);
app.use("/api/procurement/dashboard", procurementDashboardRoutes);
app.use("/api/procurement/equipment", equipmentRoutes);
app.use("/api/procurement/integration", procurementIntegrationRoutes);
app.use("/api/procurement/requests", procurementRequestRoutes);
app.use("/api/procurement/purchase-orders", procurementPurchaseOrderRoutes);
app.use("/api/procurement/goods-receiving", procurementGoodsReceivingRoutes);
app.use("/api/procurement/issuance", procurementIssuanceRoutes);
app.use("/api/procurement/reports", procurementReportsRoutes);

// Shared project list endpoint (for dropdowns - accessible to any authenticated user, scoped for Accountant)
app.get("/api/shared/projects", authenticate, responseCache({ prefix: "/api/shared" }), async (req, res) => {
  try {
    const where = {
      archivedAt: null,
      status: { in: ["PLANNED", "IN_PROGRESS", "ON_HOLD"] },
    };
    if (req.userRole === "ACCOUNTANT") {
      const assignments = await prisma.projectStaffAssignment.findMany({
        where: { userId: req.userId, role: "ACCOUNTANT", status: "ACTIVE" },
        select: { projectId: true },
      });
      where.id = { in: assignments.map((a) => a.projectId) };
    }
    const projects = await prisma.project.findMany({
      where,
      select: {
        id: true,
        projectName: true,
        projectCode: true,
        status: true,
        location: true,
      },
      orderBy: { projectName: "asc" },
    });
    res.json({ success: true, data: projects });
  } catch (error) {
    res.status(500).json({ success: false, message: "Failed to fetch projects" });
  }
});

// Handle unknown routes
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: "API route not found",
  });
});

// Central error handler
app.use((error, req, res, next) => {
  const statusCode = error.status || error.statusCode || 500;
  if (statusCode >= 500) {
    console.error("API error:", error.message || error);
  }

  res.status(statusCode).json({
    success: false,
    message: statusCode >= 500 ? "Internal server error" : (error.message || "Invalid request"),
  });
});

export default app;
