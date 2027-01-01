import { isAdminOrSystem } from "@/lib/authorization";
import { canManageClassroom, type AssignmentCaller } from "@/server/utils/assignment-access";
import { callerEffectiveRank, validateUser } from "@/server/utils/auth";

/** Raises the session role to ADMIN or SYSTEM when the legacy role rows grant it. */
async function withAdminRank(caller: AssignmentCaller): Promise<AssignmentCaller> {
  if (isAdminOrSystem(caller)) return caller;
  const loaded = await validateUser(caller.id);
  const rank = loaded ? callerEffectiveRank(loaded) : "";
  return isAdminOrSystem({ role: rank }) ? { ...caller, role: rank } : caller;
}

/**
 * Tells whether an import may create teacher accounts: ADMIN rank or higher, as
 * `POST /api/teachers` requires.
 * @param caller The session user.
 * @returns True for an admin.
 */
export async function mayImportTeachers(caller: AssignmentCaller): Promise<boolean> {
  return isAdminOrSystem(await withAdminRank(caller));
}

/**
 * Lists the classes of an import that the caller does not manage.
 * @param caller The session user.
 * @param classes The existing classes that the imported rows join.
 * @returns The names of the classes to refuse; empty when the import may go on.
 */
export async function unmanagedClassNames(
  caller: AssignmentCaller,
  classes: ReadonlyArray<{ id: string; name: string }>,
): Promise<string[]> {
  const refused: Array<{ id: string; name: string }> = [];
  for (const classroom of classes) {
    if (!(await canManageClassroom(caller, classroom.id))) refused.push(classroom);
  }
  if (!refused.length) return [];
  const ranked = await withAdminRank(caller);
  if (ranked === caller) return refused.map((classroom) => classroom.name);
  const names: string[] = [];
  for (const classroom of refused) {
    if (!(await canManageClassroom(ranked, classroom.id))) names.push(classroom.name);
  }
  return names;
}
