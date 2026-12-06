import { NextRequest, NextResponse } from "next/server";
import { createEdgeRouter } from "next-connect";
import { logRequest } from "@/server/middleware";
import { restrictAccessKey } from "@/server/controllers/auth-controller";
import {
  DemoAccountAmbiguousError,
  DemoAccountNotFoundError,
  DemoRefreshResultSchema,
  resetDemoLearner,
} from "@/server/services/demo-refresh-service";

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
 * Resets the system demo learner to a clean learner state.
 */
async function refreshDemoData(_req: NextRequest) {
  try {
    const result = DemoRefreshResultSchema.parse(await resetDemoLearner());
    console.log("[Demo Refresh] reset demo learner", result.userId, result.deleted);
    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    if (error instanceof DemoAccountNotFoundError) {
      return NextResponse.json({ error: "demo account not found" }, { status: 404 });
    }
    if (error instanceof DemoAccountAmbiguousError) {
      return NextResponse.json(
        { error: "multiple demo accounts" },
        { status: 409 },
      );
    }
    console.error("[Demo Refresh] Error:", error);
    return NextResponse.json(
      { error: "Failed to refresh demo data" },
      { status: 500 },
    );
  }
}

router.post(refreshDemoData as any);

export async function POST(request: NextRequest, ctx: RequestContext) {
  const result = await router.run(request, ctx);
  if (result instanceof NextResponse) {
    return result;
  }
  throw new Error("Expected a NextResponse from router.run");
}
