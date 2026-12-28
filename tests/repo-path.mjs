import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

export function repoPath(rel) {
  const normalized = String(rel || "").replace(/^\.\//, "");
  if (!normalized.startsWith("public/")) {
    const published = path.join(REPO_ROOT, "public", normalized);
    if (existsSync(published)) return published;
  }
  return path.join(REPO_ROOT, normalized);
}

export function readRepo(rel) {
  return readFileSync(repoPath(rel), "utf8");
}
