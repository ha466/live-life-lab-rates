import { cpSync, existsSync, mkdirSync, rmSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const outDir = path.join(root, "www");

const entries = [
  "index.html",
  "styles.css",
  "app.js",
  "data.js",
  "outsource.js",
  "share-card.js",
  "manifest.webmanifest",
  "sw.js",
  "assets",
  "icons",
];

rmSync(outDir, { recursive: true, force: true });
mkdirSync(outDir, { recursive: true });

for (const entry of entries) {
  const src = path.join(root, entry);
  if (!existsSync(src)) continue;
  cpSync(src, path.join(outDir, entry), { recursive: true });
}

console.log("Prepared web bundle in www/");
