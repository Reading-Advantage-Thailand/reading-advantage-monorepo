import type { TransformContext } from "./context.js";
import { LegacyTransformError } from "./errors.js";

/** Username pair for the target `users` row. */
export interface DerivedUsername {
  username: string;
  displayUsername: string;
}

/**
 * Derives the target username: the email local part when the email exists and no earlier legacy
 * user took it, else `user-<first 12 id chars>`. A fallback that is already in use grows a numeric
 * suffix (`-2`, `-3`, ...). The display name mirrors the username. The order of calls decides who
 * keeps a shared name, so the runner reads users in id order. A local part that already exists on
 * the target (`registerUsername`) fails closed. The result for one user id stays the same on a
 * second call.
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
  let username: string;
  if (local.length > 0 && !ctx.usedUsernames.has(local)) {
    if (ctx.takenUsernames.has(local)) throw new LegacyTransformError("username collision with an existing target user");
    username = local;
  } else {
    const fallback = `user-${legacyUser.id.slice(0, 12)}`.toLowerCase();
    username = fallback;
    for (let n = 2; ctx.usedUsernames.has(username) || ctx.takenUsernames.has(username); n += 1) {
      username = `${fallback}-${n}`;
    }
  }
  ctx.usedUsernames.add(username);
  ctx.derivedUsernames.set(legacyUser.id, username);
  return { username, displayUsername: username };
}
