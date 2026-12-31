import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { pool } from "./pool.js";

const migrationsDirectory = fileURLToPath(new URL("./migrations/", import.meta.url));

async function runMigrations() {
  const connection = await pool.getConnection();

  try {
    await connection.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        migration_name VARCHAR(255) NOT NULL PRIMARY KEY,
        applied_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    const [appliedRows] = await connection.query(
      "SELECT migration_name FROM schema_migrations",
    );
    const applied = new Set(appliedRows.map((row) => row.migration_name));
    const files = (await fs.readdir(migrationsDirectory))
      .filter((name) => /^\d+_[a-z0-9_-]+\.sql$/i.test(name))
      .sort();

    for (const file of files) {
      if (applied.has(file)) continue;

      const sql = await fs.readFile(path.join(migrationsDirectory, file), "utf8");
      const statements = sql
        .split(/;\s*(?:\r?\n|$)/)
        .map((statement) => statement.trim())
        .filter(Boolean);

      for (const statement of statements) {
        await connection.query(statement);
      }

      await connection.query(
        "INSERT INTO schema_migrations (migration_name) VALUES (?)",
        [file],
      );
      console.log(`Applied migration ${file}`);
    }

    if (files.length === applied.size) {
      console.log("Database schema is up to date.");
    }
  } finally {
    connection.release();
    await pool.end();
  }
}

runMigrations().catch((error) => {
  console.error("Database migration failed", {
    code: error.code,
    message: error.message,
  });
  process.exitCode = 1;
});

