/**
 * P5.5 Red (rehearsal finding F-E): the CLI prints the PostgreSQL code
 * from error.cause when the error is wrapped, never the message text.
 *
 * A database error wrapped by the driver (or the runner) carries the
 * PostgreSQL code on `cause`, not on the top-level error. The log line
 * must name that code and must never include the message text, which can
 * hold row values. A thrown transform error keeps its own message.
 */
import { describe, expect, it } from "vitest";
import { executeMigration } from "../legacy-reading-transform/cli.js";
import { fakeHashPassword } from "./legacy-transform-contract.js";
import * as F from "./legacy-transform-fixtures.js";

describe("P5.5 F-E error cause codes", () => {
  it("RED: a wrapped database error logs the cause code, never the message", async () => {
    const marker = "P53-Secret-Value-9";
    const wrapped = new Error(`relation missing ${marker}`) as Error & {
      cause: { code: string; table_name: string; constraint_name: string };
    };
    wrapped.cause = {
      code: "23505",
      table_name: "xp_logs",
      constraint_name: "xp_logs_user_activity_unique",
    };
    const lines: string[] = [];
    const errors: string[] = [];
    const code = await executeMigration({
      connections: {
        withSource: async <T>(fn: (s: never) => Promise<T>): Promise<T> =>
          fn({
            readTable: async () => {
              throw wrapped;
            },
            writeTable: async () => {
              throw new Error("unreachable");
            },
          } as never),
        withTarget: async <T>(fn: (t: never) => Promise<T>): Promise<T> =>
          fn({
            readTable: async () => [],
            writeTable: async () => {},
          } as never),
      },
      hashPassword: fakeHashPassword,
      log: (line: string) => {
        lines.push(line);
      },
      logError: (line: string) => {
        errors.push(line);
      },
    });
    expect(code).toBe(1);
    expect(errors.length).toBe(1);
    expect(errors[0]).toContain("23505");
    expect(errors.join(" ").includes(marker)).toBe(false);
    expect(errors.join(" ").includes("code=none")).toBe(false);
  });

  it("RED: a thrown transform error still logs its message", async () => {
    const lines: string[] = [];
    const errors: string[] = [];
    const code = await executeMigration({
      connections: {
        withSource: async <T>(fn: (s: never) => Promise<T>): Promise<T> =>
          fn({
            readTable: async (name: string) => {
              if (name === "users") return [F.userRow({ role: "SUPERADMIN" })];
              if (name === "schools") return [F.schoolRow()];
              return [];
            },
            writeTable: async () => {
              throw new Error("unreachable");
            },
          } as never),
        withTarget: async <T>(fn: (t: never) => Promise<T>): Promise<T> =>
          fn({
            readTable: async () => [],
            writeTable: async () => {},
          } as never),
      },
      hashPassword: fakeHashPassword,
      log: (line: string) => {
        lines.push(line);
      },
      logError: (line: string) => {
        errors.push(line);
      },
    });
    expect(code).toBe(1);
    expect(errors.length).toBe(1);
    expect(errors[0]).toContain("unknown label");
  });
});
