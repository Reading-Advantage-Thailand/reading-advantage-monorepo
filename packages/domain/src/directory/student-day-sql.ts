/**
 * The read query of the collector (C-1, C-2). It generalises `activityEventsSql` of the Primary
 * dashboards: the same three event sources and the same Bangkok day bounds, grouped by person.
 * It joins no `users` row and has no role filter. The view of the run gives the role and school.
 */
import { sql, type SQL } from "drizzle-orm";
import type { BangkokDay } from "@reading-advantage/types/directory";
import { ARTICLE_READ, windowBoundsSql } from "../primary-dashboards/activity.js";
import { dashboardWindow } from "../primary-dashboards/window.js";
import { assertBangkokDay } from "./metrics.js";

/**
 * Builds the select of the events of one Bangkok day, grouped by person. Columns: `person_id`,
 * `events` (M-01), `lessons` (M-02), `items` (M-03), `xp` (M-04, the sum of `xp_logs.xp_earned`),
 * and `last_event_at` (M-05, UTC with 3 millisecond digits and `Z`). An event is a
 * `user_activity` row, an `xp_logs` row, or a lesson step with the status `done`.
 * @param day The Bangkok day, a real calendar date.
 * @returns The SQL select. It is read only.
 * @throws {RangeError} When the day is not a real calendar date.
 */
export function studentDayEventsSql(day: BangkokDay): SQL {
  assertBangkokDay(day);
  const bounds = windowBoundsSql(dashboardWindow(1, new Date(`${day}T12:00:00+07:00`)));
  return sql`
    select e.sid as person_id,
      count(*)::int as events,
      (count(*) filter (where e.kind = 'step'))::int as lessons,
      (count(*) filter (where e.kind = 'article'))::int as items,
      coalesce(sum(e.xp), 0)::bigint as xp,
      to_char(max(e.ts), 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') as last_event_at
    from (
      select ua.user_id as sid, ua.created_at as ts,
        case when ua.activity_type = ${ARTICLE_READ} then 'article' else 'activity' end as kind,
        0 as xp
      from user_activity ua
      union all select x.user_id, x.created_at, 'xp', x.xp_earned from xp_logs x
      union all select l.student_id, l.done_at, 'step', 0 from primary_student_lesson_steps l
        where l.status = 'done' and l.done_at is not null
    ) e
    where e.ts >= ${bounds.utcStart} and e.ts < ${bounds.utcEnd}
    group by e.sid
    order by e.sid`;
}
