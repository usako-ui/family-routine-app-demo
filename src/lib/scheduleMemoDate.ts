import type { ScheduleEntry } from "@/types/routine"
import { toCalendarYmd } from "@/lib/jstFormat"

/** 毎週予定の詳細メモは予定IDごとに1件（週間・月カレンダーで共有） */
export const SCHEDULE_RECURRING_MEMO_DATE = "__recurring__"

export function getScheduleMemoDate(
  entry: Pick<ScheduleEntry, "repeatType" | "date">
): string {
  if (entry.repeatType === "単発") {
    const ymd = toCalendarYmd(entry.date)
    if (ymd) return ymd
  }
  return SCHEDULE_RECURRING_MEMO_DATE
}
