/** @jest-environment node */
jest.mock("@reading-advantage/db", () => {
  const helpers =
    require("./helpers/xp-live-db") as typeof import("./helpers/xp-live-db");
  return helpers.installLiveDb();
});

const OLD_URL = process.env.DATABASE_URL;
const OLD_MARKER = process.env.XP_LIVE_DB;

describe("G6 live db guard", () => {
  afterEach(() => {
    if (OLD_URL === undefined) {
      delete process.env.DATABASE_URL;
    } else {
      process.env.DATABASE_URL = OLD_URL;
    }
    if (OLD_MARKER === undefined) {
      delete process.env.XP_LIVE_DB;
    } else {
      process.env.XP_LIVE_DB = OLD_MARKER;
    }
  });

  test("TRUNCATE aborts on a non-isolated database URL", async () => {
    process.env.DATABASE_URL =
      "postgresql://postgres:postgres@db.internal:5432/reading_advantage";
    delete process.env.XP_LIVE_DB;
    const helpers =
      require("./helpers/xp-live-db") as typeof import("./helpers/xp-live-db");
    const spy = jest.fn();
    await expect(
      helpers.truncateXpTables({ execute: spy } as never),
    ).rejects.toThrow("refusing to run destructive fixtures");
    expect(spy).not.toHaveBeenCalled();
  });

  test("TRUNCATE aborts on an unmarked loopback URL", async () => {
    process.env.DATABASE_URL =
      "postgresql://postgres:postgres@127.0.0.1:15433/xp_live_review";
    delete process.env.XP_LIVE_DB;
    const helpers =
      require("./helpers/xp-live-db") as typeof import("./helpers/xp-live-db");
    const spy = jest.fn();
    await expect(
      helpers.truncateXpTables({ execute: spy } as never),
    ).rejects.toThrow("refusing to run destructive fixtures");
    expect(spy).not.toHaveBeenCalled();
  });

  test("TRUNCATE aborts when the name lacks the xp_live_ prefix", async () => {
    process.env.DATABASE_URL =
      "postgresql://postgres:postgres@127.0.0.1:15433/xp_review";
    process.env.XP_LIVE_DB = "1";
    const helpers =
      require("./helpers/xp-live-db") as typeof import("./helpers/xp-live-db");
    const spy = jest.fn();
    await expect(
      helpers.truncateXpTables({ execute: spy } as never),
    ).rejects.toThrow("refusing to run destructive fixtures");
    expect(spy).not.toHaveBeenCalled();
  });
});
