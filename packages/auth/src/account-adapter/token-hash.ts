import { createHash } from "node:crypto";

/**
 * Hashes a session token with SHA-256 hex (SES-2).
 * @param token The raw session token.
 * @returns The 64-character hex digest stored in `token_hash`.
 */
export function sha256Hex(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}
