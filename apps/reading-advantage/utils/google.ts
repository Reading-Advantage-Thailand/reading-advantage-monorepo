import { createGoogleGenerativeAI } from "@reading-advantage/ai/internal-sdk";
import { createVertex } from "@reading-advantage/ai/internal-sdk";

// const google = createGoogleGenerativeAI({
//   apiKey: process.env.GOOGLE_GENERATIVE_AI_API_KEY,
// });

const vertexClientEmail = process.env.VERTEX_CLIENT_EMAIL;
const vertexPrivateKey = process.env.VERTEX_PRIVATE_KEY;

/**
 * The Vertex AI client of the reading app.
 *
 * It passes explicit service-account credentials only when both
 * `VERTEX_CLIENT_EMAIL` and `VERTEX_PRIVATE_KEY` hold a value. Otherwise it
 * omits the credentials object, so the Google client falls back to
 * Application Default Credentials on the runtime service account. No secret
 * value reaches a log.
 */
const google = createVertex({
  project: process.env.FIREBASE_PROJECT_ID,
  location: "us-central1",
  ...(vertexClientEmail && vertexPrivateKey
    ? {
        googleAuthOptions: {
          credentials: {
            client_email: vertexClientEmail,
            private_key: vertexPrivateKey.replace(/\\n/g, "\n"),
          },
        },
      }
    : {}),
});

const googleModelAudio = "gemini-2.0-flash-lite";
const googleModel = "gemini-2.0-flash-001";
const googleFlashThinking = "gemini-2.0-flash-thinking-exp-01-21";
const googleImages = "imagen-4.0-generate-001";
const googleProPrewiew = "gemini-2.5-pro";

export {
  google,
  googleModel,
  googleImages,
  googleFlashThinking,
  googleModelAudio,
  googleProPrewiew,
};
