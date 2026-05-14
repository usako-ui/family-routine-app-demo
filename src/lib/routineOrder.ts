import type { Category, Routine } from "@/types/routine"
import { estimatedTimeToMinutes } from "@/lib/formatEstimatedTime"

/** 固定ルーティンのカテゴリ一覧（表示順） */
export const ROUTINE_CATEGORIES: Category[] = ["朝", "帰宅後", "その他"]

/** UI 表示用ラベル */
export const ROUTINE_CATEGORY_LABEL: Record<Category, string> = {
  朝: "朝のルーティーン",
  帰宅後: "帰宅後のルーティーン",
  その他: "その他のルーティーン",
}

/** カテゴリ内で次に使う表示順（末尾＝登録順の自動採番） */
export function nextOrderInCategory(
  routines: Routine[],
  category: Category,
  excludeRoutineId?: string
): number {
  const relevant = routines.filter(
    (r) => r.category === category && r.id !== excludeRoutineId
  )
  if (relevant.length === 0) return 1
  return Math.max(...relevant.map((r) => r.order), 0) + 1
}

/** シートの order 順（同順位は ID） */
export function compareBySheetOrder(a: Routine, b: Routine): number {
  return a.order - b.order || a.id.localeCompare(b.id)
}

/** 目安時間が早い順。未設定は後ろ、同条件は表示順 */
export function compareByEstimatedTime(a: Routine, b: Routine): number {
  const ma = estimatedTimeToMinutes(a.estimatedTime)
  const mb = estimatedTimeToMinutes(b.estimatedTime)
  if (ma !== null && mb !== null && ma !== mb) return ma - mb
  if (ma === null && mb !== null) return 1
  if (ma !== null && mb === null) return -1
  return compareBySheetOrder(a, b)
}

export type RoutineListFilter = "all" | Category

/** 設定画面一覧用：絞り込み＋並び */
export function buildRoutineSections(
  routines: Routine[],
  filter: RoutineListFilter,
  sort: "sheet" | "time"
): { category: Category; items: Routine[] }[] {
  const cats: Category[] = filter === "all" ? [...ROUTINE_CATEGORIES] : [filter]
  const cmp = sort === "time" ? compareByEstimatedTime : compareBySheetOrder
  return cats
    .map((category) => ({
      category,
      items: [...routines.filter((r) => r.category === category)].sort(cmp),
    }))
    .filter((s) => s.items.length > 0)
}
