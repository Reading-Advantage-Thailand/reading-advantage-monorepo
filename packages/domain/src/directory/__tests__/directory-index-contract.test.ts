import { describe, expect, it } from "vitest";
import {
  ALERT_ACTIVITY_WINDOW_DAYS,
  CollectStudentDayError,
  DayCorrectionError,
  THIS_WEEK_DAYS,
  activePercent,
  assertDayCorrectable,
  classRow,
  collectStudentDay,
  currentSchoolView,
  daysSinceLastActivity,
  feedDayState,
  lastActivityDay,
  licenceEndDay,
  metricWindow,
  schoolNeedsCall,
  schoolRow,
  seatHolders,
  seatsSoldUsed,
  studentDayEventsSql,
} from "../index.js";

/**
 * Section 8: `index.ts` has one export line for each collector file. The test
 * imports every public name through the barrel, so a missing export line
 * fails here even when the source module is complete.
 */
describe("Section 8: the directory barrel", () => {
  it("A7 section 8: the barrel exports every collector API name", () => {
    const functions = [
      collectStudentDay,
      currentSchoolView,
      studentDayEventsSql,
      metricWindow,
      seatHolders,
      activePercent,
      schoolRow,
      classRow,
      daysSinceLastActivity,
      lastActivityDay,
      schoolNeedsCall,
      seatsSoldUsed,
      licenceEndDay,
      feedDayState,
      assertDayCorrectable,
    ];
    for (const fn of functions) {
      expect(typeof fn, fn.name).toBe("function");
    }
    expect(THIS_WEEK_DAYS).toBe(7);
    expect(ALERT_ACTIVITY_WINDOW_DAYS).toBe(30);
    expect(typeof CollectStudentDayError).toBe("function");
    expect(typeof DayCorrectionError).toBe("function");
    expect(new CollectStudentDayError("negative_xp").code).toBe("negative_xp");
    expect(new DayCorrectionError("term_frozen").code).toBe("term_frozen");
  });
});
