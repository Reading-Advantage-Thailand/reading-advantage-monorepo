import "@testing-library/jest-dom";

// Mock next-intl for component tests
jest.mock("next-intl", () => {
  const translate = (key: string) => key;
  return {
    useTranslations: () => translate,
    useLocale: () => "en",
  };
});
jest.mock("next-intl/navigation", () => ({
  createNavigation: () => ({
    Link: "a",
    redirect: jest.fn(),
    usePathname: () => "/",
    useRouter: () => ({ push: jest.fn(), replace: jest.fn(), refresh: jest.fn() }),
  }),
}));
jest.mock("next-intl/routing", () => ({ defineRouting: (config: unknown) => config }));

// The App Router is not mounted in jsdom, so next/navigation's useRouter throws
// "invariant expected app router to be mounted". Give every test a stable router object.
// A test file that needs its own router mocks next/navigation again; that mock wins.
jest.mock("next/navigation", () => {
  const actual = jest.requireActual("next/navigation");
  return {
    ...actual,
    useRouter: () => ({
      back: jest.fn(),
      forward: jest.fn(),
      prefetch: jest.fn(),
      push: jest.fn(),
      replace: jest.fn(),
      refresh: jest.fn(),
    }),
  };
});

// Polyfill for Next.js server components in Node test environment
import { TextEncoder, TextDecoder } from "util";

(global as any).TextEncoder = TextEncoder;
(global as any).TextDecoder = TextDecoder;

// Mock Request and Response for Next.js server tests
if (typeof Request === "undefined") {
  (global as any).Request = class Request {
    url: string;
    method: string;
    headers: Map<string, string>;
    
    constructor(input: string | Request, init?: RequestInit) {
      this.url = typeof input === "string" ? input : input.url;
      this.method = init?.method || "GET";
      this.headers = new Map();
    }
  };
}

if (typeof Response === "undefined") {
  (global as any).Response = class Response {
    status: number;
    
    constructor(body?: BodyInit | null, init?: ResponseInit) {
      this.status = init?.status || 200;
    }
  };
}

import "./jest.i18n-route-diagnostic";
