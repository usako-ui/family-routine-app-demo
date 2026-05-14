/**
 * メンバー設定カラー（スプレッドシートの color 文字列と一致させる）
 * ピンク・ネイビー寄り・青・緑・パープル系を中心にした10色
 */
export const MEMBER_ACCENT_IDS = [
  "rose",
  "pink",
  "fuchsia",
  "slate",
  "sky",
  "blue",
  "indigo",
  "emerald",
  "teal",
  "violet",
] as const

export type MemberAccentId = (typeof MEMBER_ACCENT_IDS)[number]

function isMemberAccentId(v: string): v is MemberAccentId {
  return (MEMBER_ACCENT_IDS as readonly string[]).includes(v)
}

/**
 * 設定フォームの値用。10色以外（旧 amber 等）は近い色へ寄せる
 */
export function coerceMemberAccentForForm(raw: string | undefined): MemberAccentId {
  const s = String(raw ?? "").trim()
  if (isMemberAccentId(s)) return s
  if (s === "amber") return "pink"
  return "indigo"
}

/** メンバー切替チップ（選択時・子どもホームと同系統のソリッド） */
export const MEMBER_CHIP_500: Record<string, string> = {
  rose: "bg-rose-500",
  pink: "bg-pink-500",
  fuchsia: "bg-fuchsia-500",
  slate: "bg-slate-600",
  sky: "bg-sky-500",
  blue: "bg-blue-500",
  indigo: "bg-indigo-500",
  emerald: "bg-emerald-500",
  teal: "bg-teal-500",
  violet: "bg-violet-500",
  // 旧
  amber: "bg-amber-500",
}

export const MEMBER_CHIP_400: Record<string, string> = {
  rose: "bg-rose-400",
  pink: "bg-pink-400",
  fuchsia: "bg-fuchsia-400",
  slate: "bg-slate-500",
  sky: "bg-sky-400",
  blue: "bg-blue-400",
  indigo: "bg-indigo-400",
  emerald: "bg-emerald-400",
  teal: "bg-teal-400",
  violet: "bg-violet-400",
  amber: "bg-amber-400",
}

/** 週間カレンダー等の強い帯 */
export const MEMBER_CHIP_600: Record<string, string> = {
  rose: "bg-rose-600",
  pink: "bg-pink-600",
  fuchsia: "bg-fuchsia-600",
  slate: "bg-slate-700",
  sky: "bg-sky-600",
  blue: "bg-blue-600",
  indigo: "bg-indigo-600",
  emerald: "bg-emerald-600",
  teal: "bg-teal-600",
  violet: "bg-violet-600",
  amber: "bg-amber-600",
}

/** テキストラベル用 */
export const MEMBER_TEXT_500: Record<string, string> = {
  rose: "text-rose-500",
  pink: "text-pink-500",
  fuchsia: "text-fuchsia-600",
  slate: "text-slate-600",
  sky: "text-sky-600",
  blue: "text-blue-600",
  indigo: "text-indigo-600",
  emerald: "text-emerald-600",
  teal: "text-teal-600",
  violet: "text-violet-600",
  amber: "text-amber-600",
}

/** 設定画面のカラー選択リング */
export const MEMBER_RING: Record<string, string> = {
  rose: "ring-rose-400",
  pink: "ring-pink-400",
  fuchsia: "ring-fuchsia-400",
  slate: "ring-slate-500",
  sky: "ring-sky-400",
  blue: "ring-blue-400",
  indigo: "ring-indigo-400",
  emerald: "ring-emerald-400",
  teal: "ring-teal-400",
  violet: "ring-violet-400",
  amber: "ring-amber-400",
}

/**
 * ルーティンカード左のアイコン枠（角丸スクエア）用の淡色ペア
 * 今日のルーティン・大人のタスクで共通
 */
export const MEMBER_ICON_SOFT_BG: Record<string, string> = {
  rose: "bg-rose-100",
  pink: "bg-pink-100",
  fuchsia: "bg-fuchsia-100",
  slate: "bg-slate-100",
  sky: "bg-sky-100",
  blue: "bg-blue-100",
  indigo: "bg-indigo-100",
  emerald: "bg-emerald-100",
  teal: "bg-teal-100",
  violet: "bg-violet-100",
  amber: "bg-amber-100",
}

export const MEMBER_ICON_SOFT_FG: Record<string, string> = {
  rose: "text-rose-600",
  pink: "text-pink-600",
  fuchsia: "text-fuchsia-600",
  slate: "text-slate-700",
  sky: "text-sky-600",
  blue: "text-blue-600",
  indigo: "text-indigo-600",
  emerald: "text-emerald-600",
  teal: "text-teal-600",
  violet: "text-violet-600",
  amber: "text-amber-600",
}

export function getMemberIconSoftClasses(colorKey: string | undefined): { bg: string; fg: string } {
  const raw = String(colorKey ?? "").trim()
  const bg = MEMBER_ICON_SOFT_BG[raw]
  const fg = MEMBER_ICON_SOFT_FG[raw]
  if (bg && fg) return { bg, fg }
  const k = isMemberAccentId(raw) ? raw : "indigo"
  return {
    bg: MEMBER_ICON_SOFT_BG[k] ?? "bg-slate-100",
    fg: MEMBER_ICON_SOFT_FG[k] ?? "text-slate-600",
  }
}

/** 月の行事・週間のセル用左ライン（メンバー同定） */
const MEMBER_CALENDAR_LEFT: Record<MemberAccentId, string> = {
  rose: "border-l-rose-500",
  pink: "border-l-pink-500",
  fuchsia: "border-l-fuchsia-600",
  slate: "border-l-slate-600",
  sky: "border-l-sky-500",
  blue: "border-l-blue-600",
  indigo: "border-l-indigo-600",
  emerald: "border-l-emerald-600",
  teal: "border-l-teal-600",
  violet: "border-l-violet-600",
}

/**
 * カレンダー上のメンバー付きセル用クラス（淡色＋左アクセント）。
 * sky と violet が薄色だけだと近く見えるため、スカイ系はシアン寄り・バイオレット系は紫寄りに寄せて区別しやすくする。
 */
export function getMemberCalendarCellClasses(colorKey: string | undefined): string {
  const raw = String(colorKey ?? "").trim()
  const k: MemberAccentId = isMemberAccentId(raw) ? raw : coerceMemberAccentForForm(raw)

  if (k === "sky") {
    return "border border-gray-200/90 border-l-[3px] border-l-cyan-600 bg-cyan-50 text-cyan-950"
  }
  if (k === "violet") {
    return "border border-gray-200/90 border-l-[3px] border-l-purple-600 bg-purple-50 text-purple-950"
  }

  const { bg, fg } = getMemberIconSoftClasses(k)
  const left = MEMBER_CALENDAR_LEFT[k] ?? "border-l-indigo-600"
  return `${bg} ${fg} border border-gray-200/90 border-l-[3px] ${left}`
}

/** 設定フォームのスウォッチ一覧（表示順） */
export const MEMBER_COLOR_OPTIONS: readonly MemberAccentId[] = MEMBER_ACCENT_IDS

/** ラベル（設定画面用・短く） */
export const MEMBER_COLOR_LABEL: Record<MemberAccentId, string> = {
  rose: "ローズ",
  pink: "ピンク",
  fuchsia: "フクシア",
  slate: "ネイビー",
  sky: "スカイ",
  blue: "ブルー",
  indigo: "インディゴ",
  emerald: "エメラルド",
  teal: "ティール",
  violet: "バイオレット",
}
