import { logRequest } from "@/server/middleware";
import { createEdgeRouter } from "next-connect";
import { NextRequest, NextResponse } from "next/server";
import { protect, restrictTo } from "@/server/controllers/auth-controller";
import { getAllStudentList } from "@/server/controllers/classroom-controller";
import { Role } from "@/lib/enums";

interface RequestContext {
  params: Promise<Record<string, never>>;
}

const router = createEdgeRouter<NextRequest, RequestContext>();

// Middleware
router.use(logRequest);
router.use(protect);
// router.use(restrictAccess);

router.get(restrictTo(Role.SYSTEM, Role.ADMIN, Role.TEACHER) as any, getAllStudentList) as any;

export async function GET(request: NextRequest, ctx: RequestContext) {
  const result = await router.run(request, ctx);
  if (result instanceof NextResponse) {
    return result;
  }
  // Handle the case where result is not a NextResponse
  // You might want to return a default NextResponse or throw an error
  throw new Error("Expected a NextResponse from router.run");
}