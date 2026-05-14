import { ImageResponse } from "next/og"
import {
  BRANDING_FILE_NAMES,
  brandingAbsolutePath,
} from "@/lib/brandingPaths"
import { isDemoDeploy } from "@/lib/isDemoDeploy"
import { readBrandingPngIfExists } from "@/lib/readBrandingPng"

// 実運用: public/branding/icon-32.png があればそれを返す（なければ生成画像）
export const runtime = "nodejs"
export const size = { width: 32, height: 32 }
export const contentType = "image/png"

export default async function Icon() {
  const demo = isDemoDeploy()
  if (!demo) {
    const buf = await readBrandingPngIfExists(
      brandingAbsolutePath(BRANDING_FILE_NAMES.favicon32)
    )
    if (buf) {
      return new Response(new Uint8Array(buf), {
        headers: {
          "Content-Type": "image/png",
          "Cache-Control": "public, max-age=86400",
        },
      })
    }
  }

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: demo
            ? "linear-gradient(145deg,#94a3b8,#64748b)"
            : "linear-gradient(145deg,#2d3d5c,#1F2A44)",
          color: "#fff",
          fontSize: demo ? 16 : 14,
          fontWeight: 700,
          fontFamily:
            'ui-rounded, "Hiragino Sans", "Hiragino Kaku Gothic ProN", system-ui, sans-serif',
        }}
      >
        {demo ? "D" : "F"}
      </div>
    ),
    { ...size }
  )
}
