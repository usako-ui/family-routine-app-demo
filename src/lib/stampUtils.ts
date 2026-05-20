import { STAMP_ICONS } from "@/lib/stampIcons"
import type { Category, StampEntry } from "@/types/routine"

/** スタンプアイコン色（10色） */
export const STAMP_COLORS = [
  "text-rose-400",
  "text-amber-400",
  "text-yellow-400",
  "text-green-400",
  "text-teal-400",
  "text-sky-400",
  "text-blue-400",
  "text-indigo-400",
  "text-violet-400",
  "text-pink-400",
] as const

export const STAMP_BG_COLORS = [
  "bg-rose-50",
  "bg-amber-50",
  "bg-yellow-50",
  "bg-green-50",
  "bg-teal-50",
  "bg-sky-50",
  "bg-blue-50",
  "bg-indigo-50",
  "bg-violet-50",
  "bg-pink-50",
] as const

/** 自動補完用のカテゴリ別デフォルト（API 未保存時の表示） */
export const STAMP_FALLBACK_BY_CATEGORY: Record<
  Category,
  Pick<StampEntry, "iconName" | "color">
> = {
  朝: { iconName: "Sun", color: "text-amber-500" },
  帰宅後: { iconName: "Sparkles", color: "text-violet-500" },
  その他: { iconName: "Trophy", color: "text-teal-500" },
}

const STAMP_SURFACE_MAP: Record<string, string> = {
  "text-rose-400": "bg-rose-100 ring-rose-300/70",
  "text-amber-400": "bg-amber-100 ring-amber-300/70",
  "text-amber-500": "bg-amber-100 ring-amber-300/70",
  "text-yellow-400": "bg-yellow-100 ring-yellow-300/70",
  "text-green-400": "bg-green-100 ring-green-300/70",
  "text-teal-400": "bg-teal-100 ring-teal-300/70",
  "text-teal-500": "bg-teal-100 ring-teal-300/70",
  "text-sky-400": "bg-sky-100 ring-sky-300/70",
  "text-blue-400": "bg-blue-100 ring-blue-300/70",
  "text-indigo-400": "bg-indigo-100 ring-indigo-300/70",
  "text-violet-400": "bg-violet-100 ring-violet-300/70",
  "text-violet-500": "bg-violet-100 ring-violet-300/70",
  "text-pink-400": "bg-pink-100 ring-pink-300/70",
}

export function stampSurfaceClass(color: string): string {
  return STAMP_SURFACE_MAP[color] ?? "bg-amber-100 ring-amber-300/70"
}

/** モーダル・自動補完で使うランダムなアイコン＋色 */
export function pickRandomStampAppearance(): Pick<StampEntry, "iconName" | "color"> {
  const icon = STAMP_ICONS[Math.floor(Math.random() * STAMP_ICONS.length)]
  const ci = Math.floor(Math.random() * STAMP_COLORS.length)
  return { iconName: icon.name, color: STAMP_COLORS[ci] }
}

export function stampBgClass(colorClass: string): string {
  const i = STAMP_COLORS.indexOf(colorClass as (typeof STAMP_COLORS)[number])
  return i >= 0 ? STAMP_BG_COLORS[i] : "bg-amber-50"
}

/** スタンプ枠の短いラベル */
export const STAMP_SLOT_LABEL: Record<Category, string> = {
  朝: "朝",
  帰宅後: "帰宅後",
  その他: "その他",
}
