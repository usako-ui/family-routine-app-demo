"use client"

import { useEffect, useState } from "react"
import { Loader2 } from "lucide-react"
import type { MemoEntry } from "@/types/routine"

type Props = {
  targetType: "schedule" | "event"
  targetId: string
  date: string
}

export function MemoPreview({ targetType, targetId, date }: Props) {
  const [content, setContent] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (!targetId || !date) {
      setContent(null)
      return
    }

    let cancelled = false
    setLoading(true)

    const load = async () => {
      try {
        const res = await fetch(
          `/api/memo?targetType=${encodeURIComponent(targetType)}&targetId=${encodeURIComponent(targetId)}&date=${encodeURIComponent(date)}`
        )
        const data = (await res.json()) as MemoEntry[]
        if (!cancelled) {
          setContent(data[0]?.content?.trim() ?? "")
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    void load()
    return () => {
      cancelled = true
    }
  }, [targetType, targetId, date])

  if (!targetId || !date) return null

  if (loading) {
    return (
      <div className="flex items-center gap-2 py-2 text-xs text-gray-400">
        <Loader2 size={14} className="animate-spin text-indigo-400" />
        メモを読み込み中…
      </div>
    )
  }

  if (!content) {
    return (
      <p className="rounded-xl border border-dashed border-gray-200 bg-gray-50/80 px-3 py-3 text-xs text-gray-400">
        詳細メモはまだありません
      </p>
    )
  }

  return (
    <div className="rounded-xl border border-gray-100 bg-gray-50 px-3 py-3">
      <p className="whitespace-pre-wrap text-sm leading-relaxed text-gray-700">
        {content}
      </p>
    </div>
  )
}
