/**
 * public/branding/icon.png（または既存の public/icon .png）から
 * タブ用・PWA・Apple タッチ用の PNG を生成する。
 * 使い方: npm run branding:icons
 */
import fs from "node:fs"
import path from "node:path"
import sharp from "sharp"

const root = process.cwd()
const brandingDir = path.join(root, "public", "branding")
const publicDir = path.join(root, "public")

function findSourceImage() {
  const preferred = path.join(brandingDir, "icon.png")
  if (fs.existsSync(preferred)) return preferred

  const spaced = path.join(publicDir, "icon .png")
  if (fs.existsSync(spaced)) return spaced

  throw new Error(
    "元画像が見つかりません。public/branding/icon.png を置くか、既存の public/icon .png を確認してください。"
  )
}

/** 正方形へ cover（中央トリミング） */
async function writeSquare(input, outPath, size) {
  await sharp(input)
    .resize(size, size, { fit: "cover", position: "centre" })
    .png({ compressionLevel: 9 })
    .toFile(outPath)
}

async function main() {
  fs.mkdirSync(brandingDir, { recursive: true })
  const src = findSourceImage()
  console.log("入力:", path.relative(root, src))

  // 正規のソース名へコピー（別名から読んだ場合）
  const canonical = path.join(brandingDir, "icon.png")
  if (path.resolve(src) !== path.resolve(canonical)) {
    await fs.promises.copyFile(src, canonical)
    console.log("コピー:", path.relative(root, canonical))
  }

  const outputs = [
    ["icon-32.png", 32],
    ["apple-touch-icon.png", 180],
    ["icon-192.png", 192],
    ["icon-512.png", 512],
  ]

  for (const [name, px] of outputs) {
    const out = path.join(brandingDir, name)
    await writeSquare(canonical, out, px)
    console.log("生成:", path.relative(root, out), `${px}×${px}`)
  }

  console.log("完了")
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
