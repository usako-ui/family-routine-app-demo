"use client"

import { useEffect, useState } from "react"
import { Loader2, Paperclip, X } from "lucide-react"
import { AppToast } from "@/components/AppToast"
import { useAppToast } from "@/hooks/useAppToast"
import { TOAST } from "@/lib/toastMessages"

type Props = {
  targetType: "schedule" | "event" | "memo"
  targetId: string
  memoTargetType?: "schedule" | "event"
  memoDate?: string
  attachmentId?: string
  attachmentName?: string
  onUpdate: (fileId: string, fileName: string) => void
  onDelete: () => void
}

type AttachmentUrlResponse = {
  url?: string
  name?: string
  mimeType?: string
  error?: string
}

type UploadResponse = {
  success?: boolean
  fileId?: string
  fileName?: string
  error?: string
}

export function AttachmentButton({
  targetType,
  targetId,
  memoTargetType,
  memoDate,
  attachmentId,
  attachmentName,
  onUpdate,
  onDelete,
}: Props) {
  const [uploading, setUploading] = useState(false)
  const [url, setUrl] = useState("")
  const { toast, showToast, dismissToast } = useAppToast()

  useEffect(() => {
    if (!attachmentId) {
      setUrl("")
      return
    }

    let cancelled = false

    const load = async () => {
      const res = await fetch(
        `/api/attachment?fileId=${encodeURIComponent(attachmentId)}`
      )
      const data = (await res.json()) as AttachmentUrlResponse
      if (!cancelled && data.url) {
        setUrl(data.url)
      }
    }

    void load()
    return () => {
      cancelled = true
    }
  }, [attachmentId])

  const handleUpload = async (file: File) => {
    setUploading(true)
    try {
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader()
        reader.onload = () => {
          const result = reader.result
          if (typeof result !== "string") {
            reject(new Error("invalid file data"))
            return
          }
          resolve(result.split(",")[1] ?? "")
        }
        reader.onerror = () => reject(reader.error)
        reader.readAsDataURL(file)
      })

      const res = await fetch("/api/attachment", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          base64,
          mimeType: file.type,
          fileName: file.name,
          targetType,
          targetId,
          ...(targetType === "memo" && memoTargetType && memoDate
            ? { memoTargetType, memoDate }
            : {}),
        }),
      })
      const data = (await res.json()) as UploadResponse
      if (res.ok && data.success && data.fileId && data.fileName) {
        onUpdate(data.fileId, data.fileName)
        showToast(TOAST.attachmentSaved)
      } else {
        showToast(TOAST.saveFailed, "error")
      }
    } catch {
      showToast(TOAST.saveFailed, "error")
    } finally {
      setUploading(false)
    }
  }

  const handleDelete = async () => {
    if (!attachmentId) return

    try {
      const res = await fetch("/api/attachment", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fileId: attachmentId,
          targetType,
          targetId,
          ...(targetType === "memo" && memoTargetType && memoDate
            ? { memoTargetType, memoDate }
            : {}),
        }),
      })
      if (res.ok) {
        setUrl("")
        onDelete()
        showToast(TOAST.attachmentDeleted)
      } else {
        showToast(TOAST.deleteFailed, "error")
      }
    } catch {
      showToast(TOAST.deleteFailed, "error")
    }
  }

  const toastNode = (
    <AppToast
      message={toast?.message ?? null}
      variant={toast?.variant ?? "success"}
      onClose={dismissToast}
    />
  )

  if (uploading) {
    return (
      <>
        <Loader2 size={14} className="animate-spin text-indigo-400" />
        {toastNode}
      </>
    )
  }

  if (attachmentId && attachmentName) {
    return (
      <>
      <div className="flex items-center gap-1.5">
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-1 text-xs text-indigo-500 hover:underline"
        >
          <Paperclip size={14} />
          {attachmentName}
        </a>
        <button
          type="button"
          onClick={() => void handleDelete()}
          className="text-red-300 hover:text-red-500"
          aria-label="添付を削除"
        >
          <X size={12} />
        </button>
      </div>
      {toastNode}
      </>
    )
  }

  return (
    <>
      <label className="flex cursor-pointer items-center gap-1.5 text-xs text-gray-400 transition-colors hover:text-indigo-500">
        <Paperclip size={14} />
        PDF・画像
        <input
          type="file"
          accept=".pdf,image/*"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0]
            if (file) void handleUpload(file)
            e.target.value = ""
          }}
        />
      </label>
      {toastNode}
    </>
  )
}
