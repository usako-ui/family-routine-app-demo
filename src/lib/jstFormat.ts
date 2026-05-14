// 日本時間（Asia/Tokyo）での暦日・年月を返す（toISOString の UTC ずれを避ける）

const TZ_JAPAN = "Asia/Tokyo"

function partsYmd(date: Date) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: TZ_JAPAN,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date)
}

/** 日本時間の時（0〜23）を返す（今日のルーティンの時間帯初期表示など） */
export function getHourJapan(date: Date = new Date()): number {
  const hourStr = new Intl.DateTimeFormat("en-GB", {
    timeZone: TZ_JAPAN,
    hour: "numeric",
    hour12: false,
  })
    .formatToParts(date)
    .find((p) => p.type === "hour")?.value
  const h = parseInt(String(hourStr ?? "0"), 10)
  return Number.isFinite(h) ? h : 0
}

/** 日本時間の暦日を "YYYY-MM-DD" で返す（履歴API・シート保存用） */
export function formatYmdJapan(date: Date = new Date()): string {
  const p = partsYmd(date)
  const y = p.find((x) => x.type === "year")?.value ?? ""
  const m = p.find((x) => x.type === "month")?.value ?? ""
  const d = p.find((x) => x.type === "day")?.value ?? ""
  return `${y}-${m}-${d}`
}

/** 日本時間の年月を "YYYY-MM" で返す（行事の月フィルタ初期値など） */
export function formatYmJapan(date: Date = new Date()): string {
  return formatYmdJapan(date).slice(0, 7)
}

/** API・スプレッドシート由来の日付を "YYYY-MM-DD" に揃える（ISO や余計な時刻を除去） */
export function toCalendarYmd(raw: string | undefined | null): string {
  const s = String(raw ?? "").trim()
  if (!s) return ""
  const m = s.match(/^(\d{4}-\d{2}-\d{2})/)
  if (m) return m[1]
  return s
}

/** 日本時間の曜日1文字（スケジュールの dayOfWeek と同一: "月"〜"日"） */
export function formatWeekdayKanjiJapan(date: Date): string {
  const wd =
    new Intl.DateTimeFormat("ja-JP", {
      timeZone: TZ_JAPAN,
      weekday: "long",
    }).formatToParts(date)
      .find((x) => x.type === "weekday")?.value ?? ""
  return wd.charAt(0) || "月"
}
