import mysql from "mysql2/promise";
import { loadEnv } from "../config/env.js";

const env = loadEnv();

export const pool = mysql.createPool({
  host: env.DB_HOST,
  port: env.DB_PORT,
  database: env.DB_NAME,
  user: env.DB_USER,
  password: env.DB_PASSWORD,
  connectionLimit: env.DB_CONNECTION_LIMIT,
  enableKeepAlive: true,
  timezone: "Z",
  decimalNumbers: true,
  multipleStatements: false,
});

export async function checkDatabaseConnection() {
  const connection = await pool.getConnection();
  try {
    await connection.ping();
  } finally {
    connection.release();
  }
}
