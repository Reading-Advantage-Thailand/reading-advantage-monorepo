// Fixture: good seed stub for seed-acceptance.sh --self-test.
//
// It mirrors the content step plan P2.8 requires in demo-seed.ts:
// article writes, 150 to 300 word passages, summaries, image descriptions,
// Thai translations, MCQ/SA/LAQ writes, and the canonical word shape.
// The check reads these tokens with grep; every count is a real observation.
export async function seedDemoArticles() {
  const passage = buildPassage(150, 300);
  await db.insert(articles).values({
    passage,
    summary: "A readable summary.",
    imageDescription: "A cover description.",
    translatedPassage: { th: ["ประโยคหนึ่ง"], en: ["Sentence one."] },
    translatedSummary: { th: "สรุป", en: "Summary." },
  });
  await db.update(articles).set({ passage }).where(eq(articles.id, "demo-1"));
  await db.insert(multipleChoiceQuestions).values({ articleId: "demo-1", question: "Q?" });
  await db.insert(shortAnswerQuestions).values({ articleId: "demo-1", question: "Q?" });
  await db.insert(longAnswerQuestions).values({ articleId: "demo-1", question: "Q?" });
  const word = { vocabulary: "river", definition: { en: "a stream", th: "แม่น้ำ" } };
  void word;
}
