import React from "react";
import { LazyPhase10 } from "@/components/lesson/phases/lazy-phases";

const validPhase = (
  <LazyPhase10
    userId="student"
    articleId="article"
    onCompleteChange={() => undefined}
  />
);

// The phase requires the bar-owned completion callback.
// @ts-expect-error onCompleteChange is required by Phase 10.
const invalidPhase = <LazyPhase10 userId="student" articleId="article" />;

void validPhase;
void invalidPhase;

it("type guard file loads", () => {
  expect(true).toBe(true);
});
