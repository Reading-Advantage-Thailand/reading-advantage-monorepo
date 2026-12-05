/** @jest-environment node */
/**
 * P5.9 Red: the cutover documents state that Google sign-in is removed.
 *
 * Artifact test: it reads the track documents and checks text. It proves the
 * documents, never runtime behavior. Daniel 2026-12-04: "No advantage apps
 * support Google. Reading Advantage is supposed to move to the new Auth
 * package which is only user/pass."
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

describe("P5.9 cutover documents drop Google sign-in", () => {
  it("RED: production-deploy-plan.md env list and deploy command carry no AUTH_GOOGLE_*", () => {
    const rows = lines("production-deploy-plan.md", /^\|\s*`AUTH_GOOGLE_/);
    const secrets = lines("production-deploy-plan.md", /AUTH_GOOGLE_SECRET=ra-web-auth-google-secret/);
    expect(`deploy_plan_env_rows=${rows.length} secret_flags=${secrets.length}`).toBe(
      "deploy_plan_env_rows=0 secret_flags=0",
    );
  });

  it("RED: cutover-runbook.md deploy command carries no AUTH_GOOGLE_SECRET", () => {
    const secrets = lines("cutover-runbook.md", /AUTH_GOOGLE_SECRET=ra-web-auth-google-secret/);
    expect(`runbook_secret_flags=${secrets.length}`).toBe("runbook_secret_flags=0");
  });

  it("RED: cutover-runbook.md has no Google sign-in smoke or redirect URI step", () => {
    const smoke = lines("cutover-runbook.md", /including Google sign-in|Google sign-in with a test account/);
    const redirect = lines("cutover-runbook.md", /api\/auth\/callback\/google/);
    expect(`runbook_google_smoke=${smoke.length} runbook_google_redirect=${redirect.length}`).toBe(
      "runbook_google_smoke=0 runbook_google_redirect=0",
    );
  });

  it("RED: cutover-auth-env.md lists no AUTH_GOOGLE_* variable row", () => {
    const rows = lines("cutover-auth-env.md", /^\|\s*`AUTH_GOOGLE_/);
    expect(`auth_env_rows=${rows.length}`).toBe("auth_env_rows=0");
  });

  it("RED: signin-parity-spec.md is marked withdrawn", () => {
    const marked = lines("signin-parity-spec.md", /withdrawn/i);
    expect(`spec_withdrawn_lines=${marked.length >= 1 ? "ok" : marked.length}`).toBe(
      "spec_withdrawn_lines=ok",
    );
  });

  it("RED: data-migration-map.md states that Google account rows are dropped", () => {
    const dropped = lines("data-migration-map.md", /google( account)? rows? (are |is |get )?dropped/i);
    const subjectRows = lines("data-migration-map.md", /^\|[^\n]*google_<[^\n]*\|/i).filter(
      (line) => !/dropped|withdrawn|reversed/i.test(line),
    );
    expect(`map_dropped_lines=${dropped.length >= 1 ? "ok" : dropped.length}`).toBe("map_dropped_lines=ok");
    expect(`map_active_subject_rows=${subjectRows.length}`).toBe("map_active_subject_rows=0");
  });
});
