"use client"

import { useEffect, useState } from "react"
import { ExternalLink, FileText, Loader2 } from "lucide-react"
import {
  driveEmbedPreviewUrl,
  driveImagePreviewUrl,
  isImageMime,
  isPdfMime,
} from "@/lib/attachmentPreview"

type AttachmentMeta = {
  url?: string
  name?: string
  mimeType?: string
}

type Props = {
  fileId?: string
  fileName?: string
  variant?: "default" | "embedded"
}

export function AttachmentPreview({ fileId, fileName, variant = "default" }: Props) {
  const [meta, setMeta] = useState<AttachmentMeta | null>(null)
  const [loading, setLoading] = useState(false)
  const [imageError, setImageError] = useState(false)

  useEffect(() => {
    if (!fileId) {
      setMeta(null)
      setImageError(false)
      return
    }

    let cancelled = false
    setLoading(true)
    setImageError(false)

    const load = async () => {
      try {
        const res = await fetch(
          `/api/attachment?fileId=${encodeURIComponent(fileId)}`
        )
        const data = (await res.json()) as AttachmentMeta
        if (!cancelled) setMeta(data)
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    void load()
    return () => {
      cancelled = true
    }
  }, [fileId])

  if (!fileId) return null

  if (loading) {
    return (
      <div className="flex items-center gap-2 py-3 text-xs text-gray-400">
        <Loader2 size={14} className="animate-spin text-indigo-400" />
        添付を読み込み中…
      </div>
    )
  }

  const mime = meta?.mimeType ?? ""
  const name = fileName ?? meta?.name ?? "添付ファイル"
  const openUrl = meta?.url ?? driveEmbedPreviewUrl(fileId)
  const showImage = isImageMime(mime) && !imageError
  const showPdf = isPdfMime(mime, name)
  const isEmbedded = variant === "embedded"

  const imageClass = isEmbedded
    ? "max-h-[min(28dvh,200px)] w-full object-contain sm:max-h-[min(32dvh,240px)] lg:max-h-[min(36dvh,300px)]"
    : "max-h-56 w-full object-contain"

  const iframeClass = isEmbedded
    ? "h-[min(28dvh,200px)] w-full sm:h-[min(32dvh,240px)] md:h-full md:min-h-[140px] md:max-h-none lg:min-h-[160px]"
    : "h-56 w-full"

  return (
    <div className={`space-y-2 ${isEmbedded ? "flex h-full min-h-0 flex-col" : ""}`}>
      {showImage && (
        <a
          href={openUrl}
          target="_blank"
          rel="noopener noreferrer"
          className={`block overflow-hidden rounded-xl border border-gray-100 bg-gray-50 ${isEmbedded ? "min-h-0 flex-1" : ""}`}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={driveImagePreviewUrl(fileId)}
            alt={name}
            className={imageClass}
            onError={() => setImageError(true)}
          />
        </a>
      )}

      {showPdf && (
        <div
          className={`overflow-hidden rounded-xl border border-gray-100 bg-gray-50 ${isEmbedded ? "min-h-0 flex-1" : ""}`}
        >
          <iframe title={name} src={driveEmbedPreviewUrl(fileId)} className={iframeClass} />
        </div>
      )}

      {!showImage && !showPdf && (
        <div className="flex items-center gap-2 rounded-xl border border-gray-100 bg-gray-50 px-3 py-3">
          <FileText size={18} className="shrink-0 text-indigo-400" />
          <span className="min-w-0 flex-1 truncate text-sm text-gray-700">{name}</span>
        </div>
      )}

      <a
        href={openUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-1 text-xs text-indigo-500 hover:underline"
      >
        <ExternalLink size={12} />
        ブラウザで開く
      </a>
    </div>
  )
}
