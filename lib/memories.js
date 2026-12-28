const MAX_BODY_BYTES = 4096;
const DEFAULT_LIMIT = 50;
const MAX_LIMIT = 100;

export function sendJson(res, status, payload) {
  const body = JSON.stringify(payload);
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.end(body);
}

export function readJsonBody(req) {
  if (req.body !== undefined) {
    if (req.body === null) return Promise.resolve({});
    if (typeof req.body === "object" && !Buffer.isBuffer(req.body)) {
      return Promise.resolve(req.body);
    }
    const text = Buffer.isBuffer(req.body) ? req.body.toString("utf8") : String(req.body);
    if (Buffer.byteLength(text, "utf8") > MAX_BODY_BYTES) {
      const err = new Error("Payload too large");
      err.statusCode = 413;
      return Promise.reject(err);
    }
    try {
      return Promise.resolve(text ? JSON.parse(text) : {});
    } catch {
      const err = new Error("Invalid JSON body");
      err.statusCode = 400;
      return Promise.reject(err);
    }
  }

  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];

    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        req.destroy?.();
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

export async function listMemories(pool, url) {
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
  return { notes, hasMore, limit, offset };
}

export async function createMemory(pool, req) {
  const body = await readJsonBody(req);
  const name = typeof body?.name === "string" ? body.name.trim() : "";
  const message = typeof body?.message === "string" ? body.message.trim() : "";

  if (!name || name.length > 35) {
    return { status: 400, payload: { error: "Name must be between 1 and 35 characters." } };
  }
  if (!message || message.length > 220) {
    return { status: 400, payload: { error: "Memory must be between 1 and 220 characters." } };
  }

  const { rows } = await pool.query(
    `INSERT INTO memories (name, message)
     VALUES ($1, $2)
     RETURNING id, name, message, created_at`,
    [name, message]
  );

  return { status: 201, payload: { note: rows[0] } };
}
