import { db } from "@reading-advantage/db";
import type { UserContext } from "@reading-advantage/auth";
import {
  PACK_QUEST_TEMPLATES,
  QUEST_TEMPLATES,
  QuestError,
  assignClassQuest,
  awardPowerUps,
  cancelClassQuest,
  getBattleState,
  getQuestDashboard,
  getStudentQuestCard,
  getTeacherQuestCard,
  postHeartbeat,
  setQuestStatus,
  type AssignClassQuestInput,
  type QuestHeartbeatInput,
  type SetQuestStatusInput,
} from "@reading-advantage/domain/primary-quest";
import { apkChallengeDependencies } from "@/lib/apk/challenge-dependencies";
import { subjectSkinPackFromEnv } from "@/lib/rpg/subject-pack-flag";

/**
 * Assigns a quest template to a class for the week (FR-2). A pack template id is accepted only
 * when the preview flag names the pack of that template (D-18).
 * @param user The signed-in teacher.
 * @param input The quest input.
 * @returns The assignment result.
 * @throws {QuestError} TEMPLATE_NOT_FOUND when the flag does not name the pack of the template.
 */
export const assignQuest = async (user: UserContext, input: AssignClassQuestInput) => {
  const pack = subjectSkinPackFromEnv(process.env);
  const templateId = (input as { templateId?: unknown } | null | undefined)?.templateId;
  if (typeof templateId === "string") {
    for (const owner of ["math", "zhongwen"] as const) {
      if (PACK_QUEST_TEMPLATES[owner].some((template) => template.id === templateId) && pack !== owner) {
        throw new QuestError("TEMPLATE_NOT_FOUND", 404, `Unknown quest template: ${templateId}`);
      }
    }
  }
  return assignClassQuest({ db, user }, input, apkChallengeDependencies.resolveGameCapability);
};

/** Cancels an open quest before the battle (FR-2). */
export const cancelQuest = (user: UserContext, questId: string) => cancelClassQuest({ db, user }, questId);

/** The teacher's quest card of one class (FR-4). */
export const teacherQuestCard = (user: UserContext, classroomId: string) => getTeacherQuestCard({ db, user }, classroomId);

/** The student's quest card after the week's goals are evaluated (FR-4, FR-6). */
export async function studentQuestCard(user: UserContext) {
  await awardPowerUps({ db, user });
  return getStudentQuestCard({ db, user });
}

/** The fixed template list for the assign page (FR-1). */
export const questTemplates = () => QUEST_TEMPLATES;

/** The battle page state of the signed-in student (FR-9). */
export const battleState = (user: UserContext) => getBattleState({ db, user });

/** Stores a phone heartbeat (FR-8). */
export const postQuestHeartbeat = (user: UserContext, input: QuestHeartbeatInput) => postHeartbeat({ db, user }, input);

/** The projector dashboard state (FR-10). */
export const questDashboard = (user: UserContext, questId: string) => getQuestDashboard({ db, user }, questId);

/** Moves the battle on (FR-7). */
export const moveQuest = (user: UserContext, questId: string, input: SetQuestStatusInput) => setQuestStatus({ db, user }, questId, input);
