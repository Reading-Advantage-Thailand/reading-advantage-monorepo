import { createGoogleStartHandler } from "@reading-advantage/api/routes/auth";
import { env } from "@/lib/env";

export const dynamic = "force-dynamic";

export const GET = createGoogleStartHandler(() => ({
  clientId: env.AUTH_GOOGLE_ID,
  clientSecret: env.AUTH_GOOGLE_SECRET,
  baseUrl: env.NEXT_PUBLIC_BASE_URL,
}));
