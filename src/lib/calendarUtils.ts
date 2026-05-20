import {
  EventEntry,
  ScheduleEntry,
  ScheduleHiddenEntry,
  ScheduleOverrideEntry,
} from "@/types/routine"
import { formatYmdJapan, formatWeekdayKanjiJapan, toCalendarYmd } from "@/lib/jstFormat"
import { getEffectiveScheduleOnDate } from "@/lib/scheduleOverride"

// 週間予定と月の行事を統合した型
export type UnifiedEvent = {
  id: string
  title: string
  time: string           // 開始時刻 or ""
  source: "schedule" | "event"
  eventType: string      // 行事種類（sourceがeventのみ）
  person: string         // member.id or ""
}

// 行事種類 → バッジ色（メンバー10色と被らない黄・黄緑・緑系のみ／「全員」行事・週間の種別表示用）
export const EVENT_TYPE_COLOR: Record<string, string> = {
  学校行事: "bg-yellow-100 text-yellow-900",
  習い事:   "bg-lime-100 text-lime-900",
  家族行事: "bg-amber-100 text-amber-900",
  その他:   "bg-green-100 text-green-900",
}

// 行事種類 → カード上部バー（同上）
export const EVENT_TYPE_BAR: Record<string, string> = {
  学校行事: "bg-yellow-500",
  習い事:   "bg-lime-500",
  家族行事: "bg-amber-500",
  その他:   "bg-green-600",
}

/**
 * 月の行事カレンダー用：対象メンバーなし（全員）のセル。
 * メンバーパレット（rose〜violet）と重ならないよう yellow / lime / amber / green のみ使用。
 */
export function getEveryoneEventCellClasses(eventType: string): string {
  const t = String(eventType || "").trim() || "その他"
  if (t === "学校行事") {
    return "border border-yellow-200/90 border-l-[3px] border-l-yellow-600 bg-yellow-50 text-yellow-950"
  }
  if (t === "習い事") {
    return "border border-lime-200/90 border-l-[3px] border-l-lime-600 bg-lime-50 text-lime-950"
  }
  if (t === "家族行事") {
    return "border border-amber-200/90 border-l-[3px] border-l-amber-600 bg-amber-50 text-amber-950"
  }
  return "border border-green-200/90 border-l-[3px] border-l-green-700 bg-green-50 text-green-950"
}

export function scheduleToUnified(s: ScheduleEntry): UnifiedEvent {
  return {
    id:        s.id,
    title:     s.taskName,
    time:      s.startTime,
    source:    "schedule",
    eventType: "",
    person: String(s.person ?? "").trim(),
  }
}

export function eventToUnified(e: EventEntry): UnifiedEvent {
  return {
    id:        e.id,
    title:     e.title,
    time:      e.startTime ?? "",
    source:    "event",
    eventType: e.type,
    person: String(e.person ?? "").trim(),
  }
}

// 指定日のUnifiedEvent一覧を返す（時刻順・時刻なしは後ろ）
export function getEventsForDate(
  date: Date,
  schedules: ScheduleEntry[],
  events: EventEntry[],
  hiddenInstances: ScheduleHiddenEntry[] = [],
  overrides: ScheduleOverrideEntry[] = []
): UnifiedEvent[] {
  const ymd = formatYmdJapan(date)
  const dayLabel = formatWeekdayKanjiJapan(date)

  const fromSchedules = schedules
    .filter(
      (s) =>
        (s.repeatType === "毎週" && s.dayOfWeek === dayLabel) ||
        (s.repeatType === "単発" && toCalendarYmd(s.date) === ymd)
    )
    .map((s) => getEffectiveScheduleOnDate(s, ymd, hiddenInstances, overrides))
    .filter((s): s is ScheduleEntry => s !== null)
    .map(scheduleToUnified)

  const fromEvents = events
    .filter(e => toCalendarYmd(e.date) === ymd)
    .map(eventToUnified)

  // 時刻順ソート（時刻なしは末尾）
  return [...fromSchedules, ...fromEvents].sort((a, b) => {
    if (!a.time && !b.time) return 0
    if (!a.time) return 1
    if (!b.time) return -1
    return a.time.localeCompare(b.time)
  })
}

/** 行事が今週の7日のいずれかに該当するか */
export function isEventEntryInWeek(e: EventEntry, weekDates: readonly Date[]): boolean {
  const ymd = toCalendarYmd(e.date)
  if (!ymd) return false
  return weekDates.some((d) => formatYmdJapan(d) === ymd)
}

/**
 * 週間予定1件が、指定の7日間グリッドのいずれかの日に表示されるか。
 * （その日が schedule-hidden で非表示なら、その日はマッチしない）
 */
export function isScheduleEntryInWeek(
  s: ScheduleEntry,
  weekDates: readonly Date[],
  hiddenInstances: ScheduleHiddenEntry[],
  overrides: ScheduleOverrideEntry[] = []
): boolean {
  for (const date of weekDates) {
    const ymd = formatYmdJapan(date)
    const dayLabel = formatWeekdayKanjiJapan(date)
    const matchesDay =
      (s.repeatType === "毎週" && s.dayOfWeek === dayLabel) ||
      (s.repeatType === "単発" && toCalendarYmd(s.date) === ymd)
    if (!matchesDay) continue
    if (getEffectiveScheduleOnDate(s, ymd, hiddenInstances, overrides)) return true
  }
  return false
}
