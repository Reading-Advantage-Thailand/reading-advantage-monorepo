/** @jest-environment node */
import { isDemoSeedTargetAllowed } from "../scripts/seed/demo-seed-guard";

const CLOUD_URL =
  "postgresql://USER:PASSWORD@localhost/DB?host=/cloudsql/PROJECT:REGION:INSTANCE";
const ACCEPTED_URL =
  "postgresql://postgres:postgres@localhost:5432/reading_advantage_demo_review";

describe("qa-lesson-page demo seed guard (Red)", () => {
  it.each([
    ["cloud SQL socket host", CLOUD_URL, {}],
    ["socket host with remote host", "postgresql://u:p@localhost/db?host=evil.example.com", {}],
    ["socket host with remote addr", "postgresql://u:p@localhost/db?hostaddr=34.1.2.3&port=5432", {}],
    ["username that looks local", "postgres://x@evil/localhost", {}],
    ["localhost subdomain", "postgres://u:p@localhost.evil.com/db", {}],
    ["empty string", "", {}],
    ["not a URL", "not-a-database-url", {}],
    ["private IPv4", "postgresql://u:p@10.1.2.3/db", {}],
  ])("refuses %s", (_name, url, env) => {
    expect(isDemoSeedTargetAllowed(url, env)).toBe(false);
  });

  it.each([
    ["acceptance database", ACCEPTED_URL, {}],
    ["loopback IPv4", "postgresql://postgres:postgres@127.0.0.1:5432/reading_advantage_demo_review", {}],
    ["IPv6 loopback", "postgresql://postgres:postgres@[::1]:5432/reading_advantage_demo_review", {}],
    ["container host alias", "postgresql://postgres:postgres@host.containers.internal:5432/reading_advantage_demo_review", {}],
    ["upper-case localhost", "postgresql://postgres:postgres@LOCALHOST:5432/reading_advantage_demo_review", {}],
  ])("accepts %s", (_name, url, env) => {
    expect(isDemoSeedTargetAllowed(url, env)).toBe(true);
  });

  it("allows a remote host only with ALLOW_DEMO_SEED_REMOTE=1", () => {
    expect(isDemoSeedTargetAllowed(CLOUD_URL, {})).toBe(false);
    expect(isDemoSeedTargetAllowed(CLOUD_URL, { ALLOW_DEMO_SEED_REMOTE: "1" })).toBe(true);
  });
});
