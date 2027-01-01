import { createHash, randomBytes, randomUUID } from "node:crypto";
import { Router } from "express";
import { pool } from "../db/pool.js";
import { loadEnv } from "../config/env.js";
import { cookieOptions, requireAuth } from "../middleware/requireAuth.js";
import { verifyPassword } from "../services/password.js";

const router = Router();
const env = loadEnv();
const MAX_LOGIN_ATTEMPTS_PER_WINDOW = 10;
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const loginAttempts = new Map();

function isRateLimited(key) {
  const now = Date.now();
  const entry = loginAttempts.get(key);
  if (!entry || now - entry.startedAt >= LOGIN_WINDOW_MS) {
    loginAttempts.set(key, { startedAt: now, count: 1 });
    return false;
  }
  entry.count += 1;
  return entry.count > MAX_LOGIN_ATTEMPTS_PER_WINDOW;
}

router.post("/login", async (req, res, next) => {
  const email = String(req.body?.email || "").trim().toLowerCase();
  const password = req.body?.password;
  const attemptKey = `${req.ip || "unknown"}:${email.slice(0, 254)}`;

  if (isRateLimited(attemptKey)) {
    return res.status(429).json({ success: false, error: { code: "LOGIN_RATE_LIMITED", message: "Too many sign-in attempts. Try again later." } });
  }
  if (!email || email.length > 254 || typeof password !== "string" || password.length > 1024) {
    return res.status(400).json({ success: false, error: { code: "INVALID_CREDENTIALS_FORMAT", message: "Enter a valid email address and password." } });
  }

  try {
    const [rows] = await pool.execute(
      "SELECT id, center_id, student_id, email, full_name, phone, profile_file_key, role, status, password_hash FROM users WHERE email = ? LIMIT 1",
      [email],
    );
    const user = rows[0];
    const passwordMatches = user
      ? await verifyPassword(password, user.password_hash)
      : await verifyPassword(password, DUMMY_PASSWORD_HASH);

    if (!user || user.status !== "active" || !passwordMatches) {
      return res.status(401).json({ success: false, error: { code: "INVALID_LOGIN", message: "Email or password is incorrect." } });
    }

    const token = randomBytes(32).toString("base64url");
    const tokenHash = createHash("sha256").update(token).digest();
    const expiresAt = new Date(Date.now() + env.SESSION_TTL_HOURS * 60 * 60 * 1000);
    await pool.execute(
      "INSERT INTO sessions (id, user_id, token_hash, expires_at) VALUES (?, ?, ?, ?)",
      [randomUUID(), user.id, tokenHash, expiresAt],
    );

    res.cookie(env.SESSION_COOKIE_NAME, token, {
      ...cookieOptions(),
      maxAge: env.SESSION_TTL_HOURS * 60 * 60 * 1000,
    });
    return res.status(200).json({
      success: true,
      data: {
        user: { id: user.id, centerId: user.center_id, studentId: user.student_id, email: user.email, fullName: user.full_name, phone: user.phone, profilePhotoUrl: user.profile_file_key ? "/api/v1/portal/profile/photo" : null, role: user.role },
        expiresAt: expiresAt.toISOString(),
      },
    });
  } catch (error) {
    return next(error);
  }
});

router.get("/me", requireAuth, (req, res) => {
  return res.status(200).json({
    success: true,
    data: { user: { id: req.user.id, centerId: req.user.center_id, studentId: req.user.student_id, email: req.user.email, fullName: req.user.full_name, phone: req.user.phone, profilePhotoUrl: req.user.profile_file_key ? "/api/v1/portal/profile/photo" : null, role: req.user.role } },
  });
});

router.post("/logout", requireAuth, async (req, res, next) => {
  try {
    const token = req.cookies?.[env.SESSION_COOKIE_NAME];
    const tokenHash = createHash("sha256").update(token).digest();
    await pool.execute(
      "UPDATE sessions SET revoked_at = UTC_TIMESTAMP(3) WHERE token_hash = ? AND revoked_at IS NULL",
      [tokenHash],
    );
    res.clearCookie(env.SESSION_COOKIE_NAME, cookieOptions());
    return res.status(200).json({ success: true, data: { signedOut: true } });
  } catch (error) {
    return next(error);
  }
});

const DUMMY_PASSWORD_HASH = "scrypt$MDEyMzQ1Njc4OWFiY2RlZg$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA";

export default router;
