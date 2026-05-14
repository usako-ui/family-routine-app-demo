import { existsSync } from "node:fs"
import type { MetadataRoute } from "next"
import {
  BRANDING_FILE_NAMES,
  brandingAbsolutePath,
} from "@/lib/brandingPaths"
import { isDemoDeploy } from "@/lib/isDemoDeploy"

/**
 * Web App Manifest
 * - デモ（NEXT_PUBLIC_MODE=demo）: ブラウザ表示のみ。
 * - 実運用: standalone。192/512 は public/branding にファイルがあるときだけ列挙。
 */
export default function manifest(): MetadataRoute.Manifest {
  const demo = isDemoDeploy()

  const base = {
    name: demo ? "FamilyRoutine（デモ）" : "FamilyRoutine",
    short_name: demo ? "Routine デモ" : "Routine",
    description: demo
      ? "家族向けルーティン管理（デモ）"
      : "家族向けルーティン管理 FamilyRoutine",
    start_url: "/",
    background_color: "#f8fafc",
    theme_color: demo ? "#64748b" : "#1F2A44",
  } as const

  if (demo) {
    return {
      ...base,
      display: "browser",
    }
  }

  const icons: MetadataRoute.Manifest["icons"] = [
    {
      src: "/icon",
      sizes: "32x32",
      type: "image/png",
    },
    {
      src: "/apple-icon",
      sizes: "180x180",
      type: "image/png",
      purpose: "any",
    },
  ]

  if (existsSync(brandingAbsolutePath(BRANDING_FILE_NAMES.icon192))) {
    icons.push({
      src: `/branding/${BRANDING_FILE_NAMES.icon192}`,
      sizes: "192x192",
      type: "image/png",
      purpose: "any",
    })
  }
  if (existsSync(brandingAbsolutePath(BRANDING_FILE_NAMES.icon512))) {
    icons.push({
      src: `/branding/${BRANDING_FILE_NAMES.icon512}`,
      sizes: "512x512",
      type: "image/png",
      purpose: "any",
    })
  }

  return {
    ...base,
    display: "standalone",
    scope: "/",
    icons,
  }
}
