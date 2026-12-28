import { sendJson } from "../lib/memories.js";
import { getPool } from "./_db.js";

export default async function handler(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    sendJson(res, 405, { error: "Method not allowed" });
    return;
  }

  try {
    await getPool().query("SELECT 1");
    sendJson(res, 200, { ok: true });
  } catch (err) {
    console.error("Health check error:", err);
    sendJson(res, 500, { error: "Database connection failed." });
  }
}
