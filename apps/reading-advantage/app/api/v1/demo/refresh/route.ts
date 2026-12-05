import { NextRequest, NextResponse } from "next/server";
import { createEdgeRouter } from "next-connect";
import { logRequest } from "@/server/middleware";
import { restrictAccessKey } from "@/server/controllers/auth-controller";

interface RequestContext {
  params: Promise<Record<string, never>>;
}

const router = createEdgeRouter<NextRequest, RequestContext>();

// Middleware
router.use(logRequest);
router.use(restrictAccessKey);

/**
 * POST /api/v1/demo/refresh
 * Refresh demo data (requires access key)
 * Retired: the demo account is a system account; this endpoint no longer resets its data.
 */
async function refreshDemoData(_req: NextRequest) {
  return NextResponse.json(
    {
      error: "demo refresh retired",
      detail:
        "The demo account is a system account; its data is not reset by this endpoint.",
    },
    { status: 410 }
  );
}

router.post(refreshDemoData as any);

export async function POST(request: NextRequest, ctx: RequestContext) {
  const result = await router.run(request, ctx);
  if (result instanceof NextResponse) {
    return result;
  }
  throw new Error("Expected a NextResponse from router.run");
}
