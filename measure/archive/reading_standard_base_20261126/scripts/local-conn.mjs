// Night-cutover local Postgres connector
// (adapted from /home/daniebo/review-p48/p55/tools/local-conn.mjs).
// Deltas: the connection comes from PGHOST/PGPORT/PGUSER/PGPASSWORD
// environment variables (no password file); the repo root resolves relative
// to this file instead of an absolute worktree path.
import { createRequire } from "node:module";

const require = createRequire(
  new URL("../../../../packages/db/package.json", import.meta.url),
);
const postgres = require("postgres");

export function localUrl(db) {
  const host = process.env.PGHOST ?? "127.0.0.1";
  const port = process.env.PGPORT ?? "5432";
  const user = process.env.PGUSER ?? "postgres";
  const pass = process.env.PGPASSWORD ?? "";
  if (pass === "") {
    throw new Error("PGPASSWORD must be set (read with read -s, never stored)");
  }
  return `postgres://${user}:${encodeURIComponent(pass)}@${host}:${port}/${db}`;
}

export function openLocal(db, opts = {}) {
  return postgres(localUrl(db), { max: 1, onnotice: () => {}, ...opts });
}
