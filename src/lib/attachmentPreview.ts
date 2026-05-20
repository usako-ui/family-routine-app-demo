/** Google Drive 上のファイルをアプリ内プレビュー用 URL に変換 */
export function driveImagePreviewUrl(fileId: string): string {
  return `https://drive.google.com/uc?export=view&id=${encodeURIComponent(fileId)}`
}

export function driveEmbedPreviewUrl(fileId: string): string {
  return `https://drive.google.com/file/d/${encodeURIComponent(fileId)}/preview`
}

export function isImageMime(mimeType: string): boolean {
  return mimeType.startsWith("image/")
}

export function isPdfMime(mimeType: string, fileName?: string): boolean {
  if (mimeType === "application/pdf") return true
  if (fileName?.toLowerCase().endsWith(".pdf")) return true
  return false
}
