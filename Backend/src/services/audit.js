import { randomUUID } from "node:crypto";

export async function writeAuditEvent(connection, { actorId, centerId = null, action, targetType, targetId = null, metadata = null }) {
  await connection.execute(
    `INSERT INTO audit_events (id, center_id, actor_user_id, action, target_type, target_id, metadata)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [randomUUID(), centerId, actorId || null, action, targetType, targetId, metadata ? JSON.stringify(metadata) : null],
  );
}
