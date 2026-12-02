import type { TransformContext } from "./context.js";
import { LegacyTransformError } from "./errors.js";

/** Username pair for the target `users` row. */
export interface DerivedUsername {
  username: string;
  displayUsername: string;
}

/**
 * Derives the target username: the email local part when the email exists and no earlier
 * legacy user took it, else `user-<first 8 id chars>`. The display name mirrors the username.
 * A name that already exists on the target (`registerUsername`) fails closed.
 * The result for one user id stays the same on a second call.
 * @param legacyUser Legacy user id and email.
 * @param ctx Run context that holds the used and the existing names.
 * @returns The username and its mirror.
 * @throws LegacyTransformError on a collision with an existing target username.
 */
export function deriveUsername(
  legacyUser: { id: string; email?: string | null },
  ctx: TransformContext,
): DerivedUsername {
  const known = ctx.derivedUsernames.get(legacyUser.id);
  if (known !== undefined) return { username: known, displayUsername: known };

  const local = (legacyUser.email?.split("@")[0] ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9._-]/g, "");
  const fallback = `user-${legacyUser.id.slice(0, 8)}`.toLowerCase();
  let username = fallback;
  if (local.length > 0 && !ctx.usedUsernames.has(local)) username = local;

  if (ctx.takenUsernames.has(username) || ctx.usedUsernames.has(username)) {
    throw new LegacyTransformError(`username collision for user ${legacyUser.id}`);
  }
  ctx.usedUsernames.add(username);
  ctx.derivedUsernames.set(legacyUser.id, username);
  return { username, displayUsername: username };
}
