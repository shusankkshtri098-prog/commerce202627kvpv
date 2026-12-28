import { createMemory, listMemories, sendJson } from "../lib/memories.js";
import { getPool } from "./_db.js";

export default async function handler(req, res) {
  try {
    const pool = getPool();
    const url = new URL(req.url || "/api/memories", `http://${req.headers.host || "localhost"}`);

    if (req.method === "GET") {
      const payload = await listMemories(pool, url);
      sendJson(res, 200, payload);
      return;
    }

    if (req.method === "POST") {
      const result = await createMemory(pool, req);
      sendJson(res, result.status, result.payload);
      return;
    }

    res.setHeader("Allow", "GET, POST");
    sendJson(res, 405, { error: "Method not allowed" });
  } catch (err) {
    const status = err?.statusCode || 500;
    if (status >= 500) {
      console.error("Memories API error:", err);
    }
    sendJson(res, status, {
      error: status >= 500 ? "Internal server error. Please try again." : err.message,
    });
  }
}
