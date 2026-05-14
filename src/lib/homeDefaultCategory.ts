import type { Category, Routine } from "@/types/routine"
import { getHourJapan } from "@/lib/jstFormat"

/** 現在時刻（日本時間）に対応する朝／帰宅後のどちらか */
export function getTimeSlotCategoryJapan(date: Date = new Date()): Category {
  const hour = getHourJapan(date)
  // 5:00〜11:59 → 朝 / それ以外 → 帰宅後（従来のホーム画面と同じ）
  return hour >= 5 && hour < 12 ? "朝" : "帰宅後"
}

function mapKey(memberId: string, routineId: string) {
  return `${memberId}-${routineId}`
}

/** 未完了のタスクが1件でもあれば true（一覧が空なら false） */
function hasIncomplete(
  memberId: string,
  list: Routine[],
  completedMap: Record<string, boolean>
): boolean {
  if (list.length === 0) return false
  return list.some((r) => !completedMap[mapKey(memberId, r.id)])
}

/**
 * 今日のルーティン画面の初期カテゴリ。
 * - 日本時間で「今の時間帯」（朝／帰宅後）に未完了があればそれを優先
 * - そうでなければ「その他」に未完了があれば朝／帰宅後に関係なく「その他」
 * - さらに残りの時間帯に未完了があればそちら
 * - いずれも該当しなければ現在時刻側の時間帯タブ（空／全完了でもここに寄せる）
 */
export function pickHomeDefaultCategory(
  memberId: string,
  routinesByCategory: Record<Category, Routine[]>,
  completedMap: Record<string, boolean>
): Category {
  const timeSlot = getTimeSlotCategoryJapan()
  const timeList = routinesByCategory[timeSlot]
  if (timeList.length > 0 && hasIncomplete(memberId, timeList, completedMap)) {
    return timeSlot
  }
  const sonoTaList = routinesByCategory["その他"]
  if (sonoTaList.length > 0 && hasIncomplete(memberId, sonoTaList, completedMap)) {
    return "その他"
  }
  const otherSlot: Category = timeSlot === "朝" ? "帰宅後" : "朝"
  const otherList = routinesByCategory[otherSlot]
  if (otherList.length > 0 && hasIncomplete(memberId, otherList, completedMap)) {
    return otherSlot
  }
  return timeSlot
}
