/**
 * All Thai demo seed text lives here so one person can review it in one place.
 * The passage translations align sentence by sentence with the English text
 * generated in demo-seed.ts.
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
  Art: "ศิลปะ",
  Artwork: "ศิลปะ",
  Music: "ดนตรี",
  Poetry: "กวีนิพนธ์",
};

/** Returns the Thai topic word for a demo genre. */
export function thaiTopic(genre: string): string {
  return TOPIC_WORDS[genre] ?? TOPIC_WORDS[genre.toLowerCase()] ?? "เรื่องราว";
}

/**
 * Returns one Thai sentence for each of the fourteen English passage sentences.
 * The topic word and article number make the translation article-specific.
 */
export function thaiPassage(genre: string, articleNumber: number): string[] {
  const topic = thaiTopic(genre);
  const n = thaiNumber(articleNumber);
  return [
    `เรื่อง${topic}ช่วยให้ผู้อ่านรุ่นใหม่ได้พบกับความคิดใหม่ ๆ`,
    `ข้อความเกี่ยวกับ${topic}เริ่มต้นด้วยสถานที่ที่ชัดเจนและบรรยากาศที่สงบ`,
    `ผู้เขียนบรรยายเหตุการณ์เล็ก ๆ และให้ผู้อ่านจินตนาการส่วนที่เหลือ`,
    `ในย่อหน้าแรก นักเดินทางเดินไปตามถนนที่เงียบสงบตอนพระอาทิตย์ขึ้น`,
    `อากาศเย็นสบายและแสงเปลี่ยนสีเหนือเนิ่นเขาที่อยู่ไกลออกไป`,
    `ย่อหน้าที่สองแนะนำบุคคลที่ถามคำถามอย่างรอบคอบ`,
    `คำถามนั้นช่วยให้ชั้นเรียนคิดเกี่ยวกับความหมายของเรื่อง`,
    `ระหว่างบทเรียน ครูอ่านข้อความดังอีกครั้งหนึ่ง`,
    `ผู้เรียนทุกคนขีดเส้นใต้ประโยคที่อธิบายใจความหลักได้ชัดเจน`,
    `งานเขียนเกี่ยวกับ${topic}มักแสดงให้เห็นว่าปัญหาประจำวันมีคำตอบง่าย ๆ`,
    `กลุ่มอภิปรายคำตอบและเปรียบเทียบกับความคิดของตนเอง`,
    `หลังการอภิปราย นักเรียนแต่ละคนเขียนคำตอบสั้น ๆ ของตนเอง`,
    `ขั้นตอนการอ่านเหล่านี้เปลี่ยนข้อความสั้น ๆ ให้เป็นบทเรียนที่จำได้ง่าย`,
    `ข้อความจบด้วยคำเชิญให้อ่านเรื่องอีกครั้งอย่างอ่อนโยน`,
  ];
}

/** Builds a distinct, topic-specific Thai summary for one article. */
export function thaiSummary(genre: string, articleNumber: number): string {
  return `บทความที่ ${thaiNumber(articleNumber)} เรื่อง${thaiTopic(genre)}สรุปขั้นตอนการอ่านอย่างตั้งใจและการตอบคำถามด้วยความเข้าใจ`;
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
