import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

/**
 * The student username rule of USR-3, read from its source.
 *
 * The rule lives in `packages/db/src/student-usernames.ts`. The validator
 * `isStudentUsername` is the authority (USR-3). The package builds a database
 * client at import, so this helper reads the source as text and builds the
 * same pattern. A change of the lists in the source changes this helper.
 */

const SOURCE = readFileSync(
  fileURLToPath(
    new URL("../../../../../db/src/student-usernames.ts", import.meta.url),
  ),
  "utf8",
);

/**
 * Reads one list of words from the source.
 * @param name The name of the exported list.
 * @returns The words of the list.
 * @throws When the source holds no such list.
 */
function wordList(name: string): string[] {
  const match = new RegExp(`export const ${name} = \\[([^\\]]*)\\]`, "s").exec(SOURCE);
  if (!match) throw new Error(`The list ${name} is missing in student-usernames.ts`);
  const words = match[1].match(/"[a-z]+"/g);
  if (!words) throw new Error(`The list ${name} holds no word`);
  return words.map((word) => word.slice(1, -1));
}

/**
 * Reads the two numbers that the source excludes from the digits.
 * @returns The excluded numbers.
 * @throws When the source holds no filter of two numbers.
 */
function excludedNumbers(): number[] {
  const match = /\.filter\(\(n\) => n !== (\d+) && n !== (\d+)\)/.exec(SOURCE);
  if (!match) throw new Error("The number filter is missing in student-usernames.ts");
  return [Number(match[1]), Number(match[2])];
}

/** The adjectives of the rule. */
export const ADJECTIVES: string[] = wordList("STUDENT_USERNAME_ADJECTIVES");

/** The nouns of the rule. */
export const NOUNS: string[] = wordList("STUDENT_USERNAME_NOUNS");

const EXCLUDED = excludedNumbers();

const PATTERN = new RegExp(
  `^(${ADJECTIVES.join("|")})(${NOUNS.join("|")})([0-9]{2})$`,
);

/**
 * Tells whether a username follows the student username rule.
 * @param username The username to test.
 * @returns True for a name such as `bluetiger47`.
 */
export function isStudentUsername(username: string): boolean {
  const match = PATTERN.exec(username);
  if (!match) return false;
  const digits = Number(match[3]);
  if (digits < 10 || digits > 99) return false;
  return !EXCLUDED.includes(digits);
}
