import { EXPECTED_DAMAGE_PER_STUDENT } from "./rules.js";
import type { QuestTemplate } from "./templates.js";

/**
 * The pack quest templates behind the preview flag (D-18). The Math list is empty. The
 * Zhongwen list holds the Ink Blot template. The shared QUEST_TEMPLATES list never holds
 * these templates.
 */
export const PACK_QUEST_TEMPLATES: Readonly<Record<'math' | 'zhongwen', readonly QuestTemplate[]>> = {
  math: [],
  zhongwen: [
    {
      id: "ink-blot-raid",
      title: { en: "The Ink Blot Raid", th: "[TH: the ink blot raid title]" },
      boss: {
        artKey: "ink-blot",
        name: { en: "The Ink Blot", th: "[TH: the ink blot boss name]" },
        hpPerStudent: EXPECTED_DAMAGE_PER_STUDENT,
      },
      gameId: "hero-vs-zombie",
      contentMode: "vocabulary",
      goals: [
        { key: "read-3-days", kind: "reading-days", days: 3, powerUp: "shield" },
        { key: "accuracy-80", kind: "accuracy", percent: 80, minQuestions: 20, powerUp: "sharp-blade" },
        { key: "streak-5", kind: "streak", days: 5, powerUp: "rally-horn" },
      ],
    },
  ],
};
