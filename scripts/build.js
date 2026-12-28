import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const outDir = path.join(rootDir, "public");

const filesToCheck = [
  "server.js",
  "script.js",
  "db/migrate.js",
  "lib/memories.js",
  "api/_db.js",
  "api/health.js",
  "api/memories.js",
];

for (const file of filesToCheck) {
  execFileSync(process.execPath, ["--check", path.join(rootDir, file)], { stdio: "inherit" });
}

fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });

for (const asset of ["index.html", "style.css", "script.js"]) {
  fs.copyFileSync(path.join(rootDir, asset), path.join(outDir, asset));
}

const assetsDir = path.join(rootDir, "assets");
if (fs.existsSync(assetsDir) && fs.statSync(assetsDir).isDirectory()) {
  fs.cpSync(assetsDir, path.join(outDir, "assets"), { recursive: true });
}

console.log("Build complete: syntax verified and static files copied to public/");
