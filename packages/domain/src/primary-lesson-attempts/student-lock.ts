import { eq } from "drizzle-orm";
import type { DB } from "@reading-advantage/db";
import { users } from "@reading-advantage/db/schema";
import { createTenantDB } from "../db-contract.js";

/**
 * Locks the student row until the transaction ends. A lesson close and a quiz XP award both take
 * this lock first, so they run one after the other. The caller authorizes the user.
 * @param tx The open transaction.
 * @param studentId The student whose lesson work changes.
 * @returns The student's school, or undefined when the user does not exist.
 */
export async function lockLessonStudent(tx: Pick<DB, "select">, studentId: string): Promise<{ schoolId: string | null } | undefined> {
  const raw = createTenantDB(tx as DB, { schoolId: null }).unscoped("the lock reads one student row by user id to learn the school");
  const [student] = await raw.select({ schoolId: users.schoolId }).from(users).where(eq(users.id, studentId)).limit(1).for("update");
  return student;
}
