import { Router } from "express";
import { randomUUID } from "node:crypto";
import { pool } from "../db/pool.js";
import { deliverOutboxItem } from "../services/notificationOutbox.js";

const router = Router();

const REQUIRED_FIELDS = [
  "fullName",
  "phone",
  "email",
  "gender",
  "age",
  "city",
  "course",
  "level",
  "schedule",
];

const ALLOWED_GENDERS = ["Female", "Male", "Prefer not to say"];
const ALLOWED_LEVELS = ["Beginner", "Intermediate", "Advanced"];
const ALLOWED_SCHEDULES = ["Day Classes", "Night Classes"];

function normalizePhone(value) {
  return String(value || "")
    .replace(/[\s()-]/g, "")
    .trim();
}

function isValidEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value || "").trim());
}

function isValidPhone(value) {
  return /^\+?[0-9]{8,15}$/.test(value);
}

function pushError(errors, field, message) {
  errors.push({ field, message });
}

function validateRegistrationPayload(payload) {
  const errors = [];
  const data = payload && typeof payload === "object" ? payload : {};

  for (const field of REQUIRED_FIELDS) {
    const value = String(data[field] || "").trim();
    if (!value) {
      pushError(errors, field, `${field} is required`);
    }
  }

  const normalizedPhone = normalizePhone(data.phone);
  const email = String(data.email || "").trim();
  const age = Number(data.age);

  if (email && !isValidEmail(email)) {
    pushError(errors, "email", "email must be a valid email address");
  }

  if (normalizedPhone && !isValidPhone(normalizedPhone)) {
    pushError(errors, "phone", "phone must be 8-15 digits with optional +");
  }

  if (!Number.isFinite(age) || age < 10 || age > 100) {
    pushError(errors, "age", "age must be between 10 and 100");
  }

  if (data.gender && !ALLOWED_GENDERS.includes(data.gender)) {
    pushError(errors, "gender", "gender value is not allowed");
  }

  if (data.level && !ALLOWED_LEVELS.includes(data.level)) {
    pushError(errors, "level", "level value is not allowed");
  }

  if (data.schedule && !ALLOWED_SCHEDULES.includes(data.schedule)) {
    pushError(errors, "schedule", "schedule value is not allowed");
  }

  return {
    errors,
    sanitized: {
      fullName: String(data.fullName || "").trim(),
      phone: normalizedPhone,
      email,
      gender: String(data.gender || "").trim(),
      age,
      city: String(data.city || "").trim(),
      course: String(data.course || "").trim(),
      level: String(data.level || "").trim(),
      schedule: String(data.schedule || "").trim(),
      // message: String(data.message || "").trim(),
      // source: String(data.source || "").trim(),
    },
  };
}

router.post("/", async (req, res) => {
  const { errors, sanitized } = validateRegistrationPayload(req.body);

  if (errors.length > 0) {
    return res.status(400).json({
      success: false,
      message: "Validation failed",
      errors,
    });
  }

  const connection = await pool.getConnection();
  const inquiryId = randomUUID();
  const notificationId = randomUUID();
  try {
    await connection.beginTransaction();
    await connection.execute(
      `INSERT INTO registration_inquiries
        (id, full_name, phone, email, gender, age, city, course, level, schedule)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        inquiryId,
        sanitized.fullName,
        sanitized.phone,
        sanitized.email,
        sanitized.gender,
        sanitized.age,
        sanitized.city,
        sanitized.course,
        sanitized.level,
        sanitized.schedule,
      ],
    );
    await connection.execute(
      `INSERT INTO notification_outbox (id, inquiry_id, channel, available_at)
       VALUES (?, ?, 'telegram', UTC_TIMESTAMP(3))`,
      [notificationId, inquiryId],
    );
    await connection.commit();

    void deliverOutboxItem(notificationId).catch((error) => {
      console.error("Could not start registration notification delivery", {
        code: error?.code || "UNKNOWN",
        errorName: error?.name,
      });
    });

    return res.status(201).json({
      success: true,
      message: "Registration submitted successfully. We will contact you soon.",
      data: { id: inquiryId, notificationStatus: "queued" },
    });
  } catch (error) {
    await connection.rollback().catch(() => {});
    console.error("Registration persistence failed", {
      code: error?.code || "UNKNOWN",
      errorName: error?.name,
    });
    return res.status(500).json({ success: false, message: "Registration could not be saved" });
  } finally {
    connection.release();
  }
});

export default router;
