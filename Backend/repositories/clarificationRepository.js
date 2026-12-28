import { randomUUID } from "crypto";
import { Prisma } from "@prisma/client";
import prisma from "../config/prisma.js";

const db = (tx) => tx || prisma;

export const CLARIFICATION_TOPICS = [
  "Scope",
  "Drawing",
  "Dates",
  "Dependency",
  "Completion criteria",
  "Other",
];

export const clarificationRepository = {
  async listForActivity(activityId, tx) {
    return db(tx).$queryRaw`
      SELECT c.id,
             c."activityId",
             c."projectId",
             c."engineerId",
             c.topic,
             c.question,
             c."attachmentUrl",
             c.status,
             c.response,
             c."respondedById",
             c."respondedAt",
             c."resolvedAt",
             c."reopenedAt",
             c.history,
             c."createdAt",
             c."updatedAt",
             eng."fullName" AS "engineerName",
             eng.email AS "engineerEmail",
             resp."fullName" AS "respondedByName"
      FROM activity_clarifications c
      LEFT JOIN users eng ON eng.id = c."engineerId"
      LEFT JOIN users resp ON resp.id = c."respondedById"
      WHERE c."activityId" = ${activityId}
      ORDER BY c."createdAt" DESC
    `;
  },

  async countOpenByActivityIds(activityIds = [], tx) {
    if (!activityIds.length) return new Map();
    const rows = await db(tx).$queryRaw`
      SELECT "activityId", COUNT(*)::int AS count
      FROM activity_clarifications
      WHERE "activityId" IN (${Prisma.join(activityIds)})
        AND status = 'OPEN'
      GROUP BY "activityId"
    `;
    return new Map(rows.map((r) => [r.activityId, Number(r.count || 0)]));
  },

  async findById(clarificationId, activityId = null, tx) {
    const activityClause = activityId ? Prisma.sql`AND c."activityId" = ${activityId}` : Prisma.empty;
    const rows = await db(tx).$queryRaw`
      SELECT c.id,
             c."activityId",
             c."projectId",
             c."engineerId",
             c.topic,
             c.question,
             c."attachmentUrl",
             c.status,
             c.response,
             c."respondedById",
             c."respondedAt",
             c."resolvedAt",
             c."reopenedAt",
             c.history,
             c."createdAt",
             c."updatedAt",
             eng."fullName" AS "engineerName",
             resp."fullName" AS "respondedByName"
      FROM activity_clarifications c
      LEFT JOIN users eng ON eng.id = c."engineerId"
      LEFT JOIN users resp ON resp.id = c."respondedById"
      WHERE c.id = ${clarificationId}
        ${activityClause}
      LIMIT 1
    `;
    return rows[0] || null;
  },

  async create({ activityId, projectId, engineerId, engineerName, topic, question, attachmentUrl }, tx) {
    const id = randomUUID();
    const history = JSON.stringify([
      {
        action: "OPENED",
        actorId: engineerId,
        actorName: engineerName || "Site Engineer",
        note: question,
        topic,
        at: new Date().toISOString(),
      },
    ]);
    await db(tx).$executeRaw`
      INSERT INTO activity_clarifications (
        id, "activityId", "projectId", "engineerId", topic, question,
        "attachmentUrl", status, history, "createdAt", "updatedAt"
      ) VALUES (
        ${id}, ${activityId}, ${projectId}, ${engineerId}, ${topic}, ${question},
        ${attachmentUrl || null}, 'OPEN', ${history}::jsonb, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
      )
    `;
    return this.findById(id, activityId, tx);
  },

  async respond({ clarificationId, managerId, managerName, response }, tx) {
    const existing = await this.findById(clarificationId, null, tx);
    if (!existing) return null;
    const prevHistory = Array.isArray(existing.history) ? existing.history : [];
    const nextHistory = JSON.stringify([
      ...prevHistory,
      {
        action: "ANSWERED",
        actorId: managerId,
        actorName: managerName || "Project Manager",
        note: response,
        at: new Date().toISOString(),
      },
    ]);
    await db(tx).$executeRaw`
      UPDATE activity_clarifications
      SET response = ${response},
          "respondedById" = ${managerId},
          "respondedAt" = CURRENT_TIMESTAMP,
          status = 'ANSWERED',
          history = ${nextHistory}::jsonb,
          "updatedAt" = CURRENT_TIMESTAMP
      WHERE id = ${clarificationId}
    `;
    return this.findById(clarificationId, null, tx);
  },

  async resolve({ clarificationId, engineerId, engineerName }, tx) {
    const existing = await this.findById(clarificationId, null, tx);
    if (!existing) return null;
    const prevHistory = Array.isArray(existing.history) ? existing.history : [];
    const nextHistory = JSON.stringify([
      ...prevHistory,
      {
        action: "RESOLVED",
        actorId: engineerId,
        actorName: engineerName || "Site Engineer",
        note: "Marked as resolved",
        at: new Date().toISOString(),
      },
    ]);
    await db(tx).$executeRaw`
      UPDATE activity_clarifications
      SET status = 'RESOLVED',
          "resolvedAt" = CURRENT_TIMESTAMP,
          history = ${nextHistory}::jsonb,
          "updatedAt" = CURRENT_TIMESTAMP
      WHERE id = ${clarificationId}
    `;
    return this.findById(clarificationId, null, tx);
  },

  async reopen({ clarificationId, engineerId, engineerName, note }, tx) {
    const existing = await this.findById(clarificationId, null, tx);
    if (!existing) return null;
    const prevHistory = Array.isArray(existing.history) ? existing.history : [];
    const nextHistory = JSON.stringify([
      ...prevHistory,
      {
        action: "REOPENED",
        actorId: engineerId,
        actorName: engineerName || "Site Engineer",
        note: note || "Reopened clarification",
        at: new Date().toISOString(),
      },
    ]);
    await db(tx).$executeRaw`
      UPDATE activity_clarifications
      SET status = 'OPEN',
          question = CASE WHEN ${note ? String(note).trim() : null} IS NOT NULL AND ${note ? String(note).trim() : null} <> ''
            THEN ${note ? String(note).trim() : ""}
            ELSE question END,
          "reopenedAt" = CURRENT_TIMESTAMP,
          history = ${nextHistory}::jsonb,
          "updatedAt" = CURRENT_TIMESTAMP
      WHERE id = ${clarificationId}
    `;
    return this.findById(clarificationId, null, tx);
  },
};
