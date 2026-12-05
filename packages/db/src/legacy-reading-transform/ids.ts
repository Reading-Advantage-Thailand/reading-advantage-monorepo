import { createHash } from "node:crypto";

/** UUIDv5 namespace recorded in `data-migration-map.md` for every legacy id map. */
export const LEGACY_ID_NAMESPACE = "7d44e1e0-8a5b-4a2e-9c3f-2b6d5a4e8f01";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Reports whether a value parses as a UUID.
 * @param value Candidate text.
 * @returns True when the text has the 8-4-4-4-12 hex shape.
 */
export function isUuid(value: string): boolean {
  return UUID_PATTERN.test(value);
}

/**
 * Builds a UUIDv5 (RFC 4122, SHA-1) for a name. The hash is functional here:
 * the map requires the same id on every rerun, so the transform stays idempotent.
 * @param name Text to derive the id from.
 * @param namespace Namespace UUID.
 * @returns The lowercase UUID string.
 */
export function uuidV5(name: string, namespace: string = LEGACY_ID_NAMESPACE): string {
  const digest = createHash("sha1")
    .update(Buffer.from(namespace.replace(/-/g, ""), "hex"))
    .update(name)
    .digest();
  digest[6] = ((digest[6] ?? 0) & 0x0f) | 0x50;
  digest[8] = ((digest[8] ?? 0) & 0x3f) | 0x80;
  const hex = digest.subarray(0, 16).toString("hex");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`;
}

/**
 * Maps a legacy text id to a target uuid: keep the value when it parses as a UUID,
 * else UUIDv5 over `table:legacyId`.
 * @param table Target table name.
 * @param legacyId Legacy id text.
 * @returns The uuid for the target column.
 */
export function mapIdValue(table: string, legacyId: string): string {
  return isUuid(legacyId) ? legacyId : uuidV5(`${table}:${legacyId}`);
}
