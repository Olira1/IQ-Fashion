import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { loadEnv } from "../config/env.js";

const env = loadEnv();
const storageRoot = path.resolve(env.FILE_STORAGE_DIR || path.join(process.cwd(), "storage", "uploads"));

// Keep storage behind this small interface so a persistent object store can replace disk storage later.
export async function saveProfileImage(userId, buffer) {
  const extension = detectImageType(buffer);
  if (!extension) throw Object.assign(new Error("Upload a valid WEBP, PNG, or JPEG image."), { code: "INVALID_IMAGE" });
  const key = `profiles/${userId}/${randomUUID()}.${extension}`;
  const destination = resolveKey(key);
  await mkdir(path.dirname(destination), { recursive: true });
  await writeFile(destination, buffer, { flag: "wx", mode: 0o600 });
  return { key, contentType: extension === "webp" ? "image/webp" : extension === "png" ? "image/png" : "image/jpeg" };
}

export async function readProfileImage(key) {
  const extension = path.extname(key).slice(1).toLowerCase();
  const contentType = { webp: "image/webp", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg" }[extension];
  if (!contentType) return null;
  try { return { buffer: await readFile(resolveKey(key)), contentType }; }
  catch (error) { if (error.code === "ENOENT") return null; throw error; }
}

export async function removeProfileImage(key) {
  if (!key) return;
  try { await unlink(resolveKey(key)); }
  catch (error) { if (error.code !== "ENOENT") throw error; }
}

function resolveKey(key) {
  if (typeof key !== "string" || !/^profiles\/[0-9a-f-]{36}\/[0-9a-f-]{36}\.(webp|png|jpg|jpeg)$/i.test(key)) {
    throw Object.assign(new Error("The stored file key is invalid."), { code: "INVALID_FILE_KEY" });
  }
  const resolved = path.resolve(storageRoot, key);
  if (!resolved.startsWith(`${storageRoot}${path.sep}`)) throw Object.assign(new Error("The stored file key is invalid."), { code: "INVALID_FILE_KEY" });
  return resolved;
}

function detectImageType(buffer) {
  if (!Buffer.isBuffer(buffer)) return null;
  if (buffer.length >= 12 && buffer.toString("ascii", 0, 4) === "RIFF" && buffer.toString("ascii", 8, 12) === "WEBP") return "webp";
  if (buffer.length >= 8 && buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) return "png";
  if (buffer.length >= 3 && buffer[0] === 255 && buffer[1] === 216 && buffer[2] === 255) return "jpg";
  return null;
}
