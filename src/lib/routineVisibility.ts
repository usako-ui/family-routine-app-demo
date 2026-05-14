import type { Member, Routine, RoutineAudience } from "@/types/routine"

// スプレッドシートの表示区分を正規化
function normalizeAudience(val: unknown): RoutineAudience {
  const s = String(val ?? "").trim()
  if (s === "子ども共通" || s === "大人共通" || s === "個別" || s === "家族全員") return s
  return "家族全員"
}

/** API から来た routine の表示区分（未設定は子ども共通＝従来の初期タスク想定） */
export function effectiveRoutineAudience(routine: Routine): RoutineAudience {
  if (routine.audience != null && String(routine.audience).trim() !== "") {
    return normalizeAudience(routine.audience)
  }
  return "子ども共通"
}

// 選択中メンバーにホームでこのルーティンを表示するか
export function routineVisibleForViewer(routine: Routine, viewer: Member): boolean {
  const aud = effectiveRoutineAudience(routine)
  const ids = routine.assignedMemberIds ?? []

  if (aud === "個別") {
    if (ids.length === 0) return true
    return ids.includes(viewer.id)
  }

  if (aud === "子ども共通") {
    if (viewer.role !== "child") return false
    if (ids.length === 0) return true
    return ids.includes(viewer.id)
  }

  if (aud === "大人共通") {
    if (viewer.role !== "adult") return false
    if (ids.length === 0) return true
    return ids.includes(viewer.id)
  }

  // 家族全員
  if (ids.length === 0) return true
  return ids.includes(viewer.id)
}
