import { logRequest } from "@/server/middleware";
import { protect, restrictTo } from "@/server/controllers/auth-controller";
import { createEdgeRouter } from "next-connect";
import { NextResponse, type NextRequest } from "next/server";
import { getTopSchoolsXp } from "@/server/controllers/classroom-controller";
import { Role } from "@/lib/enums";

export interface RequestContext {
  params: Promise<Record<string, never>>;
}

const router = createEdgeRouter<NextRequest, RequestContext>();

router.use(logRequest);
router.use(protect);

//GET api/v1/system/dashboard/updateXpBySchool
router.get(restrictTo(Role.SYSTEM) as any, getTopSchoolsXp) as any;

export async function GET(request: NextRequest, ctx: RequestContext) {
  const result = await router.run(request, ctx);
  if (result instanceof NextResponse) {
    return result;
  }
  // Handle the case where result is not a NextResponse
  // You might want to return a default NextResponse or throw an error
  throw new Error("Expected a NextResponse from router.run");
}
