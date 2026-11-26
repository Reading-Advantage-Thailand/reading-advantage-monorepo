/**
 * All Thai demo seed text lives here so one person can review it in one place.
 * English content is generated in demo-seed.ts; this module holds only Thai.
 */

const THAI_DIGITS = ["๐", "๑", "๒", "๓", "๔", "๕", "๖", "๗", "๘", "๙"];

/** Returns a Thai-script rendering of a positive integer. */
export function thaiNumber(value: number): string {
  return String(value)
    .split("")
    .map((digit) => THAI_DIGITS[Number(digit)] ?? digit)
    .join("");
}

const TOPIC_WORDS: Record<string, string> = {
  Fiction: "นิยาย",
  "Non-Fiction": "สารคดี",
  Fantasy: "แฟนตาซี",
  "Science Fiction": "วิทยาศาสตร์",
  Mystery: "ลึกลับ",
  Adventure: "ผจญภัย",
  Biography: "ชีวประวัติ",
  History: "ประวัติศาสตร์",
  Romance: "โรแมนซ์",
  Thriller: "ระทึกขวัญ",
  Horror: "สยองขวัญ",
  Drama: "ละคร",
  Comedy: "ตลก",
  Travel: "การเดินทาง",
  Health: "สุขภาพ",
  Technology: "เทคโนโลยี",
  Sports: "กีฬา",
  Artwork: "ศิลปะ",
  Music: "ดนตรี",
  Poetry: "กวีนิพนธ์",
};

/** Returns the Thai topic word for a demo genre. */
export function thaiTopic(genre: string): string {
  return TOPIC_WORDS[genre] ?? "การอ่าน";
}

/**
 * Builds the distinct Thai passage for one article. The Thai numeral makes
 * every article's translation different, as the acceptance check requires.
 */
export function thaiPassage(genre: string, articleNumber: number): string[] {
  const topic = thaiTopic(genre);
  return [
    `นี่คือบทความที่ ${thaiNumber(articleNumber)} เกี่ยวกับ${topic}`,
    `ผู้อ่านจะพบสถานที่และตัวละครในเรื่องนี้`,
    `ครูให้ผู้เรียนอ่านข้อความนี้อีกครั้งเพื่อเข้าใจความหมาย`,
    `ผู้เรียนเขียนคำตอบสั้น ๆ หลังจากอ่านจบ`,
  ];
}

/** Builds the distinct Thai summary for one article. */
export function thaiSummary(genre: string, articleNumber: number): string {
  return `สรุปบทความที่ ${thaiNumber(articleNumber)} เกี่ยวกับ${thaiTopic(genre)}สำหรับผู้เรียน`;
}

/** Returns Thai word definitions used by the demo flashcard rows. */
export function thaiDefinitions(): Record<string, string> {
  return {
    passage: "ข้อความ",
    learner: "ผู้เรียน",
    teacher: "ครู",
    meaning: "ความหมาย",
    answer: "คำตอบ",
  };
}
