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
      }
    }

    if (!user || !user.isActive) {
      return res.status(401).json({
        success: false,
        message: "User account is inactive",
      });
    }

    req.userId = decoded.userId;
    req.userRole = user.role.name;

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
