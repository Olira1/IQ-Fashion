import { createHash } from "node:crypto";
import { pool } from "../db/pool.js";
import { loadEnv } from "../config/env.js";

const env = loadEnv();

export async function requireAuth(req, res, next) {
  const token = req.cookies?.[env.SESSION_COOKIE_NAME];
  if (!token) {
    return res.status(401).json({ success: false, error: { code: "AUTH_REQUIRED", message: "Sign in is required." } });
  }

  try {
    const tokenHash = createHash("sha256").update(token).digest();
    const [rows] = await pool.execute(
      `SELECT u.id, u.center_id, u.email, u.full_name, u.phone, u.student_id, u.profile_file_key, u.role, u.status
       FROM sessions s JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ? AND s.revoked_at IS NULL AND s.expires_at > UTC_TIMESTAMP(3)
       LIMIT 1`,
      [tokenHash],
    );
    const user = rows[0];

    if (!user || user.status !== "active") {
      res.clearCookie(env.SESSION_COOKIE_NAME, cookieOptions());
      return res.status(401).json({ success: false, error: { code: "SESSION_INVALID", message: "Please sign in again." } });
    }

    req.user = user;
    return next();
  } catch (error) {
    return next(error);
  }
}

export function requireRoles(...roles) {
  return (req, res, next) => {
    if (!req.user) return res.status(401).json({ success: false, error: { code: "AUTH_REQUIRED", message: "Sign in is required." } });
    if (!roles.includes(req.user.role)) return res.status(403).json({ success: false, error: { code: "FORBIDDEN", message: "You do not have permission to perform this action." } });
    return next();
  };
}

export function cookieOptions() {
  return { httpOnly: true, secure: env.SESSION_COOKIE_SECURE || process.env.NODE_ENV === "production", sameSite: "strict", path: "/" };
}
