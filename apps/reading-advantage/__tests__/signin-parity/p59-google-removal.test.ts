/** @jest-environment node */
/**
 * P5.9 Red: Google sign-in is removed from Reading Advantage.
 *
 * Daniel 2026-12-04: "No advantage apps support Google. Reading Advantage is
 * supposed to move to the new Auth package which is only user/pass."
 * This reverses P5.0 option A. Sign-in is username or email plus password
 * through packages/auth only. Classroom linking is a separate Google flow and
 * stays: these tests never assert on Classroom code.
 *
 * Every assertion reads files from disk or imports a module. No network, no
 * database. Counts are labeled integers (anti-pattern A3).
 */
import fs from "node:fs";
import path from "node:path";

const APP_ROOT = path.join(__dirname, "..", "..");

const START_ROUTE = path.join(APP_ROOT, "app", "api", "auth", "google", "route.ts");
const CALLBACK_ROUTE = path.join(
  APP_ROOT,
  "app",
  "api",
  "auth",
  "callback",
  "google",
  "route.ts",
);

function present(file: string): number {
  return fs.existsSync(file) ? 1 : 0;
}

/** Imports a module path and reports whether it loads. */
async function moduleLoads(file: string): Promise<number> {
  try {
    await import(file);
    return 1;
  } catch {
    return 0;
  }
}

/** Lists source files of the app that the Google sign-in could live in. */
function appSourceFiles(dir: string, out: string[] = []): string[] {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (["node_modules", ".next", "__tests__", "__test__", "locales", "public"].includes(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) appSourceFiles(full, out);
    else if (/\.(ts|tsx)$/.test(entry.name) && !/\.test\./.test(entry.name)) out.push(full);
  }
  return out;
}

describe("P5.9 Google sign-in is removed", () => {
  it("RED: the Google start route file is absent", () => {
    expect(`google_start_route_present=${present(START_ROUTE)}`).toBe(
      "google_start_route_present=0",
    );
    expect(`google_start_dir_present=${present(path.dirname(START_ROUTE))}`).toBe(
      "google_start_dir_present=0",
    );
  });

  it("RED: the Google callback route file is absent", () => {
    expect(`google_callback_route_present=${present(CALLBACK_ROUTE)}`).toBe(
      "google_callback_route_present=0",
    );
    expect(`google_callback_dir_present=${present(path.dirname(CALLBACK_ROUTE))}`).toBe(
      "google_callback_dir_present=0",
    );
  });

  it("RED: the Google routes cannot be imported (a request gets 404)", async () => {
    /* A failed import alone could hide a setup error, so the file must be absent too. */
    const start = `file=${present(START_ROUTE)} loads=${await moduleLoads(START_ROUTE)}`;
    const callback = `file=${present(CALLBACK_ROUTE)} loads=${await moduleLoads(CALLBACK_ROUTE)}`;
    expect(`google_start_${start}`).toBe("google_start_file=0 loads=0");
    expect(`google_callback_${callback}`).toBe("google_callback_file=0 loads=0");
  });

  it("RED: the sign-in form has no Google button, link, icon, or label key", () => {
    const form = fs.readFileSync(path.join(APP_ROOT, "components", "user-signin-form.tsx"), "utf8");
    const probes: Record<string, RegExp> = {
      link: /\/api\/auth\/google/,
      icon: /Icons\.google/,
      labelKey: /signInForm\.google/,
      anyGoogleText: /google/i,
    };
    const found = Object.entries(probes)
      .filter(([, pattern]) => pattern.test(form))
      .map(([name]) => name);
    expect(`google_form_hits=${found.length} (${found.join(",")})`).toBe("google_form_hits=0 ()");
  });

  it("GUARD: the sign-in form keeps the username and password fields", () => {
    const form = fs.readFileSync(path.join(APP_ROOT, "components", "user-signin-form.tsx"), "utf8");
    expect(`username_field=${/id="username"/.test(form) ? 1 : 0}`).toBe("username_field=1");
    expect(`password_field=${/id="password"/.test(form) ? 1 : 0}`).toBe("password_field=1");
    expect(`password_input_type=${/type="password"/.test(form) ? 1 : 0}`).toBe(
      "password_input_type=1",
    );
  });

  it("RED: the env schema has no AUTH_GOOGLE_* variable", () => {
    const env = fs.readFileSync(path.join(APP_ROOT, "lib", "env.ts"), "utf8");
    const hits = env.split("\n").filter((line) => /AUTH_GOOGLE_/.test(line));
    expect(`auth_google_env_lines=${hits.length}`).toBe("auth_google_env_lines=0");
  });

  it("GUARD: the env schema keeps the Classroom and Google Cloud variables", () => {
    const env = fs.readFileSync(path.join(APP_ROOT, "lib", "env.ts"), "utf8");
    expect(`google_cloud_project_id=${/GOOGLE_CLOUD_PROJECT_ID/.test(env) ? 1 : 0}`).toBe(
      "google_cloud_project_id=1",
    );
    expect(`google_tts_key=${/GOOGLE_TEXT_TO_SPEECH_API_KEY/.test(env) ? 1 : 0}`).toBe(
      "google_tts_key=1",
    );
  });

  it("RED: the sign-in parity jest setup (Green-owned) sets no AUTH_GOOGLE_* variable", () => {
    const setup = fs.readFileSync(path.join(APP_ROOT, "jest.signin-parity-env.ts"), "utf8");
    expect(`auth_google_setup_lines=${setup.split("\n").filter((l) => /AUTH_GOOGLE_/.test(l)).length}`).toBe(
      "auth_google_setup_lines=0",
    );
  });

  it("RED: no app source imports the Google sign-in seam from packages", () => {
    const seam =
      /createGoogleStartHandler|createGoogleCallbackHandler|resolveGoogleSignIn|createGoogleAuthorization|fetchGoogleProfile|consumeOAuthState|GOOGLE_STATE_COOKIE|GOOGLE_VERIFIER_COOKIE|GOOGLE_CALLBACK_PATH|googleAccountId|googleRedirectUri|google-oauth/;
    const files = appSourceFiles(APP_ROOT);
    expect(`app_source_files_scanned=${files.length >= 100 ? "ok" : files.length}`).toBe(
      "app_source_files_scanned=ok",
    );
    const hits = files.filter((file) => seam.test(fs.readFileSync(file, "utf8")));
    expect(
      `google_seam_files=${hits.length} (${hits.map((f) => path.relative(APP_ROOT, f)).join(",")})`,
    ).toBe("google_seam_files=0 ()");
  });

  it("GUARD: Classroom linking code is untouched", () => {
    const classroom = path.join(APP_ROOT, "app", "api", "v1", "classroom", "oauth2", "callback", "route.ts");
    expect(`classroom_callback_present=${present(classroom)}`).toBe("classroom_callback_present=1");
    expect(`classroom_util_present=${present(path.join(APP_ROOT, "utils", "classroom.ts"))}`).toBe(
      "classroom_util_present=1",
    );
  });
});
