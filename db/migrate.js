import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { config as loadEnv } from "dotenv";
import pg from "pg";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");

// Load .env.local first, then .env (without overriding existing process.env vars)
loadEnv({ path: path.join(rootDir, ".env.local") });
loadEnv({ path: path.join(rootDir, ".env") });

// Prefer a direct (non-pooled) connection string for migrations when available
const connectionString = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
if (!connectionString) {
  console.error("Missing DATABASE_URL (or DATABASE_URL_UNPOOLED) in environment.");
  process.exit(1);
}

const schemaPath = path.join(__dirname, "schema.sql");
const sql = fs.readFileSync(schemaPath, "utf8");

const client = new pg.Client({ connectionString });
try {
  await client.connect();
  await client.query(sql);
  console.log("Migration applied successfully: db/schema.sql");
} finally {
  await client.end();
}
