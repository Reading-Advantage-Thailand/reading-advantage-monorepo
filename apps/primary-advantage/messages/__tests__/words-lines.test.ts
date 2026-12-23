import { createTranslator } from "next-intl";
import { describe, expect, it } from "vitest";

import cn from "../cn.json";
import en from "../en.json";
import th from "../th.json";
import tw from "../tw.json";
import vi from "../vi.json";

type Lang = "en" | "cn" | "tw" | "vi" | "th";
type Messages = Record<string, unknown>;

const MESSAGES: Record<Lang, Messages> = { en, cn, tw, vi, th } as unknown as Record<Lang, Messages>;

/** The string at a dotted key path, or undefined when the path is not a string. */
function valueOf(lang: Lang, key: string): string | undefined {
  let current: unknown = MESSAGES[lang];
  for (const part of key.split(".")) {
    if (typeof current !== "object" || current === null) return undefined;
    current = (current as Record<string, unknown>)[part];
  }
  return typeof current === "string" ? current : undefined;
}

/** Every leaf key path of a nested message object, sorted. */
function keyPaths(value: unknown, prefix = ""): string[] {
  if (typeof value === "object" && value !== null) {
    return Object.entries(value)
      .flatMap(([key, child]) => keyPaths(child, prefix ? `${prefix}.${key}` : key))
      .sort();
  }
  return [prefix];
}

/** The ICU argument names of a message, sorted and without duplicates. */
function argumentsOf(message: string): string[] {
  const names = new Set<string>();
  for (const match of message.matchAll(/\{\s*([A-Za-z_][A-Za-z0-9_]*)\s*[,}]/g)) names.add(match[1]);
  return [...names].sort();
}

/** The English line of each key after the change. */
const ENGLISH_LINES = [
  { key: "Flashcards.vocabularySubtitle", next: "Practice words from your stories." },
  {
    key: "Flashcards.vocabularyEmptyHint",
    next: "Finish a lesson, or answer all the questions of a story or a chapter. New words show here for practice.",
  },
  { key: "StudentGames.storyLinkDescription", next: "Play 3D games with words from your reading." },
  {
    key: "StoryGames.description",
    next: "Play 3D games with words and sentences from your reading. Older phones play the 2D version.",
  },
  { key: "StoryGames.needWords", next: "{count, plural, one {# more word to play.} other {# more words to play.}}" },
  { key: "StoryGames.readMore", next: "Read more stories" },
  { key: "VocabularyPage.description", next: "Review vocabulary words and expand your language skills" },
] as const;

/** The present line of each key, per language. */
const OLD_LINES: Record<"en" | "cn" | "tw" | "vi", Record<string, string>> = {
  en: {
    "Flashcards.vocabularySubtitle": "Practice the words you saved from stories.",
    "Flashcards.vocabularyEmptyHint": "Read a story and save new words. They show here for practice.",
    "StudentGames.storyLinkDescription": "Play 3D games with the words you saved from your reading.",
    "StoryGames.description":
      "Play 3D games with the words and sentences you saved from your reading. Older phones play the 2D version.",
    "StoryGames.needWords":
      "{count, plural, one {Save # more word to play.} other {Save # more words to play.}}",
    "StoryGames.readMore": "Read and save more words",
    "VocabularyPage.description": "Review vocabulary words and expand your language skills with spaced repetition",
  },
  cn: {
    "Flashcards.vocabularySubtitle": "练习你从故事中保存的单词。",
    "Flashcards.vocabularyEmptyHint": "读一个故事并保存新单词。它们会显示在这里供你练习。",
    "StudentGames.storyLinkDescription": "用你在阅读中保存的单词玩 3D 游戏。",
    "StoryGames.description": "用你在阅读中保存的单词和句子玩 3D 游戏。旧手机会玩 2D 版本。",
    "StoryGames.needWords": "{count, plural, other {再保存 # 个单词就能玩。}}",
    "StoryGames.readMore": "阅读并保存更多单词",
    "VocabularyPage.description": "使用间隔重复法复习词汇并扩展语言技能",
  },
  tw: {
    "Flashcards.vocabularySubtitle": "練習你從故事中收藏的單字。",
    "Flashcards.vocabularyEmptyHint": "讀一則故事並收藏新單字。它們會顯示在這裡供你練習。",
    "StudentGames.storyLinkDescription": "用你從閱讀中收藏的單字玩 3D 遊戲。",
    "StoryGames.description": "用你從閱讀中收藏的單字和句子玩 3D 遊戲。較舊的手機會玩 2D 版本。",
    "StoryGames.needWords": "{count, plural, other {再收藏 # 個單字才能玩。}}",
    "StoryGames.readMore": "閱讀並收藏更多單字",
    "VocabularyPage.description": "使用間隔重複法複習詞彙並擴展語言技能",
  },
  vi: {
    "Flashcards.vocabularySubtitle": "Luyện tập các từ bạn đã lưu từ truyện.",
    "Flashcards.vocabularyEmptyHint": "Hãy đọc một truyện và lưu từ mới. Các từ sẽ hiện ở đây để luyện tập.",
    "StudentGames.storyLinkDescription": "Chơi trò chơi 3D với các từ bạn đã lưu khi đọc.",
    "StoryGames.description":
      "Chơi trò chơi 3D với các từ và câu bạn đã lưu khi đọc. Điện thoại cũ sẽ chơi bản 2D.",
    "StoryGames.needWords": "{count, plural, other {Hãy lưu thêm # từ để chơi.}}",
    "StoryGames.readMore": "Đọc và lưu thêm từ",
    "VocabularyPage.description": "Ôn tập từ vựng và mở rộng kỹ năng ngôn ngữ với phương pháp lặp lại ngắt quãng",
  },
};

/** The old VocabularyPage.description line without its last clause. */
const VOCABULARY_DESCRIPTION_WITHOUT_CLAUSE: Record<"cn" | "tw" | "vi", string> = {
  cn: "复习词汇并扩展语言技能",
  tw: "複習詞彙並擴展語言技能",
  vi: "Ôn tập từ vựng và mở rộng kỹ năng ngôn ngữ",
};

/**
 * The keys whose lines say "saved words" in a form with a person who saves.
 * cn and vi StoryGames.saved already read as the English line ("from your reading"),
 * so they have no row.
 */
const SAVED_WORD_ROWS: Array<{ lang: "cn" | "tw" | "vi"; key: string; old: string }> = [
  { lang: "cn", key: "StoryGames.loading", old: "正在加载你保存的单词…" },
  { lang: "cn", key: "StoryGames.loadError", old: "无法加载你保存的单词。请稍后再试。" },
  { lang: "cn", key: "LessonGames.pitch.typing-duel", old: "逐个字母输入你收藏的单词，击倒林间小路上的敌人。" },
  { lang: "tw", key: "StoryGames.loading", old: "正在載入你收藏的單字…" },
  { lang: "tw", key: "StoryGames.loadError", old: "無法載入你收藏的單字。請稍後再試。" },
  {
    lang: "tw",
    key: "StoryGames.saved",
    old: "這個練習組有你從閱讀中收藏的 {words, plural, other {# 個單字}}和 {sentences, plural, other {# 個句子}}。",
  },
  { lang: "tw", key: "LessonGames.pitch.typing-duel", old: "逐個字母輸入你收藏的單字，擊倒林間小路上的敵人。" },
  { lang: "vi", key: "StoryGames.loading", old: "Đang tải các từ bạn đã lưu…" },
  { lang: "vi", key: "StoryGames.loadError", old: "Không tải được các từ bạn đã lưu. Hãy thử lại sau." },
  {
    lang: "vi",
    key: "LessonGames.pitch.typing-duel",
    old: "Gõ từng chữ cái của từ bạn đã lưu để đánh bại kẻ địch trên con đường rừng.",
  },
];

/** Thai lines with no approval yet: the two keys keep their present text. */
const THAI_KEPT_LINES: Array<{ key: string; text: string }> = [
  { key: "Flashcards.vocabularySubtitle", text: "ฝึกคำศัพท์ที่เก็บไว้จากเรื่องที่อ่าน" },
  { key: "VocabularyPage.description", text: "ฝึกฝนคำศัพท์และขยายความสามารถภาษาของคุณด้วยการเรียนรู้สะสม" },
];

/** The Thai lines approved by the owner on 2026-12-23, copied from the check page by script. */
const THAI_APPROVED_LINES: Array<{ key: string; text: string }> = [
  { key: "SentencesPage.sentencesCard.mastered", text: "{count} การ์ดยังไม่ถึงวันทบทวน" },
  { key: "SentencesPage.sentencesCard.learningProgress", text: "ความคืบหน้าการทบทวน" },
  { key: "SentencesPage.sentencesCard.complete", text: "ยังไม่ต้องทบทวน" },
  { key: "SentencesPage.sentencesCard.allCaughtUp", text: "ทบทวนครบแล้ว!" },
  { key: "SentencesPage.sentencesCard.allCardsUpToDate", text: "ตอนนี้ยังไม่มีการ์ดที่ต้องทบทวน กลับมาภายหลังเพื่อทบทวนอีกครั้งนะ" },
  { key: "Flashcards.vocabularyEmptyHint", text: "เรียนให้จบบทเรียน หรือตอบคำถามของหนึ่งเรื่องหรือหนึ่งบทให้ครบทุกข้อ คำศัพท์จะแสดงที่นี่ให้ฝึก" },
  { key: "SentencesPage.sentencesCard.studySessionComplete", text: "ฝึกเสร็จแล้ว!" },
  { key: "SentencesPage.sentencesCard.greatWork", text: "ดีมาก! คุณฝึกจบรอบนี้แล้ว ระบบบันทึกความคืบหน้าให้เรียบร้อย" },
  { key: "SentencesPage.sentencesCard.failedToLoadCards", text: "โหลดการ์ดไม่สำเร็จ" },
  { key: "StoryGames.needWords", text: "อีก {count} คำเพื่อเล่นเกมนี้" },
  { key: "StoryGames.readMore", text: "อ่านเรื่องเพิ่ม" },
  { key: "StudentGames.storyLinkDescription", text: "เล่นเกม 3 มิติด้วยคำจากการอ่าน" },
  { key: "StoryGames.description", text: "เล่นเกม 3 มิติด้วยคำศัพท์และประโยคจากการอ่าน มือถือรุ่นเก่าจะเล่นเวอร์ชัน 2 มิติ" },
  { key: "StoryGames.loading", text: "กำลังโหลดคำที่บันทึกไว้…" },
  { key: "LessonGames.pitch.typing-duel", text: "พิมพ์คำที่บันทึกไว้ทีละตัวอักษร เพื่อโจมตีศัตรูบนทางเดินในป่า" },
];

/** The English lines of the sentences card that change, from the owner check page of 2026-12-23. */
const SENTENCES_CARD_ENGLISH_NEW: Array<{ key: string; text: string }> = [
  { key: "SentencesPage.sentencesCard.mastered", text: "{count} to review later" },
  { key: "SentencesPage.sentencesCard.learningProgress", text: "Review progress" },
  { key: "SentencesPage.sentencesCard.complete", text: "Up to date" },
];

/** The English lines of the sentences card that keep their text. */
const SENTENCES_CARD_ENGLISH_KEPT: Array<{ key: string; text: string }> = [
  { key: "SentencesPage.sentencesCard.allCaughtUp", text: "All caught up!" },
  {
    key: "SentencesPage.sentencesCard.allCardsUpToDate",
    text: "All cards are up to date. Come back later for more reviews.",
  },
  { key: "SentencesPage.sentencesCard.studySessionComplete", text: "Study Session Complete!" },
  {
    key: "SentencesPage.sentencesCard.greatWork",
    text: "Great work! You've successfully completed this study session. Your progress has been saved!",
  },
  { key: "SentencesPage.sentencesCard.failedToLoadCards", text: "Failed to load cards" },
];

/** Keys with the same words as a changed line: their text stays in en and th. */
const SENTENCES_CARD_KEPT_EN_TH: Array<{ key: string; en: string; th: string }> = [
  { key: "SentencesPage.sentencesCard.completed", en: "Completed", th: "เสร็จสิ้น" },
  { key: "SentencesPage.sentencesCard.studySessionProgress", en: "Study Session Progress", th: "ความก้าวหน้าการเรียนรู้" },
];

/** The present line of the sentences card keys in cn, tw and vi. */
const SENTENCES_CARD_CN_TW_VI: Record<"cn" | "tw" | "vi", Record<string, string>> = {
  cn: {
    "SentencesPage.sentencesCard.mastered": "{count} 已掌握",
    "SentencesPage.sentencesCard.learningProgress": "学习进度",
    "SentencesPage.sentencesCard.complete": "完成",
    "SentencesPage.sentencesCard.allCaughtUp": "全部完成！",
    "SentencesPage.sentencesCard.allCardsUpToDate": "所有卡片都是最新的。稍后再来查看更多复习内容。",
    "SentencesPage.sentencesCard.studySessionComplete": "学习会话完成！",
    "SentencesPage.sentencesCard.greatWork": "做得很好！你已经成功完成了这个学习会话。你的进度已经保存！",
    "SentencesPage.sentencesCard.failedToLoadCards": "无法加载卡片",
    "SentencesPage.sentencesCard.completed": "完成",
    "SentencesPage.sentencesCard.studySessionProgress": "学习会话进度",
  },
  tw: {
    "SentencesPage.sentencesCard.mastered": "{count} 已掌握",
    "SentencesPage.sentencesCard.learningProgress": "學習進度",
    "SentencesPage.sentencesCard.complete": "完成",
    "SentencesPage.sentencesCard.allCaughtUp": "全部完成！",
    "SentencesPage.sentencesCard.allCardsUpToDate": "所有卡片都是最新的。稍後再來查看更多複習內容。",
    "SentencesPage.sentencesCard.studySessionComplete": "学习会话完成！",
    "SentencesPage.sentencesCard.greatWork": "做得很好！你已经成功完成了这个学习会话。你的进度已经保存！",
    "SentencesPage.sentencesCard.failedToLoadCards": "無法載入卡片",
    "SentencesPage.sentencesCard.completed": "完成",
    "SentencesPage.sentencesCard.studySessionProgress": "学习会话进度",
  },
  vi: {
    "SentencesPage.sentencesCard.mastered": "{count} đã thành thạo",
    "SentencesPage.sentencesCard.learningProgress": "Tiến độ học tập",
    "SentencesPage.sentencesCard.complete": "Hoàn thành",
    "SentencesPage.sentencesCard.allCaughtUp": "Đã cập nhật tất cả!",
    "SentencesPage.sentencesCard.allCardsUpToDate": "Tất cả thẻ đã được cập nhật. Quay lại sau để xem thêm.",
    "SentencesPage.sentencesCard.studySessionComplete": "Học tập đã hoàn thành!",
    "SentencesPage.sentencesCard.greatWork": "Làm tốt! Bạn đã hoàn thành học tập này thành công. Tiến độ của bạn đã được lưu!",
    "SentencesPage.sentencesCard.failedToLoadCards": "Không thể tải thẻ",
    "SentencesPage.sentencesCard.completed": "Hoàn thành",
    "SentencesPage.sentencesCard.studySessionProgress": "Tiến độ học tập",
  },
};

describe("English word lines", () => {
  for (const { key, next } of ENGLISH_LINES) {
    it(`en ${key}`, () => {
      expect(valueOf("en", key)).toBe(next);
    });
  }
});

describe("Chinese and Vietnamese word lines", () => {
  for (const lang of ["cn", "tw", "vi"] as const) {
    for (const { key, next } of ENGLISH_LINES.filter((line) => line.key !== "VocabularyPage.description")) {
      it(`${lang} ${key} is a new line`, () => {
        const value = valueOf(lang, key);
        expect(value).not.toBe(OLD_LINES[lang][key]);
        expect(typeof value).toBe("string");
        expect((value ?? "").trim().length).toBeGreaterThan(0);
        expect(value).not.toBe(next);
        expect(argumentsOf(value ?? "")).toEqual(argumentsOf(next));
      });
    }
    it(`${lang} VocabularyPage.description is the old line without the clause`, () => {
      expect(valueOf(lang, "VocabularyPage.description")).toBe(VOCABULARY_DESCRIPTION_WITHOUT_CLAUSE[lang]);
    });
  }
});

describe("Saved-word lines", () => {
  for (const { lang, key, old } of SAVED_WORD_ROWS) {
    it(`${lang} ${key} is a new line`, () => {
      const value = valueOf(lang, key);
      const english = valueOf("en", key) ?? "";
      expect(value).not.toBe(old);
      expect((value ?? "").trim().length).toBeGreaterThan(0);
      expect(value).not.toBe(english);
      expect(argumentsOf(value ?? "")).toEqual(argumentsOf(english));
    });
  }
});

describe("StoryGames.needWords plural", () => {
  it("en formats for 1 and 5", () => {
    const needWords = valueOf("en", "StoryGames.needWords") ?? "";
    const t = createTranslator({ locale: "en", messages: { StoryGames: { needWords } } });
    expect(t("StoryGames.needWords", { count: 1 })).toBe("1 more word to play.");
    expect(t("StoryGames.needWords", { count: 5 })).toBe("5 more words to play.");
  });

  for (const lang of ["cn", "tw", "vi"] as const) {
    it(`${lang} formats for 1 and 5`, () => {
      const needWords = valueOf(lang, "StoryGames.needWords") ?? "";
      const t = createTranslator({ locale: lang, messages: { StoryGames: { needWords } } });
      expect(t("StoryGames.needWords", { count: 1 })).toContain("1");
      expect(t("StoryGames.needWords", { count: 5 })).toContain("5");
    });
  }
});

describe("Sentences card English lines", () => {
  for (const { key, text } of SENTENCES_CARD_ENGLISH_NEW) {
    it(`en ${key} is the new line`, () => {
      expect(valueOf("en", key)).toBe(text);
    });
  }

  for (const { key, text } of SENTENCES_CARD_ENGLISH_KEPT) {
    it(`en ${key} keeps its line`, () => {
      expect(valueOf("en", key)).toBe(text);
    });
  }

  for (const { key, en: enLine, th: thLine } of SENTENCES_CARD_KEPT_EN_TH) {
    it(`en ${key} keeps its line`, () => {
      expect(valueOf("en", key)).toBe(enLine);
    });

    it(`th ${key} keeps its line`, () => {
      expect(valueOf("th", key)).toBe(thLine);
    });
  }
});

describe("Sentences card lines in cn, tw and vi", () => {
  for (const lang of ["cn", "tw", "vi"] as const) {
    for (const [key, text] of Object.entries(SENTENCES_CARD_CN_TW_VI[lang])) {
      it(`${lang} ${key} keeps its line`, () => {
        expect(valueOf(lang, key)).toBe(text);
      });
    }
  }
});

describe("Key sets", () => {
  it("cn and tw have the keys of en", () => {
    expect(keyPaths(cn)).toEqual(keyPaths(en));
    expect(keyPaths(tw)).toEqual(keyPaths(en));
  });

  it("vi has no key that en does not have", () => {
    const enKeys = new Set(keyPaths(en));
    expect(keyPaths(vi).filter((key) => !enKeys.has(key))).toEqual([]);
  });

  it("th has the keys of en", () => {
    expect(keyPaths(th)).toEqual(keyPaths(en));
  });
});

describe("Thai lines", () => {
  for (const { key, text } of THAI_APPROVED_LINES) {
    it(`th ${key} is the approved line`, () => {
      expect(valueOf("th", key)).toBe(text);
    });
  }

  for (const { key, text } of THAI_KEPT_LINES) {
    it(`th ${key} keeps its present line`, () => {
      expect(valueOf("th", key)).toBe(text);
    });
  }

  for (const { key } of [...THAI_APPROVED_LINES, ...THAI_KEPT_LINES]) {
    it(`th ${key} has the argument names of en`, () => {
      expect(argumentsOf(valueOf("th", key) ?? "")).toEqual(argumentsOf(valueOf("en", key) ?? ""));
    });
  }
});
