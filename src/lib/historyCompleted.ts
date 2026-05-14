// スプレッドシート由来の完了値（真偽・文字列）を判定
export function isHistoryCompletedTrue(val: unknown): boolean {
  if (val === true) return true
  if (val === false || val === null || val === undefined) return false
  const s = String(val).trim().toUpperCase()
  return s === "TRUE" || s === "1" || s === "YES" || s === "完了" || s === "はい"
}
