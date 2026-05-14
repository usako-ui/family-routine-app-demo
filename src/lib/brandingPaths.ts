import path from "node:path"

/** 実運用向けブランド画像（自作アイコン）を置くディレクトリ: public/branding/ */
export const BRANDING_RELATIVE_DIR = "public/branding"

export const BRANDING_FILE_NAMES = {
  /** タブ用ファビコン推奨 32×32 px */
  favicon32: "icon-32.png",
  /** iOS ホーム画面など 推奨 180×180 px */
  appleTouch: "apple-touch-icon.png",
  /** PWA 用（任意）192×192 px */
  icon192: "icon-192.png",
  /** PWA 用（任意）512×512 px */
  icon512: "icon-512.png",
} as const

export function brandingAbsolutePath(fileName: string): string {
  return path.join(process.cwd(), BRANDING_RELATIVE_DIR, fileName)
}
