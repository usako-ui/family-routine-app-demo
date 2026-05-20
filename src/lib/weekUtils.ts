// 日付から週キーを生成: "week-2026-W21"
export function getWeekKey(date: Date): string {
  const d = new Date(date)
  d.setHours(0, 0, 0, 0)
  // ISO週番号計算
  d.setDate(d.getDate() + 4 - (d.getDay() || 7))
  const yearStart = new Date(d.getFullYear(), 0, 1)
  const weekNo = Math.ceil(
    ((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7
  )
  return `week-${d.getFullYear()}-W${String(weekNo).padStart(2, "0")}`
}

// 月キーを生成: "month-2026-05"
export function getMonthKey(yearMonth: string): string {
  return `month-${yearMonth}`
}

/** 今週のメモ用（日付ではなく週単位で1件） */
export const WEEK_MEMO_DATE = "__week__"

/** 今月のメモ用（日付ではなく月単位で1件） */
export const MONTH_MEMO_DATE = "__month__"
