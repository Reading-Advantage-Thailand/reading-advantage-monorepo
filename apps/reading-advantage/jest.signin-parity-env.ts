/**
 * Configures the Google sign-in settings for the P5.0 sign-in parity suite only.
 * The Google handlers refuse to run without a client id, a secret, and a trusted base URL.
 * The values are synthetic test values, not real credentials.
 */
const testPath: string = expect.getState().testPath ?? "";

if (testPath.includes("/__tests__/signin-parity/")) {
  process.env.AUTH_GOOGLE_ID = "test-google-client-id";
  process.env.AUTH_GOOGLE_SECRET = "test-google-client-secret";
  process.env.NEXT_PUBLIC_BASE_URL = "https://app.reading-advantage.com";
}
