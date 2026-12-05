import { LegacyTransformError } from "./errors.js";

/** Hasher that returns an Argon2id hash string. The runner wires the real auth hasher. */
export type PasswordHasher = (plain: string) => Promise<string>;

/**
 * Converts a stored legacy password to the monorepo format.
 * Plain text becomes Argon2id. A bcrypt hash (`$2` prefix) and an Argon2id hash stay as they are.
 * Empty and missing values become null. No password value enters a message or a log line.
 * @param stored Stored legacy value.
 * @param hashPassword Hasher used for plain text.
 * @returns The value to store, or null when no password exists.
 * @throws LegacyTransformError when the hasher fails (the hasher message is not repeated).
 */
export async function transformPassword(
  stored: string | null | undefined,
  hashPassword: PasswordHasher,
): Promise<string | null> {
  if (stored === null || stored === undefined || stored === "") return null;
  if (stored.startsWith("$2") || stored.startsWith("$argon2id$")) return stored;
  try {
    return await hashPassword(stored);
  } catch {
    throw new LegacyTransformError("password hash failed");
  }
}
