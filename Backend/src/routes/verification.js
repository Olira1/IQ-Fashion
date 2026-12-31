import { randomUUID } from "node:crypto";
import { Router } from "express";
import { pool } from "../db/pool.js";

const router = Router();
const verificationAttempts = new Map();

router.get("/:number", async (req, res, next) => {
  const now = Date.now();
  const key = String(req.ip || "unknown");
  const previous = verificationAttempts.get(key);
  if (previous && now - previous.startedAt < 60_000 && previous.count >= 60) return res.status(429).json({ success: false, error: { code: "VERIFICATION_RATE_LIMITED", message: "Too many verification requests. Try again shortly." } });
  if (!previous || now - previous.startedAt >= 60_000) verificationAttempts.set(key, { startedAt: now, count: 1 });
  else previous.count += 1;
  const number = String(req.params.number || "").trim();
  if (!number || number.length > 80) return res.status(400).json({ success: false, error: { code: "INVALID_CERTIFICATE_NUMBER", message: "Enter a valid certificate number." } });
  try {
    const [[certificate]] = await pool.execute(
      `SELECT c.id, c.status, e.center_id AS centerId, ctr.name AS centerName,
              p.name AS programName, c.issued_at AS issuedAt
       FROM certificates c JOIN enrollments e ON e.id = c.enrollment_id
       JOIN centers ctr ON ctr.id = e.center_id
       JOIN training_programs p ON p.id = e.program_id WHERE c.certificate_number = ? LIMIT 1`, [number],
    );
    const result = certificate?.status || "not_found";
    await pool.execute("INSERT INTO verification_events (id, certificate_id, certificate_number, result) VALUES (?, ?, ?, ?)", [randomUUID(), certificate?.id || null, number, result]);
    if (!certificate) return res.json({ success: true, data: { valid: false, status: "not_found" } });
    return res.json({ success: true, data: { valid: certificate.status === "issued", status: certificate.status, certificateNumber: number, centerName: certificate.centerName, programName: certificate.programName, issuedAt: certificate.issuedAt } });
  } catch (error) { return next(error); }
});

export default router;
