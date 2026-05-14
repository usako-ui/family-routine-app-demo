// スプレッドシート由来の目安時刻を UI 表示・type="time" 用に HH:mm へ整形

/** 目安時刻を一覧・入力欄表示用に HH:mm へ整形（Date の toString・小数日付などを吸収） */
export function formatEstimatedTimeForDisplay(raw: string | undefined | null): string {
  if (raw == null || raw === "") return ""
  const trimmed = String(raw).trim()

  const hm = trimmed.match(/^(\d{1,2}):(\d{2})(?::\d{2})?$/)
  if (hm) {
    return `${hm[1].padStart(2, "0")}:${hm[2]}`
  }

  const asDate = new Date(trimmed)
  if (!Number.isNaN(asDate.getTime())) {
    const h = asDate.getHours().toString().padStart(2, "0")
    const m = asDate.getMinutes().toString().padStart(2, "0")
    return `${h}:${m}`
  }

  const frac = Number(trimmed)
  if (!Number.isNaN(frac) && frac >= 0 && frac < 1) {
    const totalMin = Math.round(frac * 24 * 60)
    const h = Math.floor(totalMin / 60) % 24
    const m = totalMin % 60
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`
  }

  return trimmed
}

/** 目安時刻をその日の0時からの分に変換（比較・並び替え用）。未設定は null */
export function estimatedTimeToMinutes(raw: string | undefined | null): number | null {
  const formatted = formatEstimatedTimeForDisplay(raw ?? "")
  if (!formatted) return null
  const m = formatted.match(/^(\d{2}):(\d{2})$/)
  if (!m) return null
  const h = Number(m[1])
  const min = Number(m[2])
  if (Number.isNaN(h) || Number.isNaN(min)) return null
  return h * 60 + min
}
