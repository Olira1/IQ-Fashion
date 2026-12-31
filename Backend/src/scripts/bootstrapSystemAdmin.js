import { randomUUID } from "node:crypto";
import { loadEnv } from "../config/env.js";
import { pool } from "../db/pool.js";
import { hashPassword } from "../services/password.js";

const env = loadEnv();

async function bootstrapSystemAdmin() {
  const email = env.BOOTSTRAP_ADMIN_EMAIL.trim().toLowerCase();
  const fullName = env.BOOTSTRAP_ADMIN_NAME.trim();
  const password = env.BOOTSTRAP_ADMIN_PASSWORD;

  if (!email || !fullName || !password) {
    throw new Error("Set BOOTSTRAP_ADMIN_EMAIL, BOOTSTRAP_ADMIN_NAME, and BOOTSTRAP_ADMIN_PASSWORD in Backend/.env before running this command.");
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
    throw new Error("BOOTSTRAP_ADMIN_EMAIL must be a valid email address.");
  }
  if (fullName.length > 160 || password.length < 12 || password.length > 1024) {
    throw new Error("The name must be at most 160 characters and the password must be 12-1024 characters.");
  }

  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [existing] = await connection.execute(
      "SELECT id FROM users WHERE role = 'system_admin' LIMIT 1 FOR UPDATE",
    );
    if (existing.length) throw new Error("A System Admin already exists. Bootstrap is one-time and will not create another.");

    const [emailMatch] = await connection.execute(
      "SELECT id FROM users WHERE email = ? LIMIT 1",
      [email],
    );
    if (emailMatch.length) throw new Error("That email is already assigned to an account.");

    const passwordHash = await hashPassword(password);
    await connection.execute(
      "INSERT INTO users (id, center_id, email, password_hash, full_name, role, status) VALUES (?, NULL, ?, ?, ?, 'system_admin', 'active')",
      [randomUUID(), email, passwordHash, fullName],
    );
    await connection.commit();
    console.log("Initial System Admin account created. Remove the bootstrap variables from Backend/.env now.");
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
    await pool.end();
  }
}

bootstrapSystemAdmin().catch((error) => {
  console.error("System Admin bootstrap failed", { message: error.message });
  process.exitCode = 1;
});
