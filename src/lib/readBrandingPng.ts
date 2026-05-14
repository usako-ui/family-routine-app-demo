import { readFile } from "node:fs/promises"

/** 指定パスの PNG があれば読み込み、なければ null */
export async function readBrandingPngIfExists(absPath: string): Promise<Buffer | null> {
  try {
    return await readFile(absPath)
  } catch {
    return null
  }
}
