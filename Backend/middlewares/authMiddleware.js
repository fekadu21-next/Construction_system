import { verifyAccessToken } from "../utils/auth.js";
import prisma from "../config/prisma.js";

const AUTH_USER_CACHE_TTL_MS = 20 * 1000;
const authUserCache = new Map();

export function invalidateAuthCache(userId) {
  if (userId) {
    authUserCache.delete(userId);
  } else {
    authUserCache.clear();
  }
}

// Short-lived in-process cache for the active-user check. A single page load fires
// 10+ concurrent API requests; without this, every request (including the SSE
// stream) performs a separate round-trip to the remote Supabase pooler.
const AUTH_CACHE_TTL_MS = 30 * 1000;
const authCache = new Map();

export function clearAuthCache(userId) {
  if (userId) authCache.delete(userId);
  else authCache.clear();
}

export const invalidateAuthCache = clearAuthCache;

export const authenticate = async (req, res, next) => {
  try {
    let token = null;
    const authHeader = req.headers.authorization;

    if (authHeader && authHeader.startsWith("Bearer ")) {
      token = authHeader.substring(7);
    } else if (req.query && req.query.token) {
      token = req.query.token;
    }

    if (!token) {
      return res.status(401).json({
        success: false,
        message: "No token provided",
      });
    }

    const decoded = verifyAccessToken(token);

    let user = null;
    const cached = authUserCache.get(decoded.userId);
    if (cached && cached.expiresAt > Date.now()) {
      user = cached.user;
    } else {
      // Verify user is still active
      user = await prisma.user.findUnique({
        where: { id: decoded.userId },
        select: { isActive: true, role: { select: { name: true } } },
      });
      if (user) {
        authUserCache.set(decoded.userId, {
          user,
          expiresAt: Date.now() + AUTH_USER_CACHE_TTL_MS,
        });
    let user = authCache.get(decoded.userId);
    if (!user || user.expiresAt <= Date.now()) {
      const dbUser = await prisma.user.findUnique({
        where: { id: decoded.userId },
        select: { isActive: true, role: { select: { name: true } } },
      });
      user = dbUser
        ? { isActive: dbUser.isActive, roleName: dbUser.role?.name || null, expiresAt: Date.now() + AUTH_CACHE_TTL_MS }
        : null;
      if (user && user.isActive && user.roleName) {
        authCache.set(decoded.userId, user);
      } else {
        authCache.delete(decoded.userId);
      }
    }

    if (!user || !user.isActive || !user.roleName) {
      return res.status(401).json({
        success: false,
        message: "User account is inactive",
      });
    }

    req.userId = decoded.userId;
    req.userRole = user.roleName;

    next();
  } catch (error) {
    if (error.name === "JsonWebTokenError") {
      return res.status(401).json({
        success: false,
        message: "Invalid token",
      });
    }
    if (error.name === "TokenExpiredError") {
      return res.status(401).json({
        success: false,
        message: "Token expired",
      });
    }
    return res.status(401).json({
      success: false,
      message: "Unauthorized",
    });
  }
};

export const authorize = (...allowedRoles) => {
  return (req, res, next) => {
    if (!req.userRole) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    if (!allowedRoles.includes(req.userRole)) {
      return res.status(403).json({
        success: false,
        message: "Insufficient permissions",
      });
    }

    next();
  };
};

export const authMiddleware = authenticate;
