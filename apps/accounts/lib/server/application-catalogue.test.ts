import { describe, expect, it, vi } from "vitest";
import { z } from "zod";

import { applicationCatalogue } from "./application-catalogue";

describe("server-owned application catalogue", () => {
  it("serves the administered applications with their role vocabulary", () => {
    expect(applicationCatalogue()).toEqual([
      {
        key: "marketing",
        label: "Marketing",
        href: "https://marketing.reading-advantage.com",
        roles: ["MEMBER", "ADMIN"],
      },
      {
        key: "sales",
        label: "Sales Advantage",
        href: "https://sales.reading-advantage.com",
        roles: ["SALES_REP", "SALES_ADMIN"],
      },
      {
        key: "codecamp",
        label: "Codecamp",
        href: "https://codecamp.reading-advantage.com",
        roles: ["STUDENT", "INTERN", "TEACHER", "ADMIN"],
      },
      {
        key: "reading",
        label: "Reading Advantage",
        href: "https://app.reading-advantage.com",
        roles: ["SYSTEM"],
      },
      {
        key: "primary",
        label: "Primary Advantage",
        href: "https://primary.reading-advantage.com",
        roles: ["SYSTEM"],
      },
    ]);
  });

  it("reads each application host from its environment variable", () => {
    vi.stubEnv("ACCOUNTS_MARKETING_URL", "https://marketing.staging.example.test");
    vi.stubEnv("ACCOUNTS_SALES_URL", "https://sales.staging.example.test");
    vi.stubEnv("ACCOUNTS_CODECAMP_URL", "https://codecamp.staging.example.test");
    vi.stubEnv("ACCOUNTS_READING_URL", "https://reading.staging.example.test");
    vi.stubEnv("ACCOUNTS_PRIMARY_URL", "https://primary.staging.example.test");

    const hosts = Object.fromEntries(
      applicationCatalogue().map((application) => [application.key, application.href]),
    );

    expect(hosts).toEqual({
      marketing: "https://marketing.staging.example.test",
      sales: "https://sales.staging.example.test",
      codecamp: "https://codecamp.staging.example.test",
      reading: "https://reading.staging.example.test",
      primary: "https://primary.staging.example.test",
    });
    vi.unstubAllEnvs();
  });

  it("rejects a configured host that is not a URL", () => {
    vi.stubEnv("ACCOUNTS_SALES_URL", "not-a-url");

    expect(() => applicationCatalogue()).toThrow(z.ZodError);
    vi.unstubAllEnvs();
  });
});
