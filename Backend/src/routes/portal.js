import { randomUUID } from "node:crypto";
import express, { Router } from "express";
import { pool } from "../db/pool.js";
import { requireAuth, requireRoles } from "../middleware/requireAuth.js";
import { hashPassword } from "../services/password.js";
import { writeAuditEvent } from "../services/audit.js";
import { readProfileImage, removeProfileImage, saveProfileImage } from "../services/profileFileStorage.js";

const router = Router();
const STAFF = ["system_admin", "admin"];

function sendError(res, status, code, message) {
  return res.status(status).json({ success: false, error: { code, message } });
}

function centerFor(req, requestedCenterId) {
  if (req.user.role === "system_admin") return requestedCenterId || null;
  return req.user.center_id;
}

function validId(value) {
  return /^[0-9a-f-]{36}$/i.test(String(value || ""));
}

function positiveAmount(value) {
  const amount = Number(value);
  return Number.isFinite(amount) && amount > 0 && amount <= 9999999999.99 && Math.abs(amount * 100 - Math.round(amount * 100)) < 1e-8;
}

function validEtbAmount(value, allowZero = false) {
  const amount = Number(value);
  return Number.isFinite(amount) && (allowZero ? amount >= 0 : amount > 0) && amount <= 9999999999.99 && Math.abs(amount * 100 - Math.round(amount * 100)) < 1e-8;
}

function pagination(req) {
  const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 25));
  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  return { limit, offset: (page - 1) * limit, page };
}

async function checkCenter(res, centerId) {
  if (!centerId) {
    sendError(res, 400, "CENTER_REQUIRED", "A centerId is required for this request.");
    return false;
  }
  const [rows] = await pool.execute("SELECT id FROM centers WHERE id = ? AND status = 'active'", [centerId]);
  if (!rows.length) {
    sendError(res, 404, "CENTER_NOT_FOUND", "The center was not found or is inactive.");
    return false;
  }
  return true;
}

router.use(requireAuth);

router.get("/dashboard", requireRoles(...STAFF, "student"), async (req, res, next) => {
  try {
    if (req.user.role === "student") {
      const [[enrollments]] = await pool.execute("SELECT COUNT(*) AS total FROM enrollments WHERE student_id = ?", [req.user.id]);
      const [[certificates]] = await pool.execute(
        `SELECT COUNT(*) AS total FROM certificates c JOIN enrollments e ON e.id = c.enrollment_id
         WHERE e.student_id = ? AND c.status = 'issued'`, [req.user.id],
      );
      return res.json({ success: true, data: { enrollments: enrollments.total, certificates: certificates.total } });
    }
    const centerId = centerFor(req, req.query.centerId);
    if (!(await checkCenter(res, centerId))) return;
    const [[students]] = await pool.execute("SELECT COUNT(*) AS total FROM users WHERE center_id = ? AND role = 'student' AND status = 'active'", [centerId]);
    const [[enrollments]] = await pool.execute("SELECT COUNT(*) AS total FROM enrollments WHERE center_id = ? AND status IN ('enrolled', 'in_progress')", [centerId]);
    const [[programs]] = await pool.execute("SELECT COUNT(*) AS total FROM training_programs WHERE center_id = ? AND status = 'active'", [centerId]);
    const [[certificates]] = await pool.execute(
      `SELECT COUNT(*) AS total FROM certificates c JOIN enrollments e ON e.id = c.enrollment_id
       WHERE e.center_id = ? AND c.status = 'issued'`, [centerId],
    );
    return res.json({ success: true, data: { activeStudents: students.total, activeEnrollments: enrollments.total, programs: programs.total, certificatesIssued: certificates.total } });
  } catch (error) { return next(error); }
});

router.get("/profile", async (req, res, next) => {
  try {
    const [rows] = await pool.execute("SELECT id, center_id AS centerId, student_id AS studentId, full_name AS fullName, email, phone, gender, role, status, profile_file_key AS profileFileKey FROM users WHERE id = ?", [req.user.id]);
    const profile = rows[0];
    return res.json({ success: true, data: { ...profile, profilePhotoUrl: profile.profileFileKey ? "/api/v1/portal/profile/photo" : null, profileFileKey: undefined } });
  } catch (error) { return next(error); }
});

router.get("/profile/photo", async (req, res, next) => {
  try {
    const [[user]] = await pool.execute("SELECT profile_file_key AS fileKey FROM users WHERE id = ?", [req.user.id]);
    if (!user?.fileKey) return sendError(res, 404, "PROFILE_PHOTO_NOT_FOUND", "No profile photo has been uploaded.");
    const file = await readProfileImage(user.fileKey);
    if (!file) return sendError(res, 404, "PROFILE_PHOTO_NOT_FOUND", "The profile photo is unavailable.");
    res.set({ "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" });
    return res.type(file.contentType).send(file.buffer);
  } catch (error) { return next(error); }
});

router.put("/profile/photo", express.raw({ type: ["image/webp", "image/png", "image/jpeg"], limit: "3mb" }), async (req, res, next) => {
  if (!Buffer.isBuffer(req.body) || !req.body.length) return sendError(res, 400, "INVALID_IMAGE", "Choose a WEBP, PNG, or JPEG image.");
  const connection = await pool.getConnection();
  let stored;
  let oldKey;
  try {
    const [[user]] = await connection.execute("SELECT profile_file_key AS fileKey FROM users WHERE id = ?", [req.user.id]);
    if (!user) return sendError(res, 404, "USER_NOT_FOUND", "The account was not found.");
    oldKey = user.fileKey;
    stored = await saveProfileImage(req.user.id, req.body);
    await connection.beginTransaction();
    await connection.execute("UPDATE users SET profile_file_key = ? WHERE id = ?", [stored.key, req.user.id]);
    await writeAuditEvent(connection, { actorId: req.user.id, centerId: req.user.center_id, action: "profile.photo_updated", targetType: "user", targetId: req.user.id });
    await connection.commit();
    await removeProfileImage(oldKey).catch(() => {});
    return res.json({ success: true, data: { profilePhotoUrl: "/api/v1/portal/profile/photo" } });
  } catch (error) {
    await connection.rollback().catch(() => {});
    if (stored) await removeProfileImage(stored.key).catch(() => {});
    if (error.code === "INVALID_IMAGE") return sendError(res, 400, error.code, error.message);
    return next(error);
  } finally { connection.release(); }
});

router.patch("/profile", async (req, res, next) => {
  const fullName = req.body?.fullName === undefined ? undefined : String(req.body.fullName).trim();
  const phone = req.body?.phone === undefined ? undefined : String(req.body.phone).trim();
  if (fullName === undefined && phone === undefined) return sendError(res, 400, "NO_PROFILE_CHANGES", "Provide a name or phone number to update.");
  if ((fullName !== undefined && (!fullName || fullName.length > 160)) || (phone !== undefined && phone.length > 40)) return sendError(res, 400, "INVALID_PROFILE", "The profile values are invalid.");
  const fields = [];
  const values = [];
  if (fullName !== undefined) { fields.push("full_name = ?"); values.push(fullName); }
  if (phone !== undefined) { fields.push("phone = ?"); values.push(phone || null); }
  try {
    await pool.execute(`UPDATE users SET ${fields.join(", ")} WHERE id = ?`, [...values, req.user.id]);
    return res.json({ success: true, data: { id: req.user.id, fullName, phone } });
  } catch (error) { return next(error); }
});

router.get("/users", requireRoles(...STAFF), async (req, res, next) => {
  try {
    const { limit, offset, page } = pagination(req);
    if (req.user.role === "system_admin") {
      const [rows] = await pool.execute("SELECT id, center_id AS centerId, email, full_name AS fullName, role, status, created_at AS createdAt FROM users WHERE role <> 'system_admin' ORDER BY created_at DESC LIMIT ? OFFSET ?", [limit, offset]);
      const [[count]] = await pool.execute("SELECT COUNT(*) AS total FROM users WHERE role <> 'system_admin'");
      return res.json({ success: true, data: rows, pagination: { page, limit, total: count.total } });
    }
    const [rows] = await pool.execute("SELECT id, center_id AS centerId, student_id AS studentId, email, full_name AS fullName, role, status, created_at AS createdAt FROM users WHERE center_id = ? AND role IN ('admin', 'student') ORDER BY created_at DESC LIMIT ? OFFSET ?", [req.user.center_id, limit, offset]);
    const [[count]] = await pool.execute("SELECT COUNT(*) AS total FROM users WHERE center_id = ? AND role IN ('admin', 'student')", [req.user.center_id]);
    return res.json({ success: true, data: rows, pagination: { page, limit, total: count.total } });
  } catch (error) { return next(error); }
});

router.patch("/users/:id/status", requireRoles(...STAFF), async (req, res, next) => {
  const status = req.body?.status;
  if (!validId(req.params.id) || !["active", "inactive"].includes(status) || req.params.id === req.user.id) return sendError(res, 400, "INVALID_USER_STATUS", "Choose another user and set status to active or inactive.");
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const scope = req.user.role === "system_admin" ? "role <> 'system_admin'" : "center_id = ? AND role = 'student'";
    const params = req.user.role === "system_admin" ? [status, req.params.id] : [status, req.params.id, req.user.center_id];
    const [result] = await connection.execute(`UPDATE users SET status = ? WHERE id = ? AND ${scope}`, params);
    if (!result.affectedRows) { await connection.rollback(); return sendError(res, 404, "USER_NOT_FOUND", "The account was not found in your permitted scope."); }
    const [centerRows] = await connection.execute("SELECT center_id FROM users WHERE id = ?", [req.params.id]);
    const centerId = centerRows[0]?.center_id || null;
    await writeAuditEvent(connection, { actorId: req.user.id, centerId, action: `user.${status}`, targetType: "user", targetId: req.params.id });
    await connection.commit();
    return res.json({ success: true, data: { id: req.params.id, status } });
  } catch (error) { await connection.rollback().catch(() => {}); return next(error); }
  finally { connection.release(); }
});

router.get("/centers", requireRoles("system_admin"), async (_req, res, next) => {
  try {
    const [rows] = await pool.execute("SELECT id, name, slug, status, address, email, phone, website, description, require_full_payment_for_certificate AS requireFullPaymentForCertificate, created_at AS createdAt FROM centers ORDER BY name");
    return res.json({ success: true, data: rows });
  } catch (error) { return next(error); }
});

router.post("/centers", requireRoles("system_admin"), async (req, res, next) => {
  const name = String(req.body?.name || "").trim();
  const slug = String(req.body?.slug || "").trim().toLowerCase();
  if (!name || name.length > 160 || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 100) {
    return sendError(res, 400, "INVALID_CENTER", "Provide a center name and a URL-safe slug.");
  }
  const centerId = randomUUID();
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    await connection.execute("INSERT INTO centers (id, name, slug, address, email, phone, website, description) VALUES (?, ?, ?, ?, ?, ?, ?, ?)", [centerId, name, slug, req.body.address || null, req.body.email || null, req.body.phone || null, req.body.website || null, req.body.description || null]);
    await writeAuditEvent(connection, { actorId: req.user.id, action: "center.created", targetType: "center", targetId: centerId });
    await connection.commit();
    return res.status(201).json({ success: true, data: { id: centerId, name, slug } });
  } catch (error) {
    await connection.rollback().catch(() => {});
    if (error.code === "ER_DUP_ENTRY") return sendError(res, 409, "CENTER_SLUG_EXISTS", "That center slug is already in use.");
    return next(error);
  } finally { connection.release(); }
});

router.post("/admins", requireRoles("system_admin"), async (req, res, next) => {
  const centerId = String(req.body?.centerId || "");
  const fullName = String(req.body?.fullName || "").trim();
  const email = String(req.body?.email || "").trim().toLowerCase();
  const password = req.body?.password;
  if (!(await checkCenter(res, centerId))) return;
  if (!fullName || fullName.length > 160 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254 || typeof password !== "string" || password.length < 12 || password.length > 1024) return sendError(res, 400, "INVALID_ADMIN", "Provide a valid name, email, and password of at least 12 characters.");
  try {
    const id = randomUUID();
    const passwordHash = await hashPassword(password);
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();
      await connection.execute("INSERT INTO users (id, center_id, email, password_hash, full_name, phone, role) VALUES (?, ?, ?, ?, ?, ?, 'admin')", [id, centerId, email, passwordHash, fullName, req.body.phone ? String(req.body.phone).slice(0, 40) : null]);
      await writeAuditEvent(connection, { actorId: req.user.id, centerId, action: "admin.created", targetType: "user", targetId: id });
      await connection.commit();
      return res.status(201).json({ success: true, data: { id, centerId, email, fullName, role: "admin", status: "active" } });
    } catch (error) { await connection.rollback().catch(() => {}); if (error.code === "ER_DUP_ENTRY") return sendError(res, 409, "ADMIN_EMAIL_EXISTS", "That email is already assigned to an account."); return next(error); }
    finally { connection.release(); }
  } catch (error) { return next(error); }
});

router.get("/programs", requireRoles(...STAFF, "student"), async (req, res, next) => {
  try {
    const centerId = req.user.role === "student" ? req.user.center_id : centerFor(req, req.query.centerId);
    if (!(await checkCenter(res, centerId))) return;
    const status = req.query.status === "archived" ? "archived" : "active";
    const [rows] = await pool.execute("SELECT id, center_id AS centerId, name, description, duration_months AS durationMonths, fee_etb AS feeEtb, status, created_at AS createdAt FROM training_programs WHERE center_id = ? AND status = ? ORDER BY name", [centerId, status]);
    return res.json({ success: true, data: rows });
  } catch (error) { return next(error); }
});

router.post("/programs", requireRoles(...STAFF), async (req, res, next) => {
  const centerId = centerFor(req, req.body?.centerId);
  const name = String(req.body?.name || "").trim();
  const durationMonths = Number(req.body?.durationMonths);
  const feeEtb = Number(req.body?.feeEtb);
  if (!(await checkCenter(res, centerId))) return;
  if (!name || name.length > 160 || !Number.isInteger(durationMonths) || durationMonths < 1 || durationMonths > 120 || !validEtbAmount(feeEtb, true)) return sendError(res, 400, "INVALID_PROGRAM", "Provide a name, positive duration, and valid ETB fee.");
  const id = randomUUID();
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    await connection.execute("INSERT INTO training_programs (id, center_id, name, description, duration_months, fee_etb, created_by) VALUES (?, ?, ?, ?, ?, ?, ?)", [id, centerId, name, req.body.description || null, durationMonths, feeEtb, req.user.id]);
    await writeAuditEvent(connection, { actorId: req.user.id, centerId, action: "program.created", targetType: "training_program", targetId: id });
    await connection.commit();
    return res.status(201).json({ success: true, data: { id, centerId, name, durationMonths, feeEtb, status: "active" } });
  } catch (error) { await connection.rollback().catch(() => {}); return next(error); }
  finally { connection.release(); }
});

router.patch("/programs/:id", requireRoles(...STAFF), async (req, res, next) => {
  if (!validId(req.params.id)) return sendError(res, 400, "INVALID_ID", "The program ID is invalid.");
  const centerId = centerFor(req, req.body?.centerId);
  if (!(await checkCenter(res, centerId))) return;
  const fields = [];
  const params = [];
  if (req.body?.name !== undefined) {
    const name = String(req.body.name).trim();
    if (!name || name.length > 160) return sendError(res, 400, "INVALID_PROGRAM", "Program name must be 1 to 160 characters.");
    fields.push("name = ?"); params.push(name);
  }
  if (req.body?.description !== undefined) {
    if (req.body.description !== null && (typeof req.body.description !== "string" || req.body.description.length > 10000)) return sendError(res, 400, "INVALID_PROGRAM", "Program description is too long.");
    fields.push("description = ?"); params.push(req.body.description);
  }
  if (req.body?.durationMonths !== undefined) {
    const duration = Number(req.body.durationMonths);
    if (!Number.isInteger(duration) || duration < 1 || duration > 120) return sendError(res, 400, "INVALID_PROGRAM", "Program duration must be 1 to 120 months.");
    fields.push("duration_months = ?"); params.push(duration);
  }
  if (req.body?.feeEtb !== undefined) {
    const fee = Number(req.body.feeEtb);
    if (!validEtbAmount(fee, true)) return sendError(res, 400, "INVALID_PROGRAM", "Program fee must be a valid ETB amount.");
    fields.push("fee_etb = ?"); params.push(fee);
  }
  if (req.body?.status !== undefined) {
    if (!["active", "archived"].includes(req.body.status)) return sendError(res, 400, "INVALID_PROGRAM", "Program status must be active or archived.");
    fields.push("status = ?"); params.push(req.body.status);
  }
  if (!fields.length) return sendError(res, 400, "NO_PROGRAM_CHANGES", "Provide at least one program field to update.");
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [result] = await connection.execute(`UPDATE training_programs SET ${fields.join(", ")} WHERE id = ? AND center_id = ?`, [...params, req.params.id, centerId]);
    if (!result.affectedRows) { await connection.rollback(); return sendError(res, 404, "PROGRAM_NOT_FOUND", "The active program was not found."); }
    await writeAuditEvent(connection, { actorId: req.user.id, centerId, action: "program.updated", targetType: "training_program", targetId: req.params.id, metadata: { fields: fields.map((field) => field.split(" ")[0]) } });
    await connection.commit();
    return res.json({ success: true, data: { id: req.params.id, updated: fields.map((field) => field.split(" ")[0]) } });
  } catch (error) { await connection.rollback().catch(() => {}); return next(error); }
  finally { connection.release(); }
});

router.get("/students", requireRoles(...STAFF), async (req, res, next) => {
  try {
    const centerId = centerFor(req, req.query.centerId);
    if (!(await checkCenter(res, centerId))) return;
    const { limit, offset, page } = pagination(req);
    const search = `%${String(req.query.search || "").trim().slice(0, 100)}%`;
    const [rows] = await pool.execute("SELECT id, student_id AS studentId, full_name AS fullName, email, phone, gender, status, created_at AS createdAt FROM users WHERE center_id = ? AND role = 'student' AND (full_name LIKE ? OR email LIKE ? OR student_id LIKE ?) ORDER BY created_at DESC LIMIT ? OFFSET ?", [centerId, search, search, search, limit, offset]);
    const [[count]] = await pool.execute("SELECT COUNT(*) AS total FROM users WHERE center_id = ? AND role = 'student' AND (full_name LIKE ? OR email LIKE ? OR student_id LIKE ?)", [centerId, search, search, search]);
    return res.json({ success: true, data: rows, pagination: { page, limit, total: count.total } });
  } catch (error) { return next(error); }
});

router.get("/students/:id", requireRoles(...STAFF), async (req, res, next) => {
  if (!validId(req.params.id)) return sendError(res, 400, "INVALID_ID", "The student ID is invalid.");
  const centerId = centerFor(req, req.query.centerId);
  if (!(await checkCenter(res, centerId))) return;
  try {
    const [rows] = await pool.execute("SELECT id, student_id AS studentId, full_name AS fullName, email, phone, gender, status, created_at AS createdAt FROM users WHERE id = ? AND center_id = ? AND role = 'student'", [req.params.id, centerId]);
    if (!rows.length) return sendError(res, 404, "STUDENT_NOT_FOUND", "The student was not found in this center.");
    return res.json({ success: true, data: rows[0] });
  } catch (error) { return next(error); }
});

router.post("/students", requireRoles(...STAFF), async (req, res, next) => {
  const centerId = centerFor(req, req.body?.centerId);
  const fullName = String(req.body?.fullName || "").trim();
  const email = String(req.body?.email || "").trim().toLowerCase();
  const phone = String(req.body?.phone || "").trim();
  const password = req.body?.password;
  const studentId = req.body?.studentId ? String(req.body.studentId).trim() : null;
  const gender = req.body?.gender || null;
  const programId = req.body?.programId ? String(req.body.programId) : null;
  const batchName = req.body?.batchName ? String(req.body.batchName).trim() : null;
  const startedAt = req.body?.trainingStartedAt ? new Date(`${req.body.trainingStartedAt}T12:00:00.000Z`) : null;
  const firstPaymentText = req.body?.firstPaymentEtb === undefined ? "" : String(req.body.firstPaymentEtb).trim();
  const firstPaymentEtb = firstPaymentText ? Number(firstPaymentText) : 0;
  const firstPaymentMethod = req.body?.firstPaymentMethod || "cash";
  if (!(await checkCenter(res, centerId))) return;
  if (!fullName || fullName.length > 160 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254 || typeof password !== "string" || password.length < 12 || password.length > 1024 || (studentId && studentId.length > 40) || (phone && phone.length > 40) || (gender && !["female", "male", "other", "prefer_not_to_say"].includes(gender))) return sendError(res, 400, "INVALID_STUDENT", "Provide valid student details and an initial password of at least 12 characters.");
  if (programId && (!validId(programId) || !startedAt || Number.isNaN(startedAt.valueOf()) || (batchName && batchName.length > 100))) return sendError(res, 400, "INVALID_ENROLLMENT", "Provide a valid training program, batch, and start date.");
  if (!programId && (startedAt || batchName || firstPaymentText)) return sendError(res, 400, "PROGRAM_REQUIRED", "Select a training program before adding a batch, start date, or first payment.");
  if (!validEtbAmount(firstPaymentEtb, true) || (firstPaymentEtb > 0 && !["cash", "bank_transfer"].includes(firstPaymentMethod))) return sendError(res, 400, "INVALID_PAYMENT", "The optional first payment must be a valid ETB amount and payment method.");
  try {
    const passwordHash = await hashPassword(password);
    const id = randomUUID();
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();
      let program = null;
      if (programId) {
        const [[selectedProgram]] = await connection.execute("SELECT id, fee_etb AS feeEtb, duration_months AS durationMonths FROM training_programs WHERE id = ? AND center_id = ? AND status = 'active' FOR UPDATE", [programId, centerId]);
        if (!selectedProgram) { await connection.rollback(); return sendError(res, 404, "PROGRAM_NOT_FOUND", "The active training program was not found in this center."); }
        program = selectedProgram;
        if (firstPaymentEtb > Number(program.feeEtb)) { await connection.rollback(); return sendError(res, 409, "PAYMENT_EXCEEDS_BALANCE", "The first payment cannot exceed the program fee."); }
      }
      await connection.execute("INSERT INTO users (id, center_id, email, password_hash, full_name, phone, gender, role, student_id) VALUES (?, ?, ?, ?, ?, ?, ?, 'student', ?)", [id, centerId, email, passwordHash, fullName, phone || null, gender, studentId]);
      await writeAuditEvent(connection, { actorId: req.user.id, centerId, action: "student.created", targetType: "user", targetId: id });
      let enrollmentId = null;
      let paymentId = null;
      if (program) {
        enrollmentId = randomUUID();
        const expectedCompletionAt = new Date(startedAt);
        expectedCompletionAt.setUTCMonth(expectedCompletionAt.getUTCMonth() + Number(program.durationMonths));
        await connection.execute("INSERT INTO enrollments (id, center_id, student_id, program_id, batch_name, started_at, expected_completion_at, status) VALUES (?, ?, ?, ?, ?, ?, ?, 'enrolled')", [enrollmentId, centerId, id, program.id, batchName || null, startedAt, expectedCompletionAt]);
        await connection.execute("INSERT INTO fee_assignments (id, enrollment_id, assigned_amount_etb, created_by) VALUES (?, ?, ?, ?)", [randomUUID(), enrollmentId, program.feeEtb, req.user.id]);
        await writeAuditEvent(connection, { actorId: req.user.id, centerId, action: "enrollment.created", targetType: "enrollment", targetId: enrollmentId });
        if (firstPaymentEtb > 0) {
          paymentId = randomUUID();
          await connection.execute("INSERT INTO payments (id, enrollment_id, amount_etb, method, recorded_by, paid_at) VALUES (?, ?, ?, ?, ?, UTC_TIMESTAMP(3))", [paymentId, enrollmentId, firstPaymentEtb, firstPaymentMethod, req.user.id]);
          await writeAuditEvent(connection, { actorId: req.user.id, centerId, action: "payment.recorded", targetType: "payment", targetId: paymentId, metadata: { enrollmentId, amountEtb: firstPaymentEtb, method: firstPaymentMethod } });
        }
      }
      await connection.commit();
      return res.status(201).json({ success: true, data: { id, studentId, fullName, email, phone, gender, role: "student", status: "active", enrollmentId, paymentId } });
    } catch (error) { await connection.rollback().catch(() => {}); if (error.code === "ER_DUP_ENTRY") return sendError(res, 409, "STUDENT_EXISTS", "The email or student ID is already in use."); return next(error); }
    finally { connection.release(); }
  } catch (error) { return next(error); }
});

router.patch("/students/:id", requireRoles(...STAFF), async (req, res, next) => {
  const centerId = centerFor(req, req.body?.centerId);
  if (!validId(req.params.id)) return sendError(res, 400, "INVALID_ID", "The student ID is invalid.");
  if (!(await checkCenter(res, centerId))) return;
  const fields = [];
  const params = [];
  if (req.body?.fullName !== undefined) {
    const fullName = String(req.body.fullName).trim();
    if (!fullName || fullName.length > 160) return sendError(res, 400, "INVALID_STUDENT", "Student name must be 1 to 160 characters.");
    fields.push("full_name = ?"); params.push(fullName);
  }
  if (req.body?.email !== undefined) {
    const email = String(req.body.email).trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) return sendError(res, 400, "INVALID_STUDENT", "Provide a valid student email address.");
    fields.push("email = ?"); params.push(email);
  }
  if (req.body?.phone !== undefined) {
    const phone = String(req.body.phone).trim();
    if (phone.length > 40) return sendError(res, 400, "INVALID_STUDENT", "Student phone must be 40 characters or fewer.");
    fields.push("phone = ?"); params.push(phone || null);
  }
  if (req.body?.gender !== undefined) {
    const gender = req.body.gender === "" ? null : req.body.gender;
    if (gender !== null && !["female", "male", "other", "prefer_not_to_say"].includes(gender)) return sendError(res, 400, "INVALID_STUDENT", "Choose a supported gender option.");
    fields.push("gender = ?"); params.push(gender);
  }
  if (req.body?.studentId !== undefined) {
    const studentId = String(req.body.studentId).trim();
    if (studentId.length > 40) return sendError(res, 400, "INVALID_STUDENT", "Student ID must be 40 characters or fewer.");
    fields.push("student_id = ?"); params.push(studentId || null);
  }
  if (!fields.length) return sendError(res, 400, "NO_STUDENT_CHANGES", "Provide at least one student field to update.");
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [result] = await connection.execute(`UPDATE users SET ${fields.join(", ")} WHERE id = ? AND center_id = ? AND role = 'student'`, [...params, req.params.id, centerId]);
    if (!result.affectedRows) { await connection.rollback(); return sendError(res, 404, "STUDENT_NOT_FOUND", "The student was not found in this center."); }
    await writeAuditEvent(connection, { actorId: req.user.id, centerId, action: "student.updated", targetType: "user", targetId: req.params.id, metadata: { fields: fields.map((field) => field.split(" ")[0]) } });
    await connection.commit();
    return res.json({ success: true, data: { id: req.params.id, updated: fields.map((field) => field.split(" ")[0]) } });
  } catch (error) { await connection.rollback().catch(() => {}); if (error.code === "ER_DUP_ENTRY") return sendError(res, 409, "STUDENT_EXISTS", "That email or student ID is already assigned."); return next(error); }
  finally { connection.release(); }
});

router.patch("/students/:id/status", requireRoles(...STAFF), async (req, res, next) => {
  const centerId = centerFor(req, req.body?.centerId);
  const status = req.body?.status;
  if (!validId(req.params.id) || !["active", "inactive"].includes(status)) return sendError(res, 400, "INVALID_STUDENT_STATUS", "Choose active or inactive.");
  if (!(await checkCenter(res, centerId))) return;
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [result] = await connection.execute("UPDATE users SET status = ? WHERE id = ? AND center_id = ? AND role = 'student'", [status, req.params.id, centerId]);
    if (!result.affectedRows) { await connection.rollback(); return sendError(res, 404, "STUDENT_NOT_FOUND", "The student was not found in this center."); }
    await writeAuditEvent(connection, { actorId: req.user.id, centerId, action: `student.${status}`, targetType: "user", targetId: req.params.id });
    await connection.commit();
    return res.json({ success: true, data: { id: req.params.id, status } });
  } catch (error) { await connection.rollback().catch(() => {}); return next(error); }
  finally { connection.release(); }
});

router.get("/enrollments", requireRoles(...STAFF, "student"), async (req, res, next) => {
  try {
    const { limit, offset, page } = pagination(req);
    const studentMode = req.user.role === "student";
    const centerId = studentMode ? req.user.center_id : centerFor(req, req.query.centerId);
    if (!studentMode && !(await checkCenter(res, centerId))) return;
    const where = studentMode ? "e.student_id = ?" : "e.center_id = ?";
    const scope = studentMode ? req.user.id : centerId;
    const [rows] = await pool.execute(`SELECT e.id, e.student_id AS studentId, u.full_name AS studentName, e.center_id AS centerId, e.program_id AS programId, p.name AS programName, e.batch_name AS batchName, e.started_at AS startedAt, e.expected_completion_at AS expectedCompletionAt, e.status, e.completed_at AS completedAt FROM enrollments e JOIN users u ON u.id = e.student_id JOIN training_programs p ON p.id = e.program_id WHERE ${where} ORDER BY e.started_at DESC LIMIT ? OFFSET ?`, [scope, limit, offset]);
    return res.json({ success: true, data: rows, pagination: { page, limit } });
  } catch (error) { return next(error); }
});

router.post("/enrollments", requireRoles(...STAFF), async (req, res, next) => {
  const centerId = centerFor(req, req.body?.centerId);
  const studentId = String(req.body?.studentId || "");
  const programId = String(req.body?.programId || "");
  const startedAt = new Date(req.body?.startedAt);
  const expectedCompletionAt = new Date(req.body?.expectedCompletionAt);
  if (!(await checkCenter(res, centerId))) return;
  if (!validId(studentId) || !validId(programId) || Number.isNaN(startedAt.valueOf()) || Number.isNaN(expectedCompletionAt.valueOf()) || expectedCompletionAt < startedAt) return sendError(res, 400, "INVALID_ENROLLMENT", "Provide valid student, program, and enrollment dates.");
  const connection = await pool.getConnection();
  const id = randomUUID();
  try {
    await connection.beginTransaction();
    const [[student]] = await connection.execute("SELECT id FROM users WHERE id = ? AND center_id = ? AND role = 'student' AND status = 'active' FOR UPDATE", [studentId, centerId]);
    const [[program]] = await connection.execute("SELECT id, fee_etb FROM training_programs WHERE id = ? AND center_id = ? AND status = 'active' FOR UPDATE", [programId, centerId]);
    if (!student || !program) { await connection.rollback(); return sendError(res, 404, "STUDENT_OR_PROGRAM_NOT_FOUND", "The active student or program was not found in this center."); }
    const batchName = req.body.batchName ? String(req.body.batchName).trim() : null;
    if (batchName && batchName.length > 100) { await connection.rollback(); return sendError(res, 400, "INVALID_ENROLLMENT", "Batch name must be 100 characters or fewer."); }
    await connection.execute("INSERT INTO enrollments (id, center_id, student_id, program_id, batch_name, started_at, expected_completion_at, status) VALUES (?, ?, ?, ?, ?, ?, ?, 'enrolled')", [id, centerId, studentId, programId, batchName, startedAt, expectedCompletionAt]);
    await connection.execute("INSERT INTO fee_assignments (id, enrollment_id, assigned_amount_etb, created_by) VALUES (?, ?, ?, ?)", [randomUUID(), id, program.fee_etb, req.user.id]);
    await writeAuditEvent(connection, { actorId: req.user.id, centerId, action: "enrollment.created", targetType: "enrollment", targetId: id });
    await connection.commit();
    return res.status(201).json({ success: true, data: { id, centerId, studentId, programId, status: "enrolled", feeEtb: program.fee_etb } });
  } catch (error) { await connection.rollback().catch(() => {}); return next(error); }
  finally { connection.release(); }
});

router.patch("/enrollments/:id/status", requireRoles(...STAFF), async (req, res, next) => {
  const centerId = centerFor(req, req.body?.centerId);
  const status = String(req.body?.status || "");
  if (!validId(req.params.id) || !["in_progress", "paused", "completed"].includes(status)) return sendError(res, 400, "INVALID_ENROLLMENT_STATUS", "Choose in_progress, paused, or completed.");
  if (!(await checkCenter(res, centerId))) return;
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [result] = await connection.execute("UPDATE enrollments SET status = ?, completed_at = ?, completion_confirmed_by = ? WHERE id = ? AND center_id = ? AND status <> 'completed'", [status, status === "completed" ? new Date() : null, status === "completed" ? req.user.id : null, req.params.id, centerId]);
    if (!result.affectedRows) { await connection.rollback(); return sendError(res, 404, "ENROLLMENT_NOT_FOUND", "The enrollment was not found or is already completed."); }
    await writeAuditEvent(connection, { actorId: req.user.id, centerId, action: `enrollment.${status}`, targetType: "enrollment", targetId: req.params.id });
    await connection.commit();
    return res.json({ success: true, data: { id: req.params.id, status } });
  } catch (error) { await connection.rollback().catch(() => {}); return next(error); }
  finally { connection.release(); }
});

router.post("/enrollments/:id/reopen", requireRoles(...STAFF), async (req, res, next) => {
  const centerId = centerFor(req, req.body?.centerId);
  if (!validId(req.params.id)) return sendError(res, 400, "INVALID_ID", "The enrollment ID is invalid.");
  if (!(await checkCenter(res, centerId))) return;
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [result] = await connection.execute("UPDATE enrollments SET status = 'in_progress', completed_at = NULL, completion_confirmed_by = NULL WHERE id = ? AND center_id = ? AND status = 'completed'", [req.params.id, centerId]);
    if (!result.affectedRows) { await connection.rollback(); return sendError(res, 404, "COMPLETED_ENROLLMENT_NOT_FOUND", "The completed enrollment was not found."); }
    await writeAuditEvent(connection, { actorId: req.user.id, centerId, action: "enrollment.reopened", targetType: "enrollment", targetId: req.params.id });
    await connection.commit();
    return res.json({ success: true, data: { id: req.params.id, status: "in_progress" } });
  } catch (error) { await connection.rollback().catch(() => {}); return next(error); }
  finally { connection.release(); }
});

router.get("/fees", requireRoles(...STAFF, "student"), async (req, res, next) => {
  try {
    const centerId = req.user.role === "student" ? req.user.center_id : centerFor(req, req.query.centerId);
    if (req.user.role !== "student" && !(await checkCenter(res, centerId))) return;
    const studentFilter = req.user.role === "student" ? " AND e.student_id = ?" : "";
    const params = req.user.role === "student" ? [centerId, req.user.id] : [centerId];
    const [rows] = await pool.execute(`SELECT e.id AS enrollmentId, u.full_name AS studentName, p.name AS programName, COALESCE(f.assigned, 0) AS assignedEtb, COALESCE(f.discount, 0) AS discountEtb, COALESCE(pay.paid, 0) AS paidEtb, GREATEST(COALESCE(f.assigned, 0) - COALESCE(f.discount, 0) - COALESCE(pay.paid, 0), 0) AS balanceEtb FROM enrollments e JOIN users u ON u.id = e.student_id JOIN training_programs p ON p.id = e.program_id LEFT JOIN (SELECT enrollment_id, SUM(assigned_amount_etb) AS assigned, SUM(discount_amount_etb) AS discount FROM fee_assignments GROUP BY enrollment_id) f ON f.enrollment_id = e.id LEFT JOIN (SELECT enrollment_id, SUM(amount_etb) AS paid FROM payments WHERE status = 'confirmed' GROUP BY enrollment_id) pay ON pay.enrollment_id = e.id WHERE e.center_id = ?${studentFilter} ORDER BY u.full_name`, params);
    return res.json({ success: true, data: rows });
  } catch (error) { return next(error); }
});

router.get("/payments", requireRoles(...STAFF, "student"), async (req, res, next) => {
  const studentMode = req.user.role === "student";
  const centerId = studentMode ? req.user.center_id : centerFor(req, req.query.centerId);
  if (!studentMode && !(await checkCenter(res, centerId))) return;
  const { limit, offset, page } = pagination(req);
  try {
    const where = studentMode ? "e.student_id = ?" : "e.center_id = ?";
    const scope = studentMode ? req.user.id : centerId;
    const [rows] = await pool.execute(`SELECT p.id, p.enrollment_id AS enrollmentId, u.full_name AS studentName, p.amount_etb AS amountEtb, p.method, p.reference, p.status, p.paid_at AS paidAt, p.reversal_reason AS reversalReason FROM payments p JOIN enrollments e ON e.id = p.enrollment_id JOIN users u ON u.id = e.student_id WHERE ${where} ORDER BY p.paid_at DESC LIMIT ? OFFSET ?`, [scope, limit, offset]);
    const [[count]] = await pool.execute(`SELECT COUNT(*) AS total FROM payments p JOIN enrollments e ON e.id = p.enrollment_id WHERE ${where}`, [scope]);
    return res.json({ success: true, data: rows, pagination: { page, limit, total: count.total } });
  } catch (error) { return next(error); }
});

router.post("/enrollments/:id/payments", requireRoles(...STAFF), async (req, res, next) => {
  const centerId = centerFor(req, req.body?.centerId);
  const amount = Number(req.body?.amountEtb);
  const method = req.body?.method;
  if (!validId(req.params.id) || !positiveAmount(amount) || !["cash", "bank_transfer"].includes(method)) return sendError(res, 400, "INVALID_PAYMENT", "Provide a positive ETB amount and supported payment method.");
  const paidAt = req.body.paidAt === undefined ? new Date() : new Date(req.body.paidAt);
  if (Number.isNaN(paidAt.valueOf())) return sendError(res, 400, "INVALID_PAYMENT_DATE", "The payment date is invalid.");
  if (!(await checkCenter(res, centerId))) return;
  const connection = await pool.getConnection();
  const id = randomUUID();
  try {
    await connection.beginTransaction();
    const [[enrollment]] = await connection.execute("SELECT id FROM enrollments WHERE id = ? AND center_id = ? FOR UPDATE", [req.params.id, centerId]);
    if (!enrollment) { await connection.rollback(); return sendError(res, 404, "ENROLLMENT_NOT_FOUND", "The enrollment was not found."); }
    const [[balance]] = await connection.execute("SELECT COALESCE(SUM(f.assigned_amount_etb - f.discount_amount_etb), 0) - COALESCE((SELECT SUM(p.amount_etb) FROM payments p WHERE p.enrollment_id = ? AND p.status = 'confirmed'), 0) AS balance FROM fee_assignments f WHERE f.enrollment_id = ?", [req.params.id, req.params.id]);
    if (amount > Number(balance.balance)) { await connection.rollback(); return sendError(res, 409, "PAYMENT_EXCEEDS_BALANCE", "The payment is greater than the remaining balance."); }
    await connection.execute("INSERT INTO payments (id, enrollment_id, amount_etb, method, reference, recorded_by, paid_at) VALUES (?, ?, ?, ?, ?, ?, ?)", [id, req.params.id, amount, method, req.body.reference ? String(req.body.reference).slice(0, 120) : null, req.user.id, paidAt]);
    await writeAuditEvent(connection, { actorId: req.user.id, centerId, action: "payment.recorded", targetType: "payment", targetId: id, metadata: { enrollmentId: req.params.id, amountEtb: amount, method } });
    await connection.commit();
    return res.status(201).json({ success: true, data: { id, enrollmentId: req.params.id, amountEtb: amount, method, status: "confirmed" } });
  } catch (error) { await connection.rollback().catch(() => {}); return next(error); }
  finally { connection.release(); }
});

router.post("/enrollments/:id/fees", requireRoles(...STAFF), async (req, res, next) => {
  const centerId = centerFor(req, req.body?.centerId);
  const assignedAmount = Number(req.body?.assignedAmountEtb);
  const discountAmount = Number(req.body?.discountAmountEtb || 0);
  const reason = req.body?.discountReason ? String(req.body.discountReason).trim() : null;
  if (!validId(req.params.id) || !validEtbAmount(assignedAmount, true) || !validEtbAmount(discountAmount, true) || discountAmount > assignedAmount || (discountAmount > 0 && !reason) || (reason && reason.length > 500)) return sendError(res, 400, "INVALID_FEE_ASSIGNMENT", "Provide valid assigned and discount amounts, with a reason for any discount.");
  if (!(await checkCenter(res, centerId))) return;
  const connection = await pool.getConnection();
  const id = randomUUID();
  try {
    await connection.beginTransaction();
    const [[enrollment]] = await connection.execute("SELECT id FROM enrollments WHERE id = ? AND center_id = ? FOR UPDATE", [req.params.id, centerId]);
    if (!enrollment) { await connection.rollback(); return sendError(res, 404, "ENROLLMENT_NOT_FOUND", "The enrollment was not found."); }
    const [payments] = await connection.execute("SELECT COALESCE(SUM(amount_etb), 0) AS total FROM payments WHERE enrollment_id = ? AND status = 'confirmed'", [req.params.id]);
    if (assignedAmount - discountAmount < Number(payments[0].total)) { await connection.rollback(); return sendError(res, 409, "FEE_BELOW_PAID_AMOUNT", "The fee cannot be reduced below the confirmed amount already paid."); }
    const [[existingAssignment]] = await connection.execute("SELECT id FROM fee_assignments WHERE enrollment_id = ? ORDER BY created_at DESC LIMIT 1 FOR UPDATE", [req.params.id]);
    const feeAssignmentId = existingAssignment?.id || id;
    if (existingAssignment) {
      await connection.execute("UPDATE fee_assignments SET assigned_amount_etb = ?, discount_amount_etb = ?, discount_reason = ? WHERE id = ?", [assignedAmount, discountAmount, reason, feeAssignmentId]);
    } else {
      await connection.execute("INSERT INTO fee_assignments (id, enrollment_id, assigned_amount_etb, discount_amount_etb, discount_reason, created_by) VALUES (?, ?, ?, ?, ?, ?)", [feeAssignmentId, req.params.id, assignedAmount, discountAmount, reason, req.user.id]);
    }
    await writeAuditEvent(connection, { actorId: req.user.id, centerId, action: "fee.updated", targetType: "fee_assignment", targetId: feeAssignmentId, metadata: { enrollmentId: req.params.id, assignedAmountEtb: assignedAmount, discountAmountEtb: discountAmount } });
    await connection.commit();
    return res.status(existingAssignment ? 200 : 201).json({ success: true, data: { id: feeAssignmentId, enrollmentId: req.params.id, assignedAmountEtb: assignedAmount, discountAmountEtb: discountAmount } });
  } catch (error) { await connection.rollback().catch(() => {}); return next(error); }
  finally { connection.release(); }
});

router.post("/payments/:id/reverse", requireRoles(...STAFF), async (req, res, next) => {
  const centerId = centerFor(req, req.body?.centerId);
  const reason = String(req.body?.reason || "").trim();
  if (!validId(req.params.id) || !reason || reason.length > 500) return sendError(res, 400, "INVALID_REVERSAL", "A reversal reason is required.");
  if (!(await checkCenter(res, centerId))) return;
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [result] = await connection.execute("UPDATE payments p JOIN enrollments e ON e.id = p.enrollment_id SET p.status = 'reversed', p.reversed_at = UTC_TIMESTAMP(3), p.reversed_by = ?, p.reversal_reason = ? WHERE p.id = ? AND e.center_id = ? AND p.status = 'confirmed'", [req.user.id, reason, req.params.id, centerId]);
    if (!result.affectedRows) { await connection.rollback(); return sendError(res, 404, "PAYMENT_NOT_FOUND", "The confirmed payment was not found."); }
    await writeAuditEvent(connection, { actorId: req.user.id, centerId, action: "payment.reversed", targetType: "payment", targetId: req.params.id, metadata: { reason } });
    await connection.commit();
    return res.json({ success: true, data: { id: req.params.id, status: "reversed" } });
  } catch (error) { await connection.rollback().catch(() => {}); return next(error); }
  finally { connection.release(); }
});

router.get("/certificates", requireRoles(...STAFF, "student"), async (req, res, next) => {
  try {
    const centerId = req.user.role === "student" ? req.user.center_id : centerFor(req, req.query.centerId);
    if (req.user.role !== "student" && !(await checkCenter(res, centerId))) return;
    const studentScope = req.user.role === "student" ? " AND e.student_id = ?" : "";
    const params = req.user.role === "student" ? [centerId, req.user.id] : [centerId];
    const [rows] = await pool.execute(`SELECT c.id, c.certificate_number AS certificateNumber, c.enrollment_id AS enrollmentId, c.status, c.issued_at AS issuedAt, c.revoked_at AS revokedAt, e.student_id AS studentId, u.full_name AS studentName, p.name AS programName FROM certificates c JOIN enrollments e ON e.id = c.enrollment_id JOIN users u ON u.id = e.student_id JOIN training_programs p ON p.id = e.program_id WHERE e.center_id = ?${studentScope} ORDER BY c.created_at DESC`, params);
    return res.json({ success: true, data: rows });
  } catch (error) { return next(error); }
});

router.post("/certificates", requireRoles(...STAFF), async (req, res, next) => {
  const centerId = centerFor(req, req.body?.centerId);
  const enrollmentId = String(req.body?.enrollmentId || "");
  const certificateNumber = String(req.body?.certificateNumber || "").trim();
  if (!validId(enrollmentId) || !certificateNumber || certificateNumber.length > 80) return sendError(res, 400, "INVALID_CERTIFICATE", "Provide a valid enrollment and certificate number.");
  if (!(await checkCenter(res, centerId))) return;
  const connection = await pool.getConnection();
  const id = randomUUID();
  try {
    await connection.beginTransaction();
    const [[enrollment]] = await connection.execute("SELECT e.id, c.require_full_payment_for_certificate AS requiresFullPayment FROM enrollments e JOIN centers c ON c.id = e.center_id WHERE e.id = ? AND e.center_id = ? AND e.status = 'completed' FOR UPDATE", [enrollmentId, centerId]);
    if (!enrollment) { await connection.rollback(); return sendError(res, 409, "ENROLLMENT_NOT_COMPLETE", "A certificate requires a completed enrollment."); }
    if (enrollment.requiresFullPayment) {
      const [[balance]] = await connection.execute("SELECT COALESCE(SUM(f.assigned_amount_etb - f.discount_amount_etb), 0) - COALESCE((SELECT SUM(p.amount_etb) FROM payments p WHERE p.enrollment_id = ? AND p.status = 'confirmed'), 0) AS balance FROM fee_assignments f WHERE f.enrollment_id = ?", [enrollmentId, enrollmentId]);
      if (Number(balance.balance) > 0) { await connection.rollback(); return sendError(res, 409, "FEE_BALANCE_REMAINING", "The enrollment must be fully paid before issuing a certificate."); }
    }
    await connection.execute("INSERT INTO certificates (id, certificate_number, enrollment_id, status, issued_at, issued_by) VALUES (?, ?, ?, 'issued', UTC_TIMESTAMP(3), ?)", [id, certificateNumber, enrollmentId, req.user.id]);
    await writeAuditEvent(connection, { actorId: req.user.id, centerId, action: "certificate.issued", targetType: "certificate", targetId: id });
    await connection.commit();
    return res.status(201).json({ success: true, data: { id, certificateNumber, enrollmentId, status: "issued" } });
  } catch (error) { await connection.rollback().catch(() => {}); if (error.code === "ER_DUP_ENTRY") return sendError(res, 409, "CERTIFICATE_NUMBER_EXISTS", "That certificate number is already in use."); return next(error); }
  finally { connection.release(); }
});

router.post("/certificates/:id/revoke", requireRoles(...STAFF), async (req, res, next) => {
  const centerId = centerFor(req, req.body?.centerId);
  const reason = String(req.body?.reason || "").trim();
  if (!validId(req.params.id) || !reason || reason.length > 500) return sendError(res, 400, "INVALID_REVOCATION", "A revocation reason is required.");
  if (!(await checkCenter(res, centerId))) return;
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [result] = await connection.execute("UPDATE certificates c JOIN enrollments e ON e.id = c.enrollment_id SET c.status = 'revoked', c.revoked_at = UTC_TIMESTAMP(3), c.revoked_by = ?, c.revocation_reason = ? WHERE c.id = ? AND e.center_id = ? AND c.status = 'issued'", [req.user.id, reason, req.params.id, centerId]);
    if (!result.affectedRows) { await connection.rollback(); return sendError(res, 404, "CERTIFICATE_NOT_FOUND", "The issued certificate was not found."); }
    await writeAuditEvent(connection, { actorId: req.user.id, centerId, action: "certificate.revoked", targetType: "certificate", targetId: req.params.id, metadata: { reason } });
    await connection.commit();
    return res.json({ success: true, data: { id: req.params.id, status: "revoked" } });
  } catch (error) { await connection.rollback().catch(() => {}); return next(error); }
  finally { connection.release(); }
});

router.post("/certificates/:id/reissue", requireRoles(...STAFF), async (req, res, next) => {
  const centerId = centerFor(req, req.body?.centerId);
  const certificateNumber = String(req.body?.certificateNumber || "").trim();
  if (!validId(req.params.id) || !certificateNumber || certificateNumber.length > 80) return sendError(res, 400, "INVALID_REISSUE", "Provide a valid replacement certificate number.");
  if (!(await checkCenter(res, centerId))) return;
  const connection = await pool.getConnection();
  const replacementId = randomUUID();
  try {
    await connection.beginTransaction();
    const [[oldCertificate]] = await connection.execute(
      `SELECT c.id, c.enrollment_id AS enrollmentId, ctr.require_full_payment_for_certificate AS requiresFullPayment
       FROM certificates c JOIN enrollments e ON e.id = c.enrollment_id JOIN centers ctr ON ctr.id = e.center_id
       WHERE c.id = ? AND e.center_id = ? AND c.status = 'issued' FOR UPDATE`, [req.params.id, centerId],
    );
    if (!oldCertificate) { await connection.rollback(); return sendError(res, 404, "ISSUED_CERTIFICATE_NOT_FOUND", "The issued certificate was not found."); }
    if (oldCertificate.requiresFullPayment) {
      const [[balance]] = await connection.execute("SELECT COALESCE(SUM(f.assigned_amount_etb - f.discount_amount_etb), 0) - COALESCE((SELECT SUM(p.amount_etb) FROM payments p WHERE p.enrollment_id = ? AND p.status = 'confirmed'), 0) AS balance FROM fee_assignments f WHERE f.enrollment_id = ?", [oldCertificate.enrollmentId, oldCertificate.enrollmentId]);
      if (Number(balance.balance) > 0) { await connection.rollback(); return sendError(res, 409, "FEE_BALANCE_REMAINING", "The enrollment must be fully paid before reissuing a certificate."); }
    }
    await connection.execute("UPDATE certificates SET status = 'revoked', revoked_at = UTC_TIMESTAMP(3), revoked_by = ?, revocation_reason = ? WHERE id = ?", [req.user.id, `Reissued as ${certificateNumber}`, req.params.id]);
    await connection.execute("INSERT INTO certificates (id, certificate_number, enrollment_id, status, issued_at, issued_by, reissued_from_id) VALUES (?, ?, ?, 'issued', UTC_TIMESTAMP(3), ?, ?)", [replacementId, certificateNumber, oldCertificate.enrollmentId, req.user.id, req.params.id]);
    await writeAuditEvent(connection, { actorId: req.user.id, centerId, action: "certificate.reissued", targetType: "certificate", targetId: replacementId, metadata: { replacedCertificateId: req.params.id } });
    await connection.commit();
    return res.status(201).json({ success: true, data: { id: replacementId, certificateNumber, enrollmentId: oldCertificate.enrollmentId, reissuedFromId: req.params.id, status: "issued" } });
  } catch (error) { await connection.rollback().catch(() => {}); if (error.code === "ER_DUP_ENTRY") return sendError(res, 409, "CERTIFICATE_NUMBER_EXISTS", "That certificate number is already in use."); return next(error); }
  finally { connection.release(); }
});

router.get("/settings", requireRoles(...STAFF), async (req, res, next) => {
  const centerId = centerFor(req, req.query.centerId);
  if (!(await checkCenter(res, centerId))) return;
  try {
    const [rows] = await pool.execute("SELECT id, name, slug, address, email, phone, website, description, require_full_payment_for_certificate AS requireFullPaymentForCertificate FROM centers WHERE id = ?", [centerId]);
    return res.json({ success: true, data: rows[0] });
  } catch (error) { return next(error); }
});

router.get("/system-settings", requireRoles("system_admin"), async (_req, res, next) => {
  try {
    const [rows] = await pool.execute("SELECT setting_key AS settingKey, setting_value AS settingValue, updated_at AS updatedAt FROM system_settings ORDER BY setting_key");
    return res.json({ success: true, data: rows });
  } catch (error) { return next(error); }
});

router.put("/system-settings/:key", requireRoles("system_admin"), async (req, res, next) => {
  const key = String(req.params.key || "");
  if (!/^[a-z][a-z0-9_.-]{1,119}$/.test(key) || /secret|token|password|credential|key/i.test(key) || req.body?.value === undefined) return sendError(res, 400, "INVALID_SYSTEM_SETTING", "Use a valid non-secret setting key and provide a JSON value.");
  let value;
  try { value = JSON.stringify(req.body.value); } catch { return sendError(res, 400, "INVALID_SYSTEM_SETTING", "The setting value must be valid JSON data."); }
  if (value.length > 10000) return sendError(res, 400, "INVALID_SYSTEM_SETTING", "The setting value is too large.");
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    await connection.execute("INSERT INTO system_settings (setting_key, setting_value, updated_by) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value), updated_by = VALUES(updated_by)", [key, value, req.user.id]);
    await writeAuditEvent(connection, { actorId: req.user.id, action: "system_setting.updated", targetType: "system_setting", targetId: key });
    await connection.commit();
    return res.json({ success: true, data: { settingKey: key, settingValue: req.body.value } });
  } catch (error) { await connection.rollback().catch(() => {}); return next(error); }
  finally { connection.release(); }
});

router.get("/reports", requireRoles(...STAFF), async (req, res, next) => {
  const centerId = centerFor(req, req.query.centerId);
  if (!(await checkCenter(res, centerId))) return;
  try {
    const [[students]] = await pool.execute("SELECT COUNT(*) AS total FROM users WHERE center_id = ? AND role = 'student'", [centerId]);
    const [[enrollmentCounts]] = await pool.execute("SELECT COUNT(*) AS total, SUM(status = 'completed') AS completed, SUM(status IN ('enrolled', 'in_progress')) AS active FROM enrollments WHERE center_id = ?", [centerId]);
    const [[financials]] = await pool.execute("SELECT COALESCE(SUM(CASE WHEN p.status = 'confirmed' THEN p.amount_etb ELSE 0 END), 0) AS collectedEtb, COALESCE(SUM(CASE WHEN p.status = 'reversed' THEN p.amount_etb ELSE 0 END), 0) AS reversedEtb FROM payments p JOIN enrollments e ON e.id = p.enrollment_id WHERE e.center_id = ?", [centerId]);
    const [[outstanding]] = await pool.execute("SELECT GREATEST(COALESCE(SUM(f.assigned_amount_etb - f.discount_amount_etb), 0) - COALESCE((SELECT SUM(p.amount_etb) FROM payments p JOIN enrollments e2 ON e2.id = p.enrollment_id WHERE e2.center_id = ? AND p.status = 'confirmed'), 0), 0) AS outstandingEtb FROM fee_assignments f JOIN enrollments e ON e.id = f.enrollment_id WHERE e.center_id = ?", [centerId, centerId]);
    const [[certificates]] = await pool.execute("SELECT SUM(c.status = 'issued') AS issued, SUM(c.status = 'revoked') AS revoked, SUM(c.status = 'pending') AS pending FROM certificates c JOIN enrollments e ON e.id = c.enrollment_id WHERE e.center_id = ?", [centerId]);
    return res.json({ success: true, data: { students: students.total, enrollments: enrollmentCounts, financials: { ...financials, outstandingEtb: outstanding.outstandingEtb }, certificates } });
  } catch (error) { return next(error); }
});

router.patch("/settings", requireRoles(...STAFF), async (req, res, next) => {
  const centerId = centerFor(req, req.body?.centerId);
  if (!(await checkCenter(res, centerId))) return;
  const fields = ["name", "address", "email", "phone", "website", "description"];
  const updates = fields.filter((field) => req.body?.[field] !== undefined);
  if (req.body?.requireFullPaymentForCertificate !== undefined) updates.push("requireFullPaymentForCertificate");
  if (!updates.length) return sendError(res, 400, "NO_SETTING_CHANGES", "Provide at least one supported setting.");
  const maxLengths = { name: 160, address: 500, email: 254, phone: 40, website: 255, description: 5000 };
  for (const field of updates) {
    if (field === "requireFullPaymentForCertificate") {
      if (typeof req.body[field] !== "boolean") return sendError(res, 400, "INVALID_SETTING", "requireFullPaymentForCertificate must be true or false.");
    } else if (typeof req.body[field] !== "string" || req.body[field].length > maxLengths[field] || (field === "name" && !req.body[field].trim())) {
      return sendError(res, 400, "INVALID_SETTING", `The ${field} setting has an invalid value.`);
    }
  }
  if (req.body.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(req.body.email)) return sendError(res, 400, "INVALID_SETTING", "The center email is invalid.");
  const columns = { name: "name", address: "address", email: "email", phone: "phone", website: "website", description: "description", requireFullPaymentForCertificate: "require_full_payment_for_certificate" };
  const params = updates.map((field) => req.body[field]);
  const sql = updates.map((field) => `${columns[field]} = ?`).join(", ");
  try {
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();
      await connection.execute(`UPDATE centers SET ${sql} WHERE id = ?`, [...params, centerId]);
      await writeAuditEvent(connection, { actorId: req.user.id, centerId, action: "center.settings_updated", targetType: "center", targetId: centerId, metadata: { fields: updates } });
      await connection.commit();
    } catch (error) { await connection.rollback().catch(() => {}); throw error; }
    finally { connection.release(); }
    return res.json({ success: true, data: { updated: updates } });
  } catch (error) { return next(error); }
});

router.get("/audit", requireRoles("system_admin", "admin"), async (req, res, next) => {
  const centerId = centerFor(req, req.query.centerId);
  if (req.user.role !== "system_admin" && !(await checkCenter(res, centerId))) return;
  if (req.user.role === "system_admin" && centerId && !(await checkCenter(res, centerId))) return;
  const { limit, offset, page } = pagination(req);
  try {
    const where = centerId ? "center_id = ?" : req.user.role === "system_admin" ? "1 = 1" : "center_id = ?";
    const scope = centerId || req.user.center_id;
    const params = where === "1 = 1" ? [limit, offset] : [scope, limit, offset];
    const [rows] = await pool.execute(`SELECT id, center_id AS centerId, actor_user_id AS actorUserId, action, target_type AS targetType, target_id AS targetId, metadata, occurred_at AS occurredAt FROM audit_events WHERE ${where} ORDER BY occurred_at DESC LIMIT ? OFFSET ?`, params);
    const [[count]] = where === "1 = 1"
      ? await pool.execute("SELECT COUNT(*) AS total FROM audit_events")
      : await pool.execute(`SELECT COUNT(*) AS total FROM audit_events WHERE ${where}`, [scope]);
    return res.json({ success: true, data: rows, pagination: { page, limit, total: count.total } });
  } catch (error) { return next(error); }
});

export default router;
