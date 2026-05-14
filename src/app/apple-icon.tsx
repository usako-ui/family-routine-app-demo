import { ImageResponse } from "next/og"
import {
  BRANDING_FILE_NAMES,
  brandingAbsolutePath,
} from "@/lib/brandingPaths"
import { isDemoDeploy } from "@/lib/isDemoDeploy"
import { readBrandingPngIfExists } from "@/lib/readBrandingPng"

// 実運用: public/branding/apple-touch-icon.png があればそれを返す（なければ生成画像）
export const runtime = "nodejs"
export const size = { width: 180, height: 180 }
export const contentType = "image/png"

export default async function AppleIcon() {
  const demo = isDemoDeploy()
  if (!demo) {
    const buf = await readBrandingPngIfExists(
      brandingAbsolutePath(BRANDING_FILE_NAMES.appleTouch)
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
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          background: demo
            ? "linear-gradient(160deg,#94a3b8,#475569)"
            : "linear-gradient(160deg,#3d5277,#1F2A44)",
          color: "#fff",
          fontFamily:
            'ui-rounded, "Hiragino Sans", "Hiragino Kaku Gothic ProN", system-ui, sans-serif',
        }}
      >
        <div
          style={{
            fontSize: demo ? 52 : 40,
            fontWeight: 800,
            letterSpacing: -1,
            lineHeight: 1,
          }}
        >
          {demo ? "D" : "F"}
        </div>
        <div
          style={{
            fontSize: demo ? 20 : 17,
            fontWeight: 600,
            marginTop: 12,
            opacity: 0.92,
          }}
        >
          {demo ? "Demo" : "Routine"}
        </div>
      </div>
    ),
    { ...size }
  )
}
