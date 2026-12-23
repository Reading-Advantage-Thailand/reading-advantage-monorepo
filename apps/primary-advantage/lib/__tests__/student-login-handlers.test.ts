// @vitest-environment node
import { describe, expect, it, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const getCurrentSession = vi.hoisted(() => vi.fn());
const domain = vi.hoisted(() => ({
  startClassSession: vi.fn(),
  getNameListForCode: vi.fn(),
  signInWithPicture: vi.fn(),
  signInWithCardToken: vi.fn(),
  rotateCardToken: vi.fn(),
  issueClassCardTokens: vi.fn(),
  getClassLoginRoster: vi.fn(),
  resetClassPasswords: vi.fn(),
  resetStudentPassword: vi.fn(),
  resetPicturePassword: vi.fn(),
  signInWithCodeOnly: vi.fn(),
}));
// Phase 4, spec 6.1: the handlers build the adapter with `createAccountAdapter` and pass it as `params.adapter`.
// Phase 4, spec 6.2: the sign-in cookie is written through `adapter.setSessionCookie`.
const adapterSentinel = vi.hoisted(() => ({
  kind: "account-adapter",
  setSessionCookie: vi.fn(),
  readSessionCookie: vi.fn(),
}));
vi.mock("@reading-advantage/auth/account-adapter", () => ({ createAccountAdapter: () => adapterSentinel }));

vi.mock("@reading-advantage/db", async (orig) => ({ ...(await orig<typeof import("@reading-advantage/db")>()), db: {} }));
vi.mock("@/lib/session", () => ({ getCurrentSession }));
vi.mock("@reading-advantage/api/routes/auth", () => ({ getClientIp: () => "1.2.3.4" }));
vi.mock("@reading-advantage/auth", async (orig) => ({
  ...(await orig<typeof import("@reading-advantage/auth")>()),
  createPostgresRateLimitStore: () => ({}),
}));
vi.mock("@reading-advantage/domain", async (orig) => {
  const actual = await orig<typeof import("@reading-advantage/domain")>();
  return { ...actual, studentLogin: { ...actual.studentLogin, ...domain } };
});

import { studentLogin } from "@reading-advantage/domain";
import { startClass, enterCode, pictureSignIn, codeOnlySignIn, qrSignIn, rotateCard, resetPicture, issueCards, readRoster, resetPasswords, resetStudentPassword } from "../student-login/handlers";

const CLASS_ID = "11111111-1111-4111-8111-111111111111";
const SESSION_ID = "33333333-3333-4333-8333-333333333333";
const post = (url: string, body: unknown) =>
  new NextRequest(`http://localhost${url}`, { method: "POST", body: JSON.stringify(body), headers: { "content-type": "application/json" } });
const teacherSession = { authStrength: "full", user: { id: "t1", role: "TEACHER", schoolId: "s1" } };

beforeEach(() => {
  vi.clearAllMocks();
  // The local cookie write of the adapter: name session_token, no Domain, a Max-Age from the expiry.
  adapterSentinel.setSessionCookie.mockReset();
  adapterSentinel.setSessionCookie.mockImplementation(async ({ token, expiresAt }: { token: string; expiresAt: string }) => ({
    cookie: {
      name: "session_token",
      value: token,
      path: "/",
      httpOnly: true,
      secure: false,
      sameSite: "Lax",
      maxAge: Math.max(0, Math.floor((new Date(expiresAt).getTime() - Date.now()) / 1000)),
    },
  }));
});

describe("teacher handlers", () => {
  it("returns 401 without a session", async () => {
    getCurrentSession.mockResolvedValue(null);
    expect((await startClass(post("/x", { classroomId: CLASS_ID }))).status).toBe(401);
    expect(domain.startClassSession).not.toHaveBeenCalled();
  });

  it("returns 403 for a session that is not full", async () => {
    getCurrentSession.mockResolvedValue({ ...teacherSession, authStrength: "code_only" });
    expect((await startClass(post("/x", { classroomId: CLASS_ID }))).status).toBe(403);
    expect(domain.startClassSession).not.toHaveBeenCalled();
  });

  it("returns 400 for an invalid body", async () => {
    getCurrentSession.mockResolvedValue(teacherSession);
    expect((await startClass(post("/x", { classroomId: "nope" }))).status).toBe(400);
  });

  it("calls the use-case and returns its result", async () => {
    getCurrentSession.mockResolvedValue(teacherSession);
    domain.startClassSession.mockResolvedValue({ sessionId: SESSION_ID, code: "ABCDEF", expiresAt: "2026-10-05T00:00:00.000Z" });
    const res = await startClass(post("/x", { classroomId: CLASS_ID }));
    expect(res.status).toBe(200);
    expect((await res.json()).code).toBe("ABCDEF");
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    expect(domain.startClassSession).toHaveBeenCalledWith(expect.objectContaining({ user: teacherSession.user, actor: { ip: "1.2.3.4", userAgent: null } }));
  });

  it("parses the start result with its contract and drops unknown fields", async () => {
    getCurrentSession.mockResolvedValue(teacherSession);
    domain.startClassSession.mockResolvedValue({ sessionId: SESSION_ID, code: "ABCDEF", expiresAt: new Date(), codeHash: "leak" });
    const res = await startClass(post("/x", { classroomId: CLASS_ID }));
    expect(res.status).toBe(200);
    expect(await res.text()).not.toContain("leak");
  });

  it("maps a forbidden error to 403", async () => {
    getCurrentSession.mockResolvedValue(teacherSession);
    domain.startClassSession.mockRejectedValue(new studentLogin.StudentLoginError("forbidden", "Not allowed."));
    expect((await startClass(post("/x", { classroomId: CLASS_ID }))).status).toBe(403);
  });
});

describe("student handlers", () => {
  it("returns the name list for a code", async () => {
    domain.getNameListForCode.mockResolvedValue({ picturePasswordRequired: true, students: [] });
    const res = await enterCode(post("/code", { code: "abcdef" }));
    expect(res.status).toBe(200);
    expect(domain.getNameListForCode).toHaveBeenCalledWith(expect.objectContaining({ ip: "1.2.3.4", input: { code: "ABCDEF" } }));
  });

  it("returns 429 with Retry-After when rate limited", async () => {
    domain.getNameListForCode.mockRejectedValue(new studentLogin.StudentLoginError("rate_limited", "Too many attempts.", 42));
    const res = await enterCode(post("/code", { code: "ABCDEF" }));
    expect(res.status).toBe(429);
    expect(res.headers.get("Retry-After")).toBe("42");
  });

  it("sets an HttpOnly session cookie on sign-in and never returns the token in the body", async () => {
    domain.signInWithPicture.mockResolvedValue({
      user: { id: "u1", role: "STUDENT" }, authStrength: "full", token: "secret-token", expiresAt: new Date(Date.now() + 3600_000),
    });
    const res = await pictureSignIn(post("/picture", { code: "ABCDEF", studentId: "h1", pictures: [1, 2, 3] }));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ user: { id: "u1", role: "STUDENT" }, authStrength: "full" });
    const cookie = res.headers.get("set-cookie") ?? "";
    expect(cookie).toContain("secret-token");
    expect(cookie.toLowerCase()).toContain("httponly");
    expect(res.headers.get("Cache-Control")).toBe("no-store");
  });

  it("returns 423 with Retry-After when locked", async () => {
    domain.signInWithPicture.mockRejectedValue(new studentLogin.StudentLoginError("locked", "Locked.", 300));
    const res = await pictureSignIn(post("/picture", { code: "ABCDEF", studentId: "h1", pictures: [1, 2, 3] }));
    expect(res.status).toBe(423);
    expect(res.headers.get("Retry-After")).toBe("300");
    expect(res.headers.get("set-cookie")).toBeNull();
  });

  it("refuses a body that is not JSON, so a cross-site text/plain form cannot sign a device in", async () => {
    const req = new NextRequest("http://localhost/qr", { method: "POST", body: JSON.stringify({ token: "x".repeat(43) }), headers: { "content-type": "text/plain" } });
    expect((await qrSignIn(req)).status).toBe(415);
    expect(domain.signInWithCardToken).not.toHaveBeenCalled();
  });

  it("logs only the error kind for an unexpected error (a DB message lists the query values)", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    domain.getNameListForCode.mockRejectedValue(new Error("Failed query: select ... params: deadbeefhash"));
    expect((await enterCode(post("/code", { code: "ABCDEF" }))).status).toBe(500);
    expect(JSON.stringify(spy.mock.calls)).not.toContain("deadbeefhash");
    spy.mockRestore();
  });

  it("returns 400 for pictures outside the grid", async () => {
    const res = await pictureSignIn(post("/picture", { code: "ABCDEF", studentId: "h1", pictures: [1, 2, 99] }));
    expect(res.status).toBe(400);
    expect(domain.signInWithPicture).not.toHaveBeenCalled();
  });
});

describe("QR card handlers", () => {
  const token = "A".repeat(43);

  it("signs in with a scan, sets the cookie to the session expiry, and hides the token", async () => {
    const expiresAt = new Date(Date.now() + 3600_000);
    domain.signInWithCardToken.mockResolvedValue({ user: { id: "u1", role: "STUDENT" }, authStrength: "full", token: "secret-token", expiresAt });
    const res = await qrSignIn(post("/qr", { token }));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ user: { id: "u1", role: "STUDENT" }, authStrength: "full" });
    expect(res.headers.get("set-cookie")).toContain("secret-token");
    expect(domain.signInWithCardToken).toHaveBeenCalledWith(expect.objectContaining({ meta: { ip: "1.2.3.4", userAgent: null }, input: { token } }));
  });

  it("returns 401 for a bad card and 429 when limited", async () => {
    domain.signInWithCardToken.mockRejectedValueOnce(new studentLogin.StudentLoginError("invalid_credentials", "Card not valid."));
    expect((await qrSignIn(post("/qr", { token }))).status).toBe(401);
    domain.signInWithCardToken.mockRejectedValueOnce(new studentLogin.StudentLoginError("rate_limited", "Too many.", 9));
    const res = await qrSignIn(post("/qr", { token }));
    expect(res.status).toBe(429);
    expect(res.headers.get("Retry-After")).toBe("9");
  });

  it("returns 400 for a malformed token", async () => {
    expect((await qrSignIn(post("/qr", { token: "short" }))).status).toBe(400);
    expect(domain.signInWithCardToken).not.toHaveBeenCalled();
  });

  it("rotates a card for a full teacher session only", async () => {
    getCurrentSession.mockResolvedValue({ ...teacherSession, authStrength: "code_only" });
    expect((await rotateCard(post("/rotate", { classroomId: CLASS_ID, studentUserId: "s1" }))).status).toBe(403);
    getCurrentSession.mockResolvedValue(teacherSession);
    domain.rotateCardToken.mockResolvedValue({ credentialId: "c1", token });
    const res = await rotateCard(post("/rotate", { classroomId: CLASS_ID, studentUserId: "s1" }));
    expect(res.status).toBe(200);
    expect((await res.json()).token).toBe(token);
  });

  it("issues class cards for a teacher and returns 401 without a session", async () => {
    getCurrentSession.mockResolvedValue(null);
    expect((await issueCards(post("/issue", { classroomId: CLASS_ID }))).status).toBe(401);
    getCurrentSession.mockResolvedValue(teacherSession);
    domain.issueClassCardTokens.mockResolvedValue([]);
    expect((await issueCards(post("/issue", { classroomId: CLASS_ID }))).status).toBe(200);
  });
});

describe("roster handler", () => {
  it("returns 401 without a session and 400 for a bad class id", async () => {
    getCurrentSession.mockResolvedValue(null);
    expect((await readRoster(post("/roster", { classroomId: CLASS_ID }))).status).toBe(401);
    getCurrentSession.mockResolvedValue(teacherSession);
    expect((await readRoster(post("/roster", { classroomId: "nope" }))).status).toBe(400);
    expect(domain.getClassLoginRoster).not.toHaveBeenCalled();
  });

  it("returns the roster of the use-case for the signed-in teacher", async () => {
    getCurrentSession.mockResolvedValue(teacherSession);
    domain.getClassLoginRoster.mockResolvedValue({ classroomName: "P3A", picturePasswordEnabled: true, openSession: null, students: [] });
    const res = await readRoster(post("/roster", { classroomId: CLASS_ID }));
    expect(res.status).toBe(200);
    expect((await res.json()).classroomName).toBe("P3A");
    expect(domain.getClassLoginRoster).toHaveBeenCalledWith(expect.objectContaining({ user: teacherSession.user, input: { classroomId: CLASS_ID } }));
  });

  it("parses the roster with its contract before it returns it", async () => {
    getCurrentSession.mockResolvedValue(teacherSession);
    const student = { userId: "u1", name: "Ann", username: "p3a1", hasPicturePassword: true, hasCardToken: false, signedIn: false, lastSeenAt: null };
    domain.getClassLoginRoster.mockResolvedValue({ classroomName: "P3A", picturePasswordEnabled: true, openSession: null, students: [student], schoolSecret: "leak" });
    const ok = await readRoster(post("/roster", { classroomId: CLASS_ID }));
    expect(ok.status).toBe(200);
    expect(await ok.text()).not.toContain("leak");

    // A student row is strict: an unknown field (for example a hash) fails the contract.
    domain.getClassLoginRoster.mockResolvedValue({ classroomName: "P3A", picturePasswordEnabled: true, openSession: null, students: [{ ...student, cardTokenHash: "leak" }] });
    const bad = await readRoster(post("/roster", { classroomId: CLASS_ID }));
    expect(bad.status).toBe(500);
    expect(await bad.text()).not.toContain("leak");
  });
});

describe("class password reset handler", () => {
  it("returns 401 without a session and 403 for a session that is not full", async () => {
    getCurrentSession.mockResolvedValue(null);
    expect((await resetPasswords(post("/reset", { classroomId: CLASS_ID }))).status).toBe(401);
    getCurrentSession.mockResolvedValue({ ...teacherSession, authStrength: "code_only" });
    expect((await resetPasswords(post("/reset", { classroomId: CLASS_ID }))).status).toBe(403);
    expect(domain.resetClassPasswords).not.toHaveBeenCalled();
  });

  it("passes the user, the request meta, and the rate-limit store to the use-case", async () => {
    getCurrentSession.mockResolvedValue(teacherSession);
    domain.resetClassPasswords.mockResolvedValue({ classroomName: "P3A", students: [], failed: [] });
    const res = await resetPasswords(post("/reset", { classroomId: CLASS_ID }));
    expect(res.status).toBe(200);
    expect(domain.resetClassPasswords).toHaveBeenCalledWith(
      expect.objectContaining({ user: teacherSession.user, meta: { ip: "1.2.3.4", userAgent: null }, store: expect.anything(), input: { classroomId: CLASS_ID } }),
    );
  });

  it("parses the class sheet with its contract before it returns it", async () => {
    getCurrentSession.mockResolvedValue(teacherSession);
    domain.resetClassPasswords.mockResolvedValue({
      classroomName: "P3A",
      students: [{ userId: "u1", name: "Ann", username: "p3a1", password: "abcd2345", passwordHash: "leak" }],
      failed: [],
    });
    const res = await resetPasswords(post("/reset", { classroomId: CLASS_ID }));
    expect(res.status).toBe(500);
    expect(await res.text()).not.toContain("leak");
  });

  it("maps a rate limit to 429 with Retry-After", async () => {
    getCurrentSession.mockResolvedValue(teacherSession);
    domain.resetClassPasswords.mockRejectedValue(new studentLogin.StudentLoginError("rate_limited", "Too many.", 120));
    const res = await resetPasswords(post("/reset", { classroomId: CLASS_ID }));
    expect(res.status).toBe(429);
    expect(res.headers.get("Retry-After")).toBe("120");
  });
});

describe("one-student password reset handler", () => {
  const body = { classroomId: CLASS_ID, studentUserId: "u1" };

  it("returns 401 without a session, 403 for a session that is not full, and 400 without a student", async () => {
    getCurrentSession.mockResolvedValue(null);
    expect((await resetStudentPassword(post("/one", body))).status).toBe(401);
    getCurrentSession.mockResolvedValue({ ...teacherSession, authStrength: "code_only" });
    expect((await resetStudentPassword(post("/one", body))).status).toBe(403);
    getCurrentSession.mockResolvedValue(teacherSession);
    expect((await resetStudentPassword(post("/one", { classroomId: CLASS_ID }))).status).toBe(400);
    expect(domain.resetStudentPassword).not.toHaveBeenCalled();
  });

  it("passes the user, the meta, the store, and the student to the use-case and returns the slip", async () => {
    getCurrentSession.mockResolvedValue(teacherSession);
    domain.resetStudentPassword.mockResolvedValue({ userId: "u1", name: "Ann", username: "p3a1", password: "abcd2345" });
    const res = await resetStudentPassword(post("/one", body));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ userId: "u1", name: "Ann", username: "p3a1", password: "abcd2345" });
    expect(domain.resetStudentPassword).toHaveBeenCalledWith(
      expect.objectContaining({ user: teacherSession.user, meta: { ip: "1.2.3.4", userAgent: null }, store: expect.anything(), input: body }),
    );
  });

  it("returns 403 for a teacher of another class and 404 for a student who is not in the class", async () => {
    getCurrentSession.mockResolvedValue(teacherSession);
    domain.resetStudentPassword.mockRejectedValueOnce(new studentLogin.StudentLoginError("forbidden", "No."));
    expect((await resetStudentPassword(post("/one", body))).status).toBe(403);
    domain.resetStudentPassword.mockRejectedValueOnce(new studentLogin.StudentLoginError("not_found", "No."));
    expect((await resetStudentPassword(post("/one", body))).status).toBe(404);
  });

  it("never returns a field outside its contract", async () => {
    getCurrentSession.mockResolvedValue(teacherSession);
    domain.resetStudentPassword.mockResolvedValue({ userId: "u1", name: "Ann", username: "p3a1", password: "abcd2345", passwordHash: "leak" });
    const res = await resetStudentPassword(post("/one", body));
    expect(res.status).toBe(500);
    expect(await res.text()).not.toContain("leak");
  });
});

describe("class session lifetime handler", () => {
  const startResult = { sessionId: SESSION_ID, code: "ABCDEF", expiresAt: "2026-11-18T05:00:00.000Z" };

  it("passes the chosen 7 days to the domain", async () => {
    getCurrentSession.mockResolvedValue(teacherSession);
    domain.startClassSession.mockResolvedValue(startResult);
    const res = await startClass(post("/x", { classroomId: CLASS_ID, lifetime: "7d" }));
    expect(res.status).toBe(200);
    expect(domain.startClassSession).toHaveBeenCalledWith(
      expect.objectContaining({ input: { classroomId: CLASS_ID, lifetime: "7d" } }),
    );
  });

  it("gives the domain the default 6 hours when the body has no lifetime", async () => {
    getCurrentSession.mockResolvedValue(teacherSession);
    domain.startClassSession.mockResolvedValue(startResult);
    const res = await startClass(post("/x", { classroomId: CLASS_ID }));
    expect(res.status).toBe(200);
    expect(domain.startClassSession).toHaveBeenCalledWith(
      expect.objectContaining({ input: { classroomId: CLASS_ID, lifetime: "6h" } }),
    );
  });

  const refusedBodies: unknown[] = ["30d", "1d", "", 7, null, "constructor"];

  it("covers the six refused body rows", () => {
    expect(refusedBodies).toHaveLength(6);
  });

  it.each(refusedBodies.map((value) => [value]))("returns 400 and skips the domain for the lifetime %j", async (lifetime) => {
    expect(refusedBodies).toHaveLength(6);
    getCurrentSession.mockResolvedValue(teacherSession);
    const res = await startClass(post("/x", { classroomId: CLASS_ID, lifetime }));
    expect(res.status).toBe(400);
    expect(domain.startClassSession).not.toHaveBeenCalled();
  });

  it("strips client time fields from the start body", async () => {
    getCurrentSession.mockResolvedValue(teacherSession);
    domain.startClassSession.mockResolvedValue(startResult);
    const res = await startClass(post("/x", { classroomId: CLASS_ID, lifetime: "6h", expiresAt: "2026-11-18T05:00:00Z", minutes: 60 }));
    expect(res.status).toBe(200);
    const call = domain.startClassSession.mock.calls[0]![0] as { input: Record<string, unknown> };
    expect(call.input).not.toHaveProperty("expiresAt");
    expect(call.input).not.toHaveProperty("minutes");
  });

  it("maps an invalid lifetime error to 400 with its code", async () => {
    getCurrentSession.mockResolvedValue(teacherSession);
    domain.startClassSession.mockRejectedValue(new studentLogin.StudentLoginError("invalid_input", "Choose another time."));
    const res = await startClass(post("/x", { classroomId: CLASS_ID, lifetime: "until_17" }));
    expect(res.status).toBe(400);
    expect((await res.json()).code).toBe("invalid_input");
  });

  it("returns 401 without a session when the body asks for 7 days", async () => {
    getCurrentSession.mockResolvedValue(null);
    expect((await startClass(post("/x", { classroomId: CLASS_ID, lifetime: "7d" }))).status).toBe(401);
    expect(domain.startClassSession).not.toHaveBeenCalled();
  });

  it("returns 403 for a session that is not full when the body asks for 7 days", async () => {
    getCurrentSession.mockResolvedValue({ ...teacherSession, authStrength: "code_only" });
    expect((await startClass(post("/x", { classroomId: CLASS_ID, lifetime: "7d" }))).status).toBe(403);
    expect(domain.startClassSession).not.toHaveBeenCalled();
  });
});

describe("6.1 the student-login handlers pass the adapter as params.adapter to the domain functions", () => {
  const expiresAt = new Date(Date.now() + 3600_000);
  const signedIn = { user: { id: "u1", role: "STUDENT" }, authStrength: "full", token: "secret-token", expiresAt };

  it("pictureSignIn passes adapter to signInWithPicture", async () => {
    domain.signInWithPicture.mockResolvedValue(signedIn);
    await pictureSignIn(post("/picture", { code: "ABCDEF", studentId: "c1", pictures: [1, 2, 3] }));
    expect(domain.signInWithPicture).toHaveBeenCalledWith(expect.objectContaining({ adapter: adapterSentinel }));
  });

  it("codeOnlySignIn passes adapter to signInWithCodeOnly", async () => {
    domain.signInWithCodeOnly.mockResolvedValue({ ...signedIn, authStrength: "code_only" });
    await codeOnlySignIn(post("/code-only", { code: "ABCDEF", studentId: "c1" }));
    expect(domain.signInWithCodeOnly).toHaveBeenCalledWith(expect.objectContaining({ adapter: adapterSentinel }));
  });

  it("qrSignIn passes adapter to signInWithCardToken", async () => {
    domain.signInWithCardToken.mockResolvedValue(signedIn);
    await qrSignIn(post("/qr", { token: "A".repeat(43) }));
    expect(domain.signInWithCardToken).toHaveBeenCalledWith(expect.objectContaining({ adapter: adapterSentinel }));
  });

  it("rotateCard passes adapter to rotateCardToken", async () => {
    getCurrentSession.mockResolvedValue(teacherSession);
    domain.rotateCardToken.mockResolvedValue({ credentialId: "c1", token: "A".repeat(43) });
    await rotateCard(post("/rotate", { classroomId: CLASS_ID, studentUserId: "s1" }));
    expect(domain.rotateCardToken).toHaveBeenCalledWith(expect.objectContaining({ adapter: adapterSentinel }));
  });

  it("resetPicture passes adapter to resetPicturePassword", async () => {
    getCurrentSession.mockResolvedValue(teacherSession);
    domain.resetPicturePassword.mockResolvedValue({ pictures: [1, 2, 3] });
    await resetPicture(post("/reset-picture", { classroomId: CLASS_ID, studentUserId: "s1" }));
    expect(domain.resetPicturePassword).toHaveBeenCalledWith(expect.objectContaining({ adapter: adapterSentinel }));
  });

  it("readRoster passes adapter to getClassLoginRoster", async () => {
    getCurrentSession.mockResolvedValue(teacherSession);
    domain.getClassLoginRoster.mockResolvedValue({ classroomName: "P3A", picturePasswordEnabled: true, openSession: null, students: [] });
    await readRoster(post("/roster", { classroomId: CLASS_ID }));
    expect(domain.getClassLoginRoster).toHaveBeenCalledWith(expect.objectContaining({ adapter: adapterSentinel }));
  });

  it("resetPasswords passes adapter to resetClassPasswords", async () => {
    getCurrentSession.mockResolvedValue(teacherSession);
    domain.resetClassPasswords.mockResolvedValue({ classroomName: "P3A", students: [], failed: [] });
    await resetPasswords(post("/reset", { classroomId: CLASS_ID }));
    expect(domain.resetClassPasswords).toHaveBeenCalledWith(expect.objectContaining({ adapter: adapterSentinel }));
  });

  it("resetStudentPassword passes adapter to resetStudentPassword", async () => {
    getCurrentSession.mockResolvedValue(teacherSession);
    domain.resetStudentPassword.mockResolvedValue({ userId: "u1", name: "Ann", username: "p3a1", password: "abcd2345" });
    await resetStudentPassword(post("/reset-one", { classroomId: CLASS_ID, studentUserId: "u1" }));
    expect(domain.resetStudentPassword).toHaveBeenCalledWith(expect.objectContaining({ adapter: adapterSentinel }));
  });
});

describe("6.2 http.ts:117 the sign-in cookie goes through adapter.setSessionCookie", () => {
  const expiresAt = new Date(Date.now() + 3600_000);
  const signedIn = { user: { id: "u1", role: "STUDENT" }, authStrength: "full", token: "secret-token", expiresAt };

  it("keeps the local cookie facts: name session_token, HttpOnly, SameSite=Lax, Path=/, the expiry, no Domain", async () => {
    domain.signInWithPicture.mockResolvedValue(signedIn);
    const res = await pictureSignIn(post("/picture", { code: "ABCDEF", studentId: "h1", pictures: [1, 2, 3] }));
    expect(res.status).toBe(200);
    const cookie = res.headers.get("set-cookie") ?? "";
    expect(cookie).toMatch(/^session_token=secret-token/);
    expect(cookie.toLowerCase()).toContain("httponly");
    expect(cookie.toLowerCase()).toContain("samesite=lax");
    expect(cookie.toLowerCase()).toContain("path=/");
    expect(cookie.toLowerCase()).not.toContain("domain=");
    // The expiry is the session expiry, written as Expires (before) or Max-Age (after the adapter).
    const expires = /Expires=([^;]+)/i.exec(cookie)?.[1];
    const maxAge = /Max-Age=(\d+)/i.exec(cookie)?.[1];
    const expiryMs = expires ? Date.parse(expires) : maxAge ? Date.now() + Number(maxAge) * 1000 : NaN;
    expect(Math.abs(expiryMs - expiresAt.getTime())).toBeLessThan(5000);
  });

  it("sets the cookie with adapter.setSessionCookie(token, expiresAt) and returns the cookie of the adapter", async () => {
    domain.signInWithPicture.mockResolvedValue(signedIn);
    adapterSentinel.setSessionCookie.mockResolvedValueOnce({
      cookie: { name: "session_token", value: "adapter-cookie-value", path: "/", httpOnly: true, secure: false, sameSite: "Lax", maxAge: 3599 },
    });
    const res = await pictureSignIn(post("/picture", { code: "ABCDEF", studentId: "h1", pictures: [1, 2, 3] }));
    expect(res.status).toBe(200);
    const request = adapterSentinel.setSessionCookie.mock.calls[0]?.[0] as { token?: string; expiresAt?: string };
    expect(request.token).toBe("secret-token");
    expect(new Date(request.expiresAt ?? "").getTime()).toBe(expiresAt.getTime());
    expect(res.headers.get("set-cookie")).toContain("adapter-cookie-value");
  });
});
