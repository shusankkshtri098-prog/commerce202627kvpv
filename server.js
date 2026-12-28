import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { config as loadEnv } from "dotenv";
import pg from "pg";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Load .env.local first, then .env (without overriding existing process.env vars)
loadEnv({ path: path.join(__dirname, ".env.local") });
loadEnv({ path: path.join(__dirname, ".env") });

const DATABASE_URL = process.env.DATABASE_URL;
if (!DATABASE_URL) {
  console.error("FATAL: DATABASE_URL is not set. Add it to .env.local or your environment.");
  process.exit(1);
}

const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || "0.0.0.0";
const MAX_BODY_BYTES = 4096;
const DEFAULT_LIMIT = 50;
const MAX_LIMIT = 100;

const pool = new pg.Pool({
  connectionString: DATABASE_URL,
  max: 5,
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 10_000,
});

pool.on("error", (err) => {
  console.error("Unexpected idle Postgres client error:", err.message);
});

const STATIC_ALLOWLIST = new Map([
  ["/", { file: "index.html", type: "text/html; charset=utf-8" }],
  ["/index.html", { file: "index.html", type: "text/html; charset=utf-8" }],
  ["/style.css", { file: "style.css", type: "text/css; charset=utf-8" }],
  ["/script.js", { file: "script.js", type: "text/javascript; charset=utf-8" }],
]);

const ASSET_MIME_TYPES = new Map([
  [".png", "image/png"],
  [".jpg", "image/jpeg"],
  [".jpeg", "image/jpeg"],
  [".webp", "image/webp"],
  [".gif", "image/gif"],
  [".svg", "image/svg+xml"],
  [".ico", "image/x-icon"],
  [".woff2", "font/woff2"],
]);

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
  });
  res.end(body);
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];

    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        req.destroy();
        const err = new Error("Payload too large");
        err.statusCode = 413;
        reject(err);
        return;
      }
      chunks.push(chunk);
    });

    req.on("end", () => {
      try {
        const text = Buffer.concat(chunks).toString("utf8");
        resolve(text ? JSON.parse(text) : {});
      } catch {
        const err = new Error("Invalid JSON body");
        err.statusCode = 400;
        reject(err);
      }
    });

    req.on("error", reject);
  });
}

function parseNonNegativeInt(raw, fallback) {
  if (raw === null) return fallback;
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed) || parsed < 0) return fallback;
  return parsed;
}

async function handleGetMemories(url, res) {
  const requestedLimit = parseNonNegativeInt(url.searchParams.get("limit"), DEFAULT_LIMIT);
  const limit = Math.min(Math.max(requestedLimit || DEFAULT_LIMIT, 1), MAX_LIMIT);
  const offset = parseNonNegativeInt(url.searchParams.get("offset"), 0);

  const { rows } = await pool.query(
    `SELECT id, name, message, created_at
     FROM memories
     ORDER BY created_at DESC, id DESC
     LIMIT $1 OFFSET $2`,
    [limit + 1, offset]
  );

  const hasMore = rows.length > limit;
  const notes = hasMore ? rows.slice(0, limit) : rows;
  sendJson(res, 200, { notes, hasMore, limit, offset });
}

async function handleCreateMemory(req, res) {
  const body = await readJsonBody(req);
  const name = typeof body?.name === "string" ? body.name.trim() : "";
  const message = typeof body?.message === "string" ? body.message.trim() : "";

  if (!name || name.length > 35) {
    sendJson(res, 400, { error: "Name must be between 1 and 35 characters." });
    return;
  }
  if (!message || message.length > 220) {
    sendJson(res, 400, { error: "Memory must be between 1 and 220 characters." });
    return;
  }

  const { rows } = await pool.query(
    `INSERT INTO memories (name, message)
     VALUES ($1, $2)
     RETURNING id, name, message, created_at`,
    [name, message]
  );

  sendJson(res, 201, { note: rows[0] });
}

function serveStaticFile(filePath, contentType, res) {
  fs.readFile(filePath, (err, content) => {
    if (err) {
      sendJson(res, err.code === "ENOENT" ? 404 : 500, {
        error: err.code === "ENOENT" ? "Not found" : "Failed to read file",
      });
      return;
    }
    res.writeHead(200, {
      "Content-Type": contentType,
      "X-Content-Type-Options": "nosniff",
    });
    res.end(content);
  });
}

function serveAsset(pathname, res) {
  const assetsDir = path.join(__dirname, "assets");
  let decoded;
  try {
    decoded = decodeURIComponent(pathname.slice("/assets/".length));
  } catch {
    sendJson(res, 400, { error: "Bad request" });
    return;
  }
  const resolved = path.resolve(assetsDir, decoded);
  if (!resolved.startsWith(assetsDir + path.sep)) {
    sendJson(res, 403, { error: "Forbidden" });
    return;
  }
  const ext = path.extname(resolved).toLowerCase();
  const mimeType = ASSET_MIME_TYPES.get(ext);
  if (!mimeType) {
    sendJson(res, 404, { error: "Not found" });
    return;
  }
  serveStaticFile(resolved, mimeType, res);
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
    const { pathname } = url;

    if (pathname === "/api/health" && req.method === "GET") {
      await pool.query("SELECT 1");
      sendJson(res, 200, { ok: true });
      return;
    }

    if (pathname === "/api/memories") {
      if (req.method === "GET") {
        await handleGetMemories(url, res);
        return;
      }
      if (req.method === "POST") {
        await handleCreateMemory(req, res);
        return;
      }
      res.writeHead(405, { Allow: "GET, POST", "Content-Type": "application/json; charset=utf-8" });
      res.end(JSON.stringify({ error: "Method not allowed" }));
      return;
    }

    if (pathname.startsWith("/api/")) {
      sendJson(res, 404, { error: "API route not found" });
      return;
    }

    if (req.method !== "GET" && req.method !== "HEAD") {
      res.writeHead(405, { Allow: "GET, HEAD" });
      res.end();
      return;
    }

    const staticEntry = STATIC_ALLOWLIST.get(pathname);
    if (staticEntry) {
      serveStaticFile(path.join(__dirname, staticEntry.file), staticEntry.type, res);
      return;
    }

    if (pathname.startsWith("/assets/")) {
      serveAsset(pathname, res);
      return;
    }

    sendJson(res, 404, { error: "Not found" });
  } catch (err) {
    const status = err?.statusCode || 500;
    if (status >= 500) {
      console.error("Server error:", err);
    }
    if (!res.headersSent) {
      sendJson(res, status, {
        error: status >= 500 ? "Internal server error. Please try again." : err.message,
      });
    }
  }
});

server.listen(PORT, HOST, () => {
  console.log(`SHUSANK server listening on http://localhost:${PORT}`);
});

async function shutdown(signal) {
  console.log(`\nReceived ${signal}, shutting down...`);
  server.close(async () => {
    await pool.end();
    process.exit(0);
  });
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
