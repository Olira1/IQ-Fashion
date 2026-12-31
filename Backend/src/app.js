import cors from "cors";
import express from "express";
import helmet from "helmet";
import morgan from "morgan";
import cookieParser from "cookie-parser";

import { loadEnv } from "./config/env.js";
import healthRouter from "./routes/health.js";
import registerRouter from "./routes/register.js";
import chatRouter from "./routes/chat.js";
import authRouter from "./routes/auth.js";
import portalRouter from "./routes/portal.js";
import verificationRouter from "./routes/verification.js";

const app = express();
const env = loadEnv();
const allowedOrigins = String(env.CORS_ORIGIN || "")
  .split(",")
  .map((origin) => origin.trim().replace(/\/+$/, ""))
  .filter(Boolean);

app.use(helmet());
app.use(
  cors({
    credentials: true,
    origin(origin, callback) {
      // Allow non-browser requests (no Origin header).
      if (!origin) {
        callback(null, true);
        return;
      }

      const normalizedOrigin = origin.replace(/\/+$/, "");
      if (allowedOrigins.includes(normalizedOrigin)) {
        callback(null, true);
        return;
      }

      // Deny without throwing: the browser still blocks the response,
      // but the server logs one clean line instead of a stack trace.
      console.warn(`CORS: blocked request from origin ${normalizedOrigin}`);
      callback(null, false);
    },
  }),
);
app.use(express.json({ limit: "100kb" }));
app.use(cookieParser());
app.use(morgan("dev"));

app.get("/", (_req, res) => {
  res.json({ success: true, message: "Backend API is running." });
});

app.use("/api/health", healthRouter);
app.use("/api/v1/auth", authRouter);
app.use("/api/v1/portal", portalRouter);
app.use("/api/v1/certificates", verificationRouter);
app.use("/api/register", registerRouter);
app.use("/chat", chatRouter);

app.use((error, _req, res, _next) => {
  console.error("Unhandled API error", { code: error?.code || "UNKNOWN" });
  return res.status(500).json({
    success: false,
    error: { code: "INTERNAL_ERROR", message: "An unexpected server error occurred." },
  });
});

export default app;
