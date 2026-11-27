import { db, and, asc, desc, eq } from "@reading-advantage/db";
import {
  gameRankings,
  users,
  userWordRecords,
} from "@reading-advantage/db/schema";
import type { ExtendedNextRequest } from "@/server/controllers/auth-controller";
import { completeLegacyGame } from "@/server/game-completion";
import { NextResponse } from "next/server";
import { battleHeroes } from "@/lib/games/rpgBattleSelection";

export class RpgBattleController {
  static async completeGame(req: ExtendedNextRequest) {
    return completeLegacyGame(req, "rpg-battle", "RPG_BATTLE");
  }

  static async getRanking(req: ExtendedNextRequest) {
    try {
      const userId = req.session?.user?.id;

      if (!userId) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }

      // 1. Get current user's license/school info
      const [currentUser] = await db
        .select({ licenseId: users.licenseId, schoolId: users.schoolId })
        .from(users)
        .where(eq(users.id, userId))
        .limit(1);

      if (!currentUser) {
        return NextResponse.json({ error: "User not found" }, { status: 404 });
      }

      // 3. Fetch rankings from GameRanking table, grouped by enemy (difficulty field)
      const rankingConditions = [eq(gameRankings.gameType, "RPG_BATTLE")];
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
        .orderBy(desc(gameRankings.totalXp));

      type RankingEntry = {
        userId: string;
        name: string;
        image: string | null;
        xp: number;
      };

      // Group rankings by enemy ID (stored in difficulty field)
      const sortedRankings: Record<string, RankingEntry[]> = Object.create(null);

      rankingRows.forEach((rank) => {
        const enemyId = rank.difficulty; // difficulty field stores enemyId

        if (!sortedRankings[enemyId]) {
          sortedRankings[enemyId] = [];
        }

        if (sortedRankings[enemyId].length < 10) {
          sortedRankings[enemyId].push({
            userId: rank.userId,
            name: rank.userName || "Unknown Hero",
            image: rank.userImage,
            xp: rank.totalXp,
          });
        }
      });

      return NextResponse.json({ rankings: sortedRankings });
    } catch (error) {
      console.error("Error fetching rpg battle rankings:", error);
      return NextResponse.json(
        {
          error: "Internal server error",
          message: error instanceof Error ? error.message : "Unknown error",
        },
        { status: 500 },
      );
    }
  }

  static async getVocabulary(req: ExtendedNextRequest) {
    try {
      const userId = req.session?.user?.id;

      if (!userId) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }

      // Fetch user's vocabulary words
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

          // In RPG battle, we select based on 'power' as well, but that's handled client-side
          // by random assignment if not present. The game store expects 'term' and 'translation'.
          return {
            term,
            translation,
          };
        })
        .filter((item) => item.term && item.translation);

      if (gameVocabulary.length < 5) {
        // Lower threshold than Dragon Flight maybe?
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
      console.error("Error fetching vocabulary for rpg battle:", error);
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
