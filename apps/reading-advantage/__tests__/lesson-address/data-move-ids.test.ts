/** @jest-environment node */
import { PRINTED_LESSON_IDS } from "../../test-support/printed-lesson-ids";
import { createTransformContext } from "../../../../packages/db/src/legacy-reading-transform/context";
import { tables } from "../../../../packages/db/src/legacy-reading-transform/tables";

const articleTable = tables.find((table) => table.idTable === "articles")!;

describe("the printed ids map as the data move maps articles", () => {
  test.each(PRINTED_LESSON_IDS)("%s", async (older, current) => {
    const ctx = createTransformContext({ hashPassword: async () => "unused", nullAuthors: true });

    const row = await articleTable.mapRow({ id: older, title: "Title", passage: "Passage" }, ctx);

    expect(row).toMatchObject({ id: current });
  });
});
