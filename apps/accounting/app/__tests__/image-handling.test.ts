// @vitest-environment node
/**
 * Ordinary document-link handling of the accounting app.
 *
 * The accounting app renders no `next/image` pipeline; its evidence and
 * filing documents resolve to browser-visible URLs through
 * `app/lib/public-url.ts`. The ordinary case covers the unconfigured callback
 * origin falling back to the default accounting origin; the boundary case
 * covers a malformed configured callback URL throwing instead of emitting a
 * document link. Both cases exercise the real helper with no network call.
 */
import { afterEach, describe, expect, it } from "vitest";

import {
  DEFAULT_ACCOUNTING_ORIGIN,
  getAccountingCallbackOrigin,
} from "@/app/lib/public-url";

const CALLBACK_ENV = "COMPANY_AUTH_OIDC_REDIRECT_URI";

describe("accounting document link origin", () => {
  afterEach(() => {
    delete process.env[CALLBACK_ENV];
  });

  it("unconfigured callback origin falls back to the default accounting origin (ordinary)", () => {
    delete process.env[CALLBACK_ENV];

    expect(getAccountingCallbackOrigin().toString()).toBe(
      new URL(DEFAULT_ACCOUNTING_ORIGIN).toString(),
    );
  });

  it("malformed configured callback URL throws instead of emitting a document link (ordinary boundary)", () => {
    process.env[CALLBACK_ENV] = "not a url";

    expect(() => getAccountingCallbackOrigin()).toThrow("PUBLIC_ORIGIN_INVALID");
  });
});
