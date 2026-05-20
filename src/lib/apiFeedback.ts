/** API レスポンスから短いエラーメッセージを取り出す（長い詳細は省略） */
export async function parseApiErrorMessage(
  res: Response,
  fallback: string
): Promise<string> {
  try {
    const data = (await res.json()) as { error?: unknown }
    const err = data?.error != null ? String(data.error).trim() : ""
    if (err && err.length <= 20) return err
  } catch {
    // 本文が JSON でない場合は fallback
  }
  return fallback
}
