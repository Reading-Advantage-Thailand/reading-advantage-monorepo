import { db } from "@reading-advantage/db";
import { getAccountAdapter } from "@/lib/account-adapter";

(async () => {
  const userId = process.argv[2];
  if (!userId) {
    console.error("Usage: tsx create-test-session.ts <userId>");
    process.exit(1);
  }

  const result = await getAccountAdapter().session.create({
    userId,
    ipAddress: "127.0.0.1",
    userAgent: "playwright-test",
    executor: db,
  });

  console.log(result.token);
  process.exit(0);
})();
