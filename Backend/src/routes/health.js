import { Router } from "express";
import { checkDatabaseConnection } from "../db/pool.js";

const router = Router();

router.get("/", async (_req, res) => {
  try {
    await checkDatabaseConnection();

    return res.status(200).json({
      success: true,
      status: "ok",
      service: "backend",
      dependencies: { database: "ok" },
      timestamp: new Date().toISOString(),
    });
  } catch {
    return res.status(503).json({
      success: false,
      status: "degraded",
      service: "backend",
      dependencies: { database: "unavailable" },
      timestamp: new Date().toISOString(),
    });
  }
});

export default router;
