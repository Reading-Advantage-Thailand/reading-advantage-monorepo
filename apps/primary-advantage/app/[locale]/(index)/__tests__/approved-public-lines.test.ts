import { describe, expect, it } from "vitest";
import cn from "../../../../messages/cn.json";
import en from "../../../../messages/en.json";
import th from "../../../../messages/th.json";
import tw from "../../../../messages/tw.json";
import approved from "./approved-public-lines.json";

const at = (messages: unknown, key: string) =>
  key.split(".").reduce((node, part) => (node as Record<string, unknown>)[part], messages) as string;

describe("the approved lines of the public pages", () => {
  it.each(Object.entries(approved.th))("shows %s in Thai as approved", (key, text) => {
    expect(at(th, key)).toBe(text);
  });

  it.each(Object.entries(approved.en))("shows %s in the new English wherever the page is English", (key, text) => {
    for (const messages of [en, cn, tw]) expect(at(messages, key)).toBe(text);
  });

  it("names no Mastery Advantage tagging in the four message files", () => {
    for (const messages of [en, th, cn, tw]) expect(JSON.stringify(messages)).not.toContain("is being tagged to Mastery Advantage");
  });
});
