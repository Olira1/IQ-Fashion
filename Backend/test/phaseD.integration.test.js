import assert from "node:assert/strict";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { once } from "node:events";
import { after, test } from "node:test";
import app from "../src/app.js";
import { pool } from "../src/db/pool.js";
import { loadEnv } from "../src/config/env.js";
import { hashPassword } from "../src/services/password.js";

const env = loadEnv();
const fixturePrefix = `test-d-${randomUUID().slice(0, 8)}`;
const centerIds = [];
const userIds = [];
const inquiryIds = [];
const settingKeys = [];
let server;
let baseUrl;
let systemCookie;
let adminCookie;
let studentCookie;

function cookieFor(token) {
  return `${env.SESSION_COOKIE_NAME}=${token}`;
}

async function request(path, { method = "GET", cookie, body } = {}) {
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      ...(cookie ? { Cookie: cookie } : {}),
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const payload = await response.json();
  return { status: response.status, payload };
}

async function createSession(userId) {
  const token = randomBytes(32).toString("base64url");
  await pool.execute(
    "INSERT INTO sessions (id, user_id, token_hash, expires_at) VALUES (?, ?, ?, DATE_ADD(UTC_TIMESTAMP(3), INTERVAL 1 HOUR))",
    [randomUUID(), userId, createHash("sha256").update(token).digest()],
  );
  return cookieFor(token);
}

async function createCenter(name, slug, cookie) {
  const result = await request("/api/v1/portal/centers", {
    method: "POST",
    cookie,
    body: { name, slug },
  });
  assert.equal(result.status, 201, JSON.stringify(result.payload));
  centerIds.push(result.payload.data.id);
  return result.payload.data.id;
}

async function cleanup() {
  try {
    if (settingKeys.length) {
      const marks = settingKeys.map(() => "?").join(",");
      await pool.execute(`DELETE FROM system_settings WHERE setting_key IN (${marks})`, settingKeys);
    }
    if (inquiryIds.length) {
      const marks = inquiryIds.map(() => "?").join(",");
      await pool.execute(`DELETE FROM notification_outbox WHERE inquiry_id IN (${marks})`, inquiryIds);
      await pool.execute(`DELETE FROM registration_inquiries WHERE id IN (${marks})`, inquiryIds);
    }
    if (fixturePrefix) {
      await pool.execute("DELETE FROM verification_events WHERE certificate_number LIKE ?", [`${fixturePrefix}%`]);
    }
    if (centerIds.length) {
      const marks = centerIds.map(() => "?").join(",");
      await pool.execute(`UPDATE certificates c JOIN enrollments e ON e.id = c.enrollment_id SET c.reissued_from_id = NULL WHERE e.center_id IN (${marks})`, centerIds);
      await pool.execute(`DELETE c FROM certificates c JOIN enrollments e ON e.id = c.enrollment_id WHERE e.center_id IN (${marks})`, centerIds);
      await pool.execute(`DELETE p FROM payments p JOIN enrollments e ON e.id = p.enrollment_id WHERE e.center_id IN (${marks})`, centerIds);
      await pool.execute(`DELETE f FROM fee_assignments f JOIN enrollments e ON e.id = f.enrollment_id WHERE e.center_id IN (${marks})`, centerIds);
      await pool.execute(`DELETE FROM audit_events WHERE center_id IN (${marks})`, centerIds);
      await pool.execute(`DELETE FROM enrollments WHERE center_id IN (${marks})`, centerIds);
      await pool.execute(`DELETE FROM training_programs WHERE center_id IN (${marks})`, centerIds);
      await pool.execute(`DELETE FROM users WHERE center_id IN (${marks})`, centerIds);
      await pool.execute(`DELETE FROM centers WHERE id IN (${marks})`, centerIds);
    }
    if (userIds.length) {
      const marks = userIds.map(() => "?").join(",");
      await pool.execute(`DELETE FROM sessions WHERE user_id IN (${marks})`, userIds);
      await pool.execute(`DELETE FROM audit_events WHERE actor_user_id IN (${marks})`, userIds);
      await pool.execute(`DELETE FROM users WHERE id IN (${marks})`, userIds);
    }
  } finally {
    if (server?.listening) {
      await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
    }
    await pool.end();
  }
}

after(cleanup);

test("Phase D APIs persist, scope, and transition business records", async () => {
  server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  baseUrl = `http://127.0.0.1:${server.address().port}`;

  const systemId = randomUUID();
  userIds.push(systemId);
  await pool.execute(
    "INSERT INTO users (id, center_id, email, password_hash, full_name, role) VALUES (?, NULL, ?, ?, ?, 'system_admin')",
    [systemId, `${fixturePrefix}-system@example.test`, await hashPassword(randomBytes(24).toString("hex")), "Phase D Test System Admin"],
  );
  systemCookie = await createSession(systemId);

  assert.equal((await request("/api/v1/portal/centers")).status, 401);
  const centerId = await createCenter("Phase D Test Center", `${fixturePrefix}-one`, systemCookie);
  const secondCenterId = await createCenter("Phase D Isolation Center", `${fixturePrefix}-two`, systemCookie);

  const adminResult = await request("/api/v1/portal/admins", {
    method: "POST",
    cookie: systemCookie,
    body: { centerId, fullName: "Phase D Test Admin", email: `${fixturePrefix}-admin@example.test`, password: "PhaseD-Test-Password-83!" },
  });
  assert.equal(adminResult.status, 201, JSON.stringify(adminResult.payload));
  const adminId = adminResult.payload.data.id;
  userIds.push(adminId);
  adminCookie = await createSession(adminId);

  const forbiddenCenters = await request("/api/v1/portal/centers", { cookie: adminCookie });
  assert.equal(forbiddenCenters.status, 403);

  const programResult = await request("/api/v1/portal/programs", {
    method: "POST", cookie: adminCookie,
    body: { name: "Integration Test Sewing", description: "Temporary test program", durationMonths: 6, feeEtb: 1200 },
  });
  assert.equal(programResult.status, 201, JSON.stringify(programResult.payload));
  const programId = programResult.payload.data.id;

  const studentResult = await request("/api/v1/portal/students", {
    method: "POST", cookie: adminCookie,
    body: { fullName: "Phase D Test Student", email: `${fixturePrefix}-student@example.test`, password: "PhaseD-Student-Password-83!", studentId: `${fixturePrefix}-S1` },
  });
  assert.equal(studentResult.status, 201, JSON.stringify(studentResult.payload));
  const studentId = studentResult.payload.data.id;
  userIds.push(studentId);
  studentCookie = await createSession(studentId);

  const secondCenterStudent = await request("/api/v1/portal/students", {
    method: "POST", cookie: systemCookie,
    body: { centerId: secondCenterId, fullName: "Other Center Test Student", email: `${fixturePrefix}-other-student@example.test`, password: "PhaseD-Other-Student-Password!" },
  });
  assert.equal(secondCenterStudent.status, 201, JSON.stringify(secondCenterStudent.payload));
  userIds.push(secondCenterStudent.payload.data.id);

  const enrollmentResult = await request("/api/v1/portal/enrollments", {
    method: "POST", cookie: adminCookie,
    body: { studentId, programId, startedAt: "2027-01-01T00:00:00.000Z", expectedCompletionAt: "2027-06-30T00:00:00.000Z" },
  });
  assert.equal(enrollmentResult.status, 201, JSON.stringify(enrollmentResult.payload));
  const enrollmentId = enrollmentResult.payload.data.id;

  const otherCenterStudents = await request(`/api/v1/portal/students?centerId=${secondCenterId}`, { cookie: adminCookie });
  assert.equal(otherCenterStudents.status, 200);
  assert.equal(otherCenterStudents.payload.data.some((row) => row.id === studentId), true);
  assert.equal(otherCenterStudents.payload.data.some((row) => row.id === secondCenterStudent.payload.data.id), false);

  const overpayment = await request(`/api/v1/portal/enrollments/${enrollmentId}/payments`, {
    method: "POST", cookie: adminCookie, body: { amountEtb: 1201, method: "cash" },
  });
  assert.equal(overpayment.status, 409);
  const paymentResult = await request(`/api/v1/portal/enrollments/${enrollmentId}/payments`, {
    method: "POST", cookie: adminCookie, body: { amountEtb: 400, method: "cash" },
  });
  assert.equal(paymentResult.status, 201, JSON.stringify(paymentResult.payload));
  const reversed = await request(`/api/v1/portal/payments/${paymentResult.payload.data.id}/reverse`, {
    method: "POST", cookie: adminCookie, body: { reason: "Integration test reversal" },
  });
  assert.equal(reversed.status, 200, JSON.stringify(reversed.payload));

  const feeAdjustment = await request(`/api/v1/portal/enrollments/${enrollmentId}/fees`, {
    method: "POST", cookie: adminCookie, body: { assignedAmountEtb: 1200, discountAmountEtb: 100, discountReason: "Test scholarship" },
  });
  assert.equal(feeAdjustment.status, 201, JSON.stringify(feeAdjustment.payload));
  const finalPayment = await request(`/api/v1/portal/enrollments/${enrollmentId}/payments`, {
    method: "POST", cookie: adminCookie, body: { amountEtb: 1100, method: "bank_transfer", reference: `${fixturePrefix}-payment` },
  });
  assert.equal(finalPayment.status, 201, JSON.stringify(finalPayment.payload));

  const studentEnrollments = await request("/api/v1/portal/enrollments", { cookie: studentCookie });
  assert.equal(studentEnrollments.status, 200);
  assert.equal(studentEnrollments.payload.data.length, 1);
  assert.equal(studentEnrollments.payload.data[0].id, enrollmentId);

  const completed = await request(`/api/v1/portal/enrollments/${enrollmentId}/status`, {
    method: "PATCH", cookie: adminCookie, body: { status: "completed" },
  });
  assert.equal(completed.status, 200, JSON.stringify(completed.payload));
  const reopened = await request(`/api/v1/portal/enrollments/${enrollmentId}/reopen`, { method: "POST", cookie: adminCookie, body: {} });
  assert.equal(reopened.status, 200, JSON.stringify(reopened.payload));
  const completedAgain = await request(`/api/v1/portal/enrollments/${enrollmentId}/status`, {
    method: "PATCH", cookie: adminCookie, body: { status: "completed" },
  });
  assert.equal(completedAgain.status, 200);

  const certificateNumber = `${fixturePrefix}-CERT-1`;
  const certificateResult = await request("/api/v1/portal/certificates", {
    method: "POST", cookie: adminCookie, body: { enrollmentId, certificateNumber },
  });
  assert.equal(certificateResult.status, 201, JSON.stringify(certificateResult.payload));
  const verification = await request(`/api/v1/certificates/${certificateNumber}`);
  assert.equal(verification.status, 200);
  assert.equal(verification.payload.data.valid, true);
  assert.equal("studentName" in verification.payload.data, false);

  const replacementNumber = `${fixturePrefix}-CERT-2`;
  const reissue = await request(`/api/v1/portal/certificates/${certificateResult.payload.data.id}/reissue`, {
    method: "POST", cookie: adminCookie, body: { certificateNumber: replacementNumber },
  });
  assert.equal(reissue.status, 201, JSON.stringify(reissue.payload));
  assert.equal((await request(`/api/v1/certificates/${certificateNumber}`)).payload.data.status, "revoked");
  const revoked = await request(`/api/v1/portal/certificates/${reissue.payload.data.id}/revoke`, {
    method: "POST", cookie: adminCookie, body: { reason: "Integration test cleanup path" },
  });
  assert.equal(revoked.status, 200);

  const settings = await request("/api/v1/portal/settings", {
    method: "PATCH", cookie: adminCookie, body: { requireFullPaymentForCertificate: true },
  });
  assert.equal(settings.status, 200, JSON.stringify(settings.payload));
  const reports = await request("/api/v1/portal/reports", { cookie: adminCookie });
  assert.equal(reports.status, 200);
  assert.equal(Number(reports.payload.data.students), 1);
  const audit = await request("/api/v1/portal/audit", { cookie: adminCookie });
  assert.equal(audit.status, 200);
  assert.ok(audit.payload.data.some((row) => row.action === "certificate.reissued"));

  const settingKey = `${fixturePrefix}.test_value`;
  settingKeys.push(settingKey);
  const systemSetting = await request(`/api/v1/portal/system-settings/${settingKey}`, {
    method: "PUT", cookie: systemCookie, body: { value: { enabled: true } },
  });
  assert.equal(systemSetting.status, 200, JSON.stringify(systemSetting.payload));

  const originalBotToken = process.env.TELEGRAM_BOT_TOKEN;
  const originalGroupId = process.env.TELEGRAM_GROUP_ID;
  process.env.TELEGRAM_BOT_TOKEN = "";
  process.env.TELEGRAM_GROUP_ID = "";
  try {
    const registration = await request("/api/register", {
      method: "POST",
      body: {
        fullName: "Phase D Test Applicant", phone: "+251911223344", email: `${fixturePrefix}-applicant@example.test`,
        gender: "Prefer not to say", age: 25, city: "Test City", course: "Integration Test Course",
        level: "Beginner", schedule: "Day Classes",
      },
    });
    assert.equal(registration.status, 201, JSON.stringify(registration.payload));
    inquiryIds.push(registration.payload.data.id);
    let outboxRows = [];
    for (let attempt = 0; attempt < 30; attempt += 1) {
      const [rows] = await pool.execute("SELECT status, attempts, last_error_code FROM notification_outbox WHERE inquiry_id = ?", [registration.payload.data.id]);
      outboxRows = rows;
      if (rows.length && rows[0].status === "pending" && Number(rows[0].attempts) === 1) break;
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
    assert.equal(outboxRows.length, 1);
    assert.equal(outboxRows[0].status, "pending");
    assert.equal(Number(outboxRows[0].attempts), 1);
    assert.equal(outboxRows[0].last_error_code, "TELEGRAM_CONFIG_MISSING");
  } finally {
    if (originalBotToken === undefined) delete process.env.TELEGRAM_BOT_TOKEN;
    else process.env.TELEGRAM_BOT_TOKEN = originalBotToken;
    if (originalGroupId === undefined) delete process.env.TELEGRAM_GROUP_ID;
    else process.env.TELEGRAM_GROUP_ID = originalGroupId;
  }
});
