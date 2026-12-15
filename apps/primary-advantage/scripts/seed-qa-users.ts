/**
 * Seeds QA browser-test users for track qa_browser_sweep_20260915.
 * Creates two schools, a SYSTEM bootstrap actor, credential accounts per role,
 * one classroom per school, and classroom membership links.
 */
import { db } from "@reading-advantage/db";
import { client } from "@reading-advantage/db/client";
import { schools, users, classrooms, classroomStudents, classroomTeachers } from "@reading-advantage/db/schema";
import { createCredentialAccount } from "@reading-advantage/auth";

const PASSWORD = "QaTest!2026x";

async function main() {
  const [schoolA] = await db.insert(schools).values({ name: "QA School A" }).returning();
  const [schoolB] = await db.insert(schools).values({ name: "QA School B" }).returning();
  console.log("schools:", schoolA.id, schoolB.id);

  const systemId = crypto.randomUUID();
  await db.insert(users).values({
    id: systemId,
    username: "qa-system",
    displayUsername: "qa-system",
    name: "QA System",
    role: "SYSTEM",
    schoolId: schoolA.id,
    xp: 0,
    level: 1,
    cefrLevel: "A1-",
  });

  const mk = (username: string, role: "ADMIN" | "TEACHER" | "STUDENT", schoolId: string) =>
    createCredentialAccount(db, {
      username,
      displayUsername: username,
      name: username,
      password: PASSWORD,
      role,
      schoolId,
      actorUserId: systemId,
      actorRole: "SYSTEM",
    });

  const adminA = await mk("qa-admin-a", "ADMIN", schoolA.id);
  const teacherA = await mk("qa-teacher-a", "TEACHER", schoolA.id);
  const studentA1 = await mk("qa-student-a1", "STUDENT", schoolA.id);
  const studentA2 = await mk("qa-student-a2", "STUDENT", schoolA.id);
  const studentA3 = await mk("qa-student-a3", "STUDENT", schoolA.id);
  const adminB = await mk("qa-admin-b", "ADMIN", schoolB.id);
  const teacherB = await mk("qa-teacher-b", "TEACHER", schoolB.id);
  const studentB1 = await mk("qa-student-b1", "STUDENT", schoolB.id);

  const [classA] = await db.insert(classrooms).values({
    name: "QA Class A", schoolId: schoolA.id, teacherId: teacherA.id, grade: 4, classCode: "QACLASSA",
  }).returning();
  const [classB] = await db.insert(classrooms).values({
    name: "QA Class B", schoolId: schoolB.id, teacherId: teacherB.id, grade: 5, classCode: "QACLASSB",
  }).returning();

  for (const s of [studentA1, studentA2, studentA3]) {
    await db.insert(classroomStudents).values({ classroomId: classA.id, studentId: s.id });
  }
  await db.insert(classroomStudents).values({ classroomId: classB.id, studentId: studentB1.id });
  await db.insert(classroomTeachers).values({ classroomId: classA.id, teacherId: teacherA.id });
  await db.insert(classroomTeachers).values({ classroomId: classB.id, teacherId: teacherB.id });

  console.log(JSON.stringify({
    password: PASSWORD,
    schoolA: { id: schoolA.id, classCode: "QACLASSA", classId: classA.id },
    schoolB: { id: schoolB.id, classCode: "QACLASSB", classId: classB.id },
    users: { adminA: adminA.id, teacherA: teacherA.id, studentA1: studentA1.id, studentA2: studentA2.id, studentA3: studentA3.id, adminB: adminB.id, teacherB: teacherB.id, studentB1: studentB1.id },
  }, null, 2));
  await client.end();
}

main().catch((e) => { console.error(e); process.exit(1); });
