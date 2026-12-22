// Fixed page text, supplied for the privacy page. Do not edit a word.
// A changed word needs a new text from PR and the owner's approval.

/** A locale that has privacy page text. */
export type PrivacyLocale = "en" | "th";

/** One block of the privacy page, in source order. */
export type PrivacyBlock =
  | { kind: "title"; text: string }
  | { kind: "heading"; text: string }
  | { kind: "paragraph"; text: string };

/** The privacy page text of one locale and the contact page line. */
export type PrivacyContent = {
  blocks: PrivacyBlock[];
  contactLine: string;
};

const en: PrivacyContent = {
  blocks: [
    { kind: "title", text: "Privacy" },
    { kind: "paragraph", text: "This page covers www.reading-advantage.com and the messages you send us." },
    { kind: "heading", text: "Who we are" },
    { kind: "paragraph", text: "Reading Advantage (Thailand) Co., Ltd." },
    { kind: "paragraph", text: "322/132 Moo 20, Banped, Muang Khon Kaen, Khon Kaen 40000, Thailand" },
    { kind: "paragraph", text: "Email: support@reading-advantage.com" },
    { kind: "paragraph", text: "Phone: 099-005-8038" },
    { kind: "heading", text: "What you send us, and why we use it" },
    { kind: "paragraph", text: "When you email us, call us, or write to us on LINE, we receive your name, your email address, phone number or LINE name, and your message. You choose what you tell us. We need one way to reach you, or we cannot answer. We use your details to answer you and to follow up on your question. We do this because you contacted us, and we have a legitimate interest in answering you." },
    { kind: "paragraph", text: "Our team in Khon Kaen reads your message. We keep your details in our email, our LINE account and our contact list. Only our team can open the contact list. Google stores our email and our contact list for us, and LINE carries LINE messages. Their servers can be outside Thailand." },
    { kind: "paragraph", text: "We keep your details in our contact list for 24 months after our last contact with you. Then we delete them from the list. We keep emails and LINE messages to answer you and to have a record of what we agreed. If you ask us to delete them, we do it within 30 days, unless the law makes us keep them." },
    { kind: "heading", text: "When you visit the website" },
    { kind: "paragraph", text: "The website sets one cookie, NEXT_LOCALE. It remembers the language you read in." },
    { kind: "paragraph", text: "Our server logs hold the IP address of each visit. Google Cloud keeps them for 30 days, only the administrators of our website account can open them, and the daily visit totals we make from them hold no IP address." },
    { kind: "paragraph", text: "Some pages show YouTube videos. YouTube receives your IP address when a video loads on the page." },
    { kind: "heading", text: "Your rights" },
    { kind: "paragraph", text: "You can ask us for a copy of your details. You can ask us to correct them, delete them, limit how we use them, or send them to another organisation. You can object to our use of them, and you can withdraw a consent you gave us." },
    { kind: "paragraph", text: "Write to support@reading-advantage.com. We answer within 30 days." },
    { kind: "paragraph", text: "You can also complain to the Personal Data Protection Committee of Thailand." },
  ],
  contactLine: "How we use your details: Privacy",
};

const th: PrivacyContent = {
  blocks: [
    { kind: "title", text: "ความเป็นส่วนตัว" },
    { kind: "paragraph", text: "หน้านี้ครอบคลุมเว็บไซต์ www.reading-advantage.com และข้อความที่คุณส่งถึงเรา" },
    { kind: "heading", text: "เราคือใคร" },
    { kind: "paragraph", text: "บริษัท รีดดิ้ง แอดแวนเทจ (ประเทศไทย) จำกัด" },
    { kind: "paragraph", text: "322/132 Moo 20, Banped, Muang Khon Kaen, Khon Kaen 40000, Thailand" },
    { kind: "paragraph", text: "อีเมล: support@reading-advantage.com" },
    { kind: "paragraph", text: "โทร: 099-005-8038" },
    { kind: "heading", text: "ข้อมูลที่คุณส่งให้เรา และเหตุผลที่เราใช้" },
    { kind: "paragraph", text: "เมื่อคุณอีเมล โทร หรือเขียนหาเราบน LINE เราจะได้รับชื่อ อีเมล หมายเลขโทรศัพท์ หรือชื่อ LINE ของคุณ พร้อมข้อความของคุณ คุณเป็นคนเลือกว่าจะบอกอะไรกับเรา เราต้องการช่องทางติดต่อคุณอย่างน้อยหนึ่งช่องทาง ไม่เช่นนั้นเราจะตอบคุณไม่ได้ เราใช้ข้อมูลของคุณเพื่อตอบคุณและติดตามเรื่องที่คุณถาม การตอบคุณเป็นประโยชน์โดยชอบด้วยกฎหมายของเรา เพราะคุณเป็นฝ่ายติดต่อเรามาก่อน" },
    { kind: "paragraph", text: "ทีมงานของเราที่ขอนแก่นเป็นผู้อ่านข้อความของคุณ เราเก็บข้อมูลของคุณไว้ในอีเมล บัญชี LINE และรายชื่อผู้ติดต่อของเรา รายชื่อผู้ติดต่อเปิดได้เฉพาะทีมงานของเราเท่านั้น Google เป็นผู้เก็บอีเมลและรายชื่อผู้ติดต่อให้เรา และ LINE เป็นผู้ส่งข้อความ LINE เซิร์ฟเวอร์ของผู้ให้บริการเหล่านี้อาจอยู่นอกประเทศไทย" },
    { kind: "paragraph", text: "เราเก็บข้อมูลของคุณไว้ในรายชื่อผู้ติดต่อ 24 เดือนนับจากการติดต่อครั้งสุดท้าย หลังจากนั้นเราจะลบข้อมูลนั้นออกจากรายชื่อผู้ติดต่อ อีเมลและข้อความ LINE เราเก็บไว้เพื่อตอบคุณและเพื่อมีบันทึกว่าเราตกลงอะไรกันไว้ ถ้าคุณขอให้เราลบ เราจะลบให้ภายใน 30 วัน เว้นแต่กฎหมายกำหนดให้เราเก็บไว้" },
    { kind: "heading", text: "เมื่อคุณเข้าชมเว็บไซต์" },
    { kind: "paragraph", text: "เว็บไซต์ใช้คุกกี้หนึ่งตัว ชื่อ NEXT_LOCALE คุกกี้ตัวนี้จดจำภาษาที่คุณใช้อ่าน" },
    { kind: "paragraph", text: "บันทึกของเซิร์ฟเวอร์เราเก็บที่อยู่ IP ของการเข้าชมแต่ละครั้ง Google Cloud เก็บบันทึกเหล่านี้ไว้ 30 วัน เฉพาะผู้ดูแลระบบบัญชีเว็บไซต์ของเราเท่านั้นที่เปิดดูได้ และยอดเข้าชมรายวันที่เราสรุปจากบันทึกเหล่านี้ไม่มีที่อยู่ IP" },
    { kind: "paragraph", text: "บางหน้าแสดงวิดีโอ YouTube เมื่อวิดีโอโหลดขึ้นหน้า YouTube จะได้รับที่อยู่ IP ของคุณ" },
    { kind: "heading", text: "สิทธิของคุณ" },
    { kind: "paragraph", text: "คุณขอสำเนาข้อมูลของคุณจากเราได้ คุณขอให้เราแก้ไข ลบ ระงับการใช้ หรือโอนข้อมูลของคุณไปยังองค์กรอื่นได้ คุณขอคัดค้านการใช้ข้อมูลของคุณได้ และถอนความยินยอมที่คุณเคยให้ไว้ได้" },
    { kind: "paragraph", text: "เขียนมาที่ support@reading-advantage.com เราจะตอบภายใน 30 วัน" },
    { kind: "paragraph", text: "คุณยังร้องเรียนต่อคณะกรรมการคุ้มครองข้อมูลส่วนบุคคลได้" },
  ],
  contactLine: "เราใช้ข้อมูลของคุณอย่างไร: ความเป็นส่วนตัว",
};

const content: Record<PrivacyLocale, PrivacyContent> = { en, th };

/** The locales that have privacy page text. */
export const privacyLocales = Object.keys(content) as readonly PrivacyLocale[];

/**
 * Reports whether a locale has privacy page text.
 * @param locale The route locale.
 * @returns True for English and Thai.
 */
export function isPrivacyLocale(locale: string): locale is PrivacyLocale {
  return (privacyLocales as readonly string[]).includes(locale);
}

/**
 * Returns the privacy page text of one locale.
 * @param locale The privacy locale.
 * @returns The fixed page text.
 */
export function getPrivacyContent(locale: PrivacyLocale): PrivacyContent {
  return content[locale];
}

/**
 * Returns the title of a page.
 * @param page The privacy page text.
 * @returns The title text, or an empty string.
 */
export function privacyTitle(page: PrivacyContent): string {
  return page.blocks.find((block) => block.kind === "title")?.text ?? "";
}

/**
 * Returns the first paragraph of a page: its description.
 * @param page The privacy page text.
 * @returns The first paragraph text, or an empty string.
 */
export function privacyDescription(page: PrivacyContent): string {
  return page.blocks.find((block) => block.kind === "paragraph")?.text ?? "";
}
