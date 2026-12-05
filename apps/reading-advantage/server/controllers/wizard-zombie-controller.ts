import { db, and, asc, desc, eq } from "@reading-advantage/db";
import {
  gameRankings,
  users,
  userWordRecords,
} from "@reading-advantage/db/schema";
import type { ExtendedNextRequest } from "@/server/controllers/auth-controller";
import { completeLegacyGame } from "@/server/game-completion";
import { NextResponse } from "next/server";

export class WizardZombieController {
  static async completeGame(req: ExtendedNextRequest) {
    return completeLegacyGame(req, "wizard-vs-zombie", "WIZARD_VS_ZOMBIE");
  }

  static async getVocabulary(req: ExtendedNextRequest) {
    try {
      const userId = req.session?.user?.id;

      if (!userId) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }

      const vocabularies = await db
        .select()
        .from(userWordRecords)
        .where(
          and(
            eq(userWordRecords.userId, userId),
            eq(userWordRecords.saveToFlashcard, true),
          ),
        )
        .orderBy(asc(userWordRecords.due), desc(userWordRecords.createdAt))
        .limit(50);

      if (vocabularies.length === 0) {
        return NextResponse.json({
          message:
            "No vocabulary found. Please save some vocabulary words first.",
          vocabulary: [],
          status: 200,
        });
      }

      const gameVocabulary = vocabularies
        .map((vocab) => {
          const wordData = vocab.word as any;
          const term = wordData.vocabulary || "";
          let translation = "";
          if (wordData.definition) {
            translation =
              wordData.definition.th ||
              wordData.definition.en ||
              wordData.definition.cn ||
              wordData.definition.tw ||
              wordData.definition.vi ||
              "";
          }
          return {
            term,
            translation,
          };
        })
        .filter((item) => item.term && item.translation);

      // Wizard Zombie needs a decent amount of words to be fun, but we can support fewer
      if (gameVocabulary.length < 5) {
        return NextResponse.json({
          message: `You need at least 5 vocabulary words to play. You currently have ${gameVocabulary.length}.`,
          vocabulary: gameVocabulary,
          status: 200,
        });
      }

      return NextResponse.json({
        message: "Vocabulary retrieved successfully",
        vocabulary: gameVocabulary,
        status: 200,
      });
    } catch (error) {
      console.error("Error fetching vocabulary for wizard zombie:", error);
      return NextResponse.json(
        {
          error: "Internal server error",
          message: error instanceof Error ? error.message : "Unknown error",
        },
        { status: 500 },
      );
    }
  }

  static async getRanking(req: ExtendedNextRequest) {
    try {
      const userId = req.session?.user?.id;

      if (!userId) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }

      const [currentUser] = await db
        .select({ licenseId: users.licenseId, schoolId: users.schoolId })
        .from(users)
        .where(eq(users.id, userId))
        .limit(1);

      if (!currentUser) {
        return NextResponse.json({ error: "User not found" }, { status: 404 });
      }

      const { searchParams } = new URL(req.url);
      const difficulty = searchParams.get("difficulty");

      const rankingConditions = [eq(gameRankings.gameType, "WIZARD_VS_ZOMBIE")];
      if (difficulty) {
        rankingConditions.push(eq(gameRankings.difficulty, difficulty));
      }
      if (currentUser.licenseId) {
        rankingConditions.push(eq(users.licenseId, currentUser.licenseId));
      } else if (currentUser.schoolId) {
        rankingConditions.push(eq(users.schoolId, currentUser.schoolId));
      }

      const rankingRows = await db
        .select({
          userId: gameRankings.userId,
          totalXp: gameRankings.totalXp,
          difficulty: gameRankings.difficulty,
          userName: users.name,
          userImage: users.image,
        })
        .from(gameRankings)
        .innerJoin(users, eq(gameRankings.userId, users.id))
        .where(and(...rankingConditions))
        .orderBy(desc(gameRankings.totalXp))
        .limit(50);

      const rankings = rankingRows.map((rank) => ({
        userId: rank.userId,
        name: rank.userName || "Unknown Survivor",
        image: rank.userImage,
        xp: rank.totalXp,
        difficulty: rank.difficulty,
      }));

      return NextResponse.json({ rankings });
    } catch (error) {
      console.error("Error fetching wizard zombie rankings:", error);
      return NextResponse.json(
        {
          error: "Internal server error",
          message: error instanceof Error ? error.message : "Unknown error",
        },
        { status: 500 },
      );
    }
  }
}
