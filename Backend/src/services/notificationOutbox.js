import { pool } from "../db/pool.js";
import { sendRegistrationToTelegram } from "./telegram.js";

const MAX_DELIVERY_ATTEMPTS = 8;
const MAX_BATCH_SIZE = 50;

function retryDelaySeconds(attempt) {
  return Math.min(60 * 60, 30 * 2 ** Math.max(0, attempt - 1));
}

export async function deliverOutboxItem(outboxId) {
  const [claim] = await pool.execute(
    `UPDATE notification_outbox
     SET status = 'processing', attempts = attempts + 1,
         available_at = DATE_ADD(UTC_TIMESTAMP(3), INTERVAL 60 SECOND)
     WHERE id = ? AND status = 'pending' AND available_at <= UTC_TIMESTAMP(3)`,
    [outboxId],
  );
  if (claim.affectedRows !== 1) return false;

  const [rows] = await pool.execute(
    `SELECT i.full_name AS fullName, i.phone, i.email, i.gender, i.age, i.city,
            i.course, i.level, i.schedule, i.message, i.source, o.attempts
     FROM notification_outbox o
     JOIN registration_inquiries i ON i.id = o.inquiry_id
     WHERE o.id = ?`,
    [outboxId],
  );
  const registration = rows[0];
  if (!registration) {
    await pool.execute(
      `UPDATE notification_outbox SET status = 'failed', last_error_code = 'INQUIRY_MISSING'
       WHERE id = ? AND status = 'processing'`,
      [outboxId],
    );
    return false;
  }

  try {
    await sendRegistrationToTelegram(registration);
    await pool.execute(
      `UPDATE notification_outbox
       SET status = 'sent', sent_at = UTC_TIMESTAMP(3), last_error_code = NULL
       WHERE id = ? AND status = 'processing'`,
      [outboxId],
    );
    return true;
  } catch (error) {
    const attempts = Number(registration.attempts);
    const permanentlyFailed = attempts >= MAX_DELIVERY_ATTEMPTS;
    const errorCode = String(error?.code || "TELEGRAM_DELIVERY_FAILED").slice(0, 100);
    if (permanentlyFailed) {
      await pool.execute(
        `UPDATE notification_outbox
         SET status = 'failed', last_error_code = ?
         WHERE id = ? AND status = 'processing'`,
        [errorCode, outboxId],
      );
    } else {
      await pool.execute(
        `UPDATE notification_outbox
         SET status = 'pending', last_error_code = ?,
             available_at = DATE_ADD(UTC_TIMESTAMP(3), INTERVAL ? SECOND)
         WHERE id = ? AND status = 'processing'`,
        [errorCode, retryDelaySeconds(attempts), outboxId],
      );
    }
    console.error("Telegram notification delivery failed", {
      outboxId,
      code: errorCode,
      attempt: attempts,
      permanentlyFailed,
    });
    return false;
  }
}

export async function processPendingNotifications(limit = 10) {
  const batchSize = Math.max(1, Math.min(MAX_BATCH_SIZE, Number(limit) || 10));
  await pool.execute(
    `UPDATE notification_outbox SET status = 'pending'
     WHERE status = 'processing' AND available_at <= UTC_TIMESTAMP(3)`,
  );
  const [rows] = await pool.execute(
    `SELECT id FROM notification_outbox
     WHERE status = 'pending' AND available_at <= UTC_TIMESTAMP(3)
     ORDER BY created_at ASC LIMIT ?`,
    [batchSize],
  );
  let sent = 0;
  for (const row of rows) {
    if (await deliverOutboxItem(row.id)) sent += 1;
  }
  return { processed: rows.length, sent };
}
