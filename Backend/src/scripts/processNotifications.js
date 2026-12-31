import { pool } from "../db/pool.js";
import { processPendingNotifications } from "../services/notificationOutbox.js";

try {
  const limit = process.argv[2] ? Number(process.argv[2]) : 10;
  if (!Number.isInteger(limit) || limit < 1) {
    throw new Error("Batch limit must be a positive integer");
  }
  const result = await processPendingNotifications(limit);
  console.info("Notification batch complete", result);
} catch (error) {
  console.error("Notification batch failed", {
    code: error?.code || "UNKNOWN",
    errorName: error?.name,
  });
  process.exitCode = 1;
} finally {
  await pool.end();
}
