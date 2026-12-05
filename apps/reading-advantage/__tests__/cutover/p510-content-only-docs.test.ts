/** @jest-environment node */
/**
 * P5.10 Red: the cutover documents state the content-only scope.
 *
 * Artifact test: it reads the track documents and checks text. It proves the
 * documents, never runtime behavior. Daniel 2026-12-04: "There are no
 * (non-system) active users of Reading Advantage right now. No users need to
 * be migrated and no data needs to be retained."
 *
 * The runbook drops the write gap, the final export of user data, and the
 * user checks (users.xp, ledger, roster, password sign-in of migrated users).
 * It keeps the content count step, the no-traffic revision, the tag-URL smoke,
 * the traffic move, and the rollback tag `reading-advantage-web-00794-sdj`.
 * The filters name exact phrases only; none is a bare English word.
 */
import fs from "node:fs";
import path from "node:path";

const TRACK = [
  path.join(
    __dirname,
    "..",
    "..",
    "..",
    "..",
    "measure",
    "archive",
    "reading_standard_base_20261126",
  ),
  path.join(
    __dirname,
    "..",
    "..",
    "..",
    "..",
    "measure",
    "tracks",
    "reading_standard_base_20261126",
  ),
].find((dir) => fs.existsSync(dir)) as string;

function doc(name: string): string {
  return fs.readFileSync(path.join(TRACK, name), "utf8");
}

function lines(name: string, pattern: RegExp): string[] {
  return doc(name)
    .split("\n")
    .filter((line) => pattern.test(line));
}

describe("P5.10 cutover runbook states the content-only scope", () => {
  const RUNBOOK = "cutover-runbook.md";

  it("RED: no write-gap or freeze step, and no final export of user data", () => {
    const counts = {
      write_gap: lines(RUNBOOK, /write gap/i).length,
      freeze_writes: lines(RUNBOOK, /freeze writes/i).length,
      final_export: lines(RUNBOOK, /final export/i).length,
      announce_freeze: lines(RUNBOOK, /^##\s+\d+\.\s+Announce and freeze/i)
        .length,
    };
    expect(JSON.stringify(counts)).toBe(
      JSON.stringify({
        write_gap: 0,
        freeze_writes: 0,
        final_export: 0,
        announce_freeze: 0,
      }),
    );
  });

  it("RED: no user check (users.xp, ledger, roster, per-teacher and per-class counts, password sign-in of migrated users)", () => {
    const checks: Record<string, RegExp> = {
      users_xp: /users\.xp/i,
      ledger: /\bledger\b/i,
      roster: /\broster\b/i,
      classes_per_teacher: /classes per teacher/i,
      students_per_class: /students per class/i,
      xp_earned: /user_activity\.xp_earned/i,
      migrated_password_user: /migrated (plain-text|bcrypt) user/i,
      password_sign_in: /password sign-in/i,
    };
    const counts: Record<string, number> = {};
    for (const [name, pattern] of Object.entries(checks)) {
      counts[name] = lines(RUNBOOK, pattern).length;
    }
    expect(JSON.stringify(counts)).toBe(
      JSON.stringify(
        Object.fromEntries(Object.keys(checks).map((name) => [name, 0])),
      ),
    );
  });

  it("RED: the runbook runs the transform with LEGACY_TRANSFORM_SCOPE=content and never with all", () => {
    expect(
      `scope_content_lines=${lines(RUNBOOK, /LEGACY_TRANSFORM_SCOPE=content/).length >= 1}`,
    ).toBe("scope_content_lines=true");
    expect(
      `scope_all_lines=${lines(RUNBOOK, /LEGACY_TRANSFORM_SCOPE=all/).length}`,
    ).toBe("scope_all_lines=0");
  });

  it("RED: the runbook states the content-only scope and names the owner decision", () => {
    expect(`content_only_lines=${lines(RUNBOOK, /content-only/i).length >= 1}`).toBe(
      "content_only_lines=true",
    );
    expect(
      `owner_quote=${lines(RUNBOOK, /No users need to be migrated and no data needs to be retained/).length >= 1}`,
    ).toBe("owner_quote=true");
  });

  it("RED: a content count step exists as a numbered section", () => {
    const headings = lines(
      RUNBOOK,
      /^##\s+\d+b?\.\s+.*content (row )?counts?/i,
    );
    expect(`content_count_headings=${headings.length}`).toBe(
      "content_count_headings=1",
    );
  });

  it("RED: the system accounts are created from environment passwords with no literal", () => {
    expect(
      `script_lines=${lines(RUNBOOK, /pnpm --filter reading-advantage system-accounts/).length >= 1}`,
    ).toBe("script_lines=true");
    for (const name of ["SYSTEM_ADMIN_PASSWORD", "SYSTEM_DEMO_PASSWORD", "SYSTEM_SCHOOL_ID"]) {
      expect(`${name}=${lines(RUNBOOK, new RegExp(name)).length >= 1}`).toBe(
        `${name}=true`,
      );
    }
    const literals = lines(
      RUNBOOK,
      /SYSTEM_(ADMIN|DEMO)_PASSWORD=['"]?[A-Za-z0-9]/,
    );
    expect(`password_literals=${literals.length}`).toBe("password_literals=0");
  });

  it("RED: the kept steps stay: no-traffic revision, tag-URL smoke, traffic move, rollback tag", () => {
    expect(`no_traffic=${lines(RUNBOOK, /--no-traffic/).length >= 1}`).toBe(
      "no_traffic=true",
    );
    expect(
      `tag_url_smoke=${lines(RUNBOOK, /^##\s+\d+\.\s+Tag-URL smoke/).length}`,
    ).toBe("tag_url_smoke=1");
    expect(
      `traffic_move=${lines(RUNBOOK, /update-traffic .*--to-revisions=NEW_REVISION=100/).length >= 1}`,
    ).toBe("traffic_move=true");
    expect(
      `rollback_command=${lines(RUNBOOK, /update-traffic .*--to-revisions=reading-advantage-web-00794-sdj=100/).length >= 1}`,
    ).toBe("rollback_command=true");
    expect(
      `rollback_tag_lines=${lines(RUNBOOK, /reading-advantage-web-00794-sdj/).length >= 2}`,
    ).toBe("rollback_tag_lines=true");
  });

  it("RED: the legacy database stays untouched: the runbook states no drop and no delete of it", () => {
    expect(
      `archive_lines=${lines(RUNBOOK, /legacy database[^.]*archive/i).length >= 1}`,
    ).toBe("archive_lines=true");
    expect(
      `drop_database_lines=${lines(RUNBOOK, /drop database reading_advantage\b(?!_)/i).length}`,
    ).toBe("drop_database_lines=0");
  });
});

describe("P5.10 data-migration-map states the content-only scope", () => {
  const MAP = "data-migration-map.md";

  it("RED: a content-only section lists the content tables and says user data stays in the archive", () => {
    expect(`content_only_heading=${lines(MAP, /^##\s+.*CONTENT-ONLY/).length}`).toBe(
      "content_only_heading=1",
    );
    expect(
      `archive_line=${lines(MAP, /user data stays in the legacy (database|archive)/i).length >= 1}`,
    ).toBe("archive_line=true");
    for (const table of [
      "article",
      "MultipleChoiceQuestion",
      "ShortAnswerQuestion",
      "LongAnswerQuestion",
      "stories",
      "chapters",
      "story_timepoints",
      "genre_adjacencies",
      "ra_cefr_mappings",
    ]) {
      expect(
        `${table}=${lines(MAP, new RegExp(`\`${table}\``)).length >= 1}`,
      ).toBe(`${table}=true`);
    }
  });

  it("RED: the section states the author default: author_id maps to null", () => {
    expect(
      `author_null=${lines(MAP, /author_id[^.]*\bnull\b/i).length >= 1}`,
    ).toBe("author_null=true");
  });
});
