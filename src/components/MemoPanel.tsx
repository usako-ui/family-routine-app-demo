"use client"

import { useEffect, useState } from "react"
import { StickyNote, X } from "lucide-react"
import { AppToast } from "@/components/AppToast"
import { useAppToast } from "@/hooks/useAppToast"
import { TOAST } from "@/lib/toastMessages"
import type { MemoEntry } from "@/types/routine"

type Props = {
  targetType: "today" | "schedule" | "event"
  targetId: string
  date: string
  isOpen: boolean
  onClose: () => void
}

export function MemoPanel({
  targetType,
  targetId,
  date,
  isOpen,
  onClose,
}: Props) {
  const [content, setContent] = useState("")
  const [saved, setSaved] = useState(false)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const { toast, showToast, dismissToast } = useAppToast()

  useEffect(() => {
    if (!isOpen) return

    let cancelled = false
    setLoading(true)

    const load = async () => {
      try {
        const res = await fetch(
          `/api/memo?targetType=${encodeURIComponent(targetType)}&targetId=${encodeURIComponent(targetId)}&date=${encodeURIComponent(date)}`
        )
        const data = (await res.json()) as MemoEntry[]
        if (!cancelled) {
          setContent(data[0]?.content ?? "")
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    void load()
    return () => {
      cancelled = true
    }
  }, [isOpen, targetType, targetId, date])

  const handleSave = async (nextContent: string) => {
    setSaving(true)
    try {
      const res = await fetch("/api/memo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetType,
          targetId,
          date,
          content: nextContent,
        }),
      })
      const data = (await res.json().catch(() => ({}))) as { error?: string }
      if (!res.ok) {
        showToast(TOAST.saveFailed, "error")
        return
      }

      setContent(nextContent)
      setSaved(true)
      window.setTimeout(() => setSaved(false), 2000)
      showToast(nextContent.trim() === "" ? TOAST.memoDeleted : TOAST.memoSaved)
    } catch {
      showToast(TOAST.saveFailed, "error")
    } finally {
      setSaving(false)
    }
  }

  return (
    <aside
      className={`fixed right-0 top-0 z-40 flex h-full w-80 flex-col border-l border-gray-100 bg-white shadow-2xl transition-transform duration-300 ${
        isOpen ? "translate-x-0" : "translate-x-full"
      }`}
      aria-hidden={!isOpen}
    >
      <header className="flex items-center justify-between border-b border-gray-100 px-4 py-3">
        <div className="flex items-center gap-2 text-[#1F2A44]">
          <StickyNote className="h-5 w-5 text-indigo-400" strokeWidth={1.5} />
          <h2 className="text-sm font-semibold">メモ</h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg p-1 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-600"
          aria-label="閉じる"
        >
          <X className="h-5 w-5" />
        </button>
      </header>

      <div className="flex flex-1 flex-col p-4">
        <textarea
          className="h-64 w-full resize-none rounded-xl border border-gray-200 p-3 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-200"
          placeholder="メモを入力..."
          value={content}
          disabled={loading}
          onChange={(e) => setContent(e.target.value)}
        />

        <button
          type="button"
          onClick={() => void handleSave(content)}
          disabled={loading || saving}
          className={`mt-3 w-full rounded-xl py-2.5 text-sm font-medium text-white transition-colors ${
            saved ? "bg-emerald-500" : "bg-[#1F2A44]"
          }`}
        >
          {saving ? "保存中…" : saved ? "保存しました ✓" : "保存"}
        </button>

        {content.trim() !== "" && (
          <button
            type="button"
            onClick={() => void handleSave("")}
            disabled={loading || saving}
            className="mt-2 text-xs text-red-400 hover:text-red-500 disabled:opacity-50"
          >
            メモを削除
          </button>
        )}
      </div>

      <AppToast
        message={toast?.message ?? null}
        variant={toast?.variant ?? "success"}
        onClose={dismissToast}
      />
    </aside>
  )
}
