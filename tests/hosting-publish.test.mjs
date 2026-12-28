import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { REPO_ROOT } from "./repo-path.mjs";

const FORBIDDEN_NAMES = new Set([
  ".git",
  ".github",
  "ios",
  "infra",
  "tests",
  "scripts",
  "docs",
  "node_modules",
  "firestore.rules",
  "firestore.indexes.json",
  "package.json",
  "package-lock.json",
  "firebase.json",
  ".firebaserc"
]);

const REQUIRED_IGNORE = [
  ".git/**",
  "**/.git/**",
  ".github/**",
  "ios/**",
  "infra/**",
  "docs/**",
  "scripts/**",
  "tests/**",
  "**/node_modules/**",
  "firestore.rules",
  "firestore.indexes.json",
  "package.json",
  "package-lock.json"
];

function walk(dir, files = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    files.push(full);
    if (entry.isDirectory()) walk(full, files);
  }
  return files;
}

function globToRegExp(pattern) {
  const escaped = pattern
    .replace(/[.+^${}()|[\]\\]/g, "\\$&")
    .replace(/\*\*/g, "\u0000")
    .replace(/\*/g, "[^/]*")
    .replace(/\u0000/g, ".*");
  return new RegExp("^" + escaped + "$");
}

function isIgnored(relPath, ignore) {
  const normalized = relPath.replace(/\\/g, "/");
  return ignore.some((pattern) => {
    if (globToRegExp(pattern).test(normalized)) return true;
    if (pattern.endsWith("/**")) {
      const prefix = pattern.slice(0, -3);
      if (normalized === prefix || normalized.startsWith(prefix + "/")) return true;
    }
    return false;
  });
}

describe("Firebase Hosting publish surface", () => {
  const hosting = JSON.parse(readFileSync(path.join(REPO_ROOT, "firebase.json"), "utf8")).hosting;

  it("serves only the dedicated public folder", () => {
    assert.equal(hosting.public, "public");
    assert.equal(existsSync(path.join(REPO_ROOT, "public", "index.html")), true);
    assert.equal(existsSync(path.join(REPO_ROOT, "public", "privacy.html")), true);
    assert.equal(existsSync(path.join(REPO_ROOT, "public", "app.js")), true);
    assert.equal(existsSync(path.join(REPO_ROOT, "public", "config.json")), true);
    assert.equal(existsSync(path.join(REPO_ROOT, "index.html")), false);
    assert.equal(existsSync(path.join(REPO_ROOT, ".git")), true);
  });

  it("keeps repository internals out of the publish directory", () => {
    const publicRoot = path.join(REPO_ROOT, "public");
    const published = walk(publicRoot).map((full) => path.relative(publicRoot, full).replace(/\\/g, "/"));
    published.forEach((rel) => {
      const parts = rel.split("/");
      parts.forEach((part) => {
        assert.equal(FORBIDDEN_NAMES.has(part), false, rel);
      });
      assert.equal(rel.startsWith(".git"), false, rel);
      assert.doesNotMatch(rel, /(^|\/)\.git(\/|$)/);
    });
    FORBIDDEN_NAMES.forEach((name) => {
      assert.equal(existsSync(path.join(publicRoot, name)), false, name);
    });
  });

  it("fails if ignore rules would still allow git, CI, native, or package files", () => {
    const ignore = hosting.ignore || [];
    REQUIRED_IGNORE.forEach((pattern) => {
      assert.ok(ignore.includes(pattern), pattern);
    });

    const sensitive = [
      ".git/HEAD",
      ".git/config",
      ".git/index",
      ".git/logs/HEAD",
      ".git/objects/pack/pack-demo.pack",
      ".github/workflows/firebase-hosting-deploy.yml",
      "ios/README.md",
      "infra/template.yaml",
      "docs/data-map.md",
      "scripts/deploy.sh",
      "tests/frontend.test.mjs",
      "node_modules/firebase/package.json",
      "package.json",
      "package-lock.json",
      "firestore.rules",
      "firestore.indexes.json"
    ];

    sensitive.forEach((rel) => {
      const underPublic = hosting.public === "." ? rel : path.posix.join(hosting.public, rel);
      const publishedFromRoot = hosting.public === "." && !isIgnored(rel, ignore);
      const publishedFromPublic = hosting.public !== "." && existsSync(path.join(REPO_ROOT, underPublic));
      assert.equal(publishedFromRoot || publishedFromPublic, false, rel);
    });
  });

  it("does not keep a nested git checkout or rules file in public/", () => {
    const publicRoot = path.join(REPO_ROOT, "public");
    assert.equal(statSync(publicRoot).isDirectory(), true);
    assert.equal(existsSync(path.join(publicRoot, ".git", "HEAD")), false);
    assert.equal(existsSync(path.join(publicRoot, ".git", "config")), false);
  });
});
