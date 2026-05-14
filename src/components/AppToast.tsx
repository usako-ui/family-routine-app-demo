"use client"

import { useEffect } from "react"
import { AlertCircle, CheckCircle2, X } from "lucide-react"

type AppToastProps = {
  message: string | null
  onClose: () => void
  variant?: "success" | "error"
}

// 保存結果を短い見出し＋本文で表示（依存ライブラリなし）
export function AppToast({ message, onClose, variant = "success" }: AppToastProps) {
  useEffect(() => {
    if (!message) return
    const t = window.setTimeout(onClose, variant === "error" ? 5000 : 3800)
    return () => window.clearTimeout(t)
  }, [message, onClose, variant])

  if (!message) return null

  const isError = variant === "error"
  const headline = isError ? "エラー" : "完了"

  return (
    <div
      role={isError ? "alert" : "status"}
      aria-live={isError ? "assertive" : "polite"}
      aria-atomic="true"
      className={`fixed bottom-5 left-1/2 z-[100] flex w-[min(100%,22rem)] -translate-x-1/2 items-start gap-3 rounded-2xl border-2 px-4 py-3.5 shadow-xl sm:w-auto sm:min-w-[300px] ${
        isError
          ? "border-rose-400 bg-rose-50 text-rose-950 ring-2 ring-rose-200/80"
          : "border-emerald-400 bg-emerald-50 text-emerald-950 ring-2 ring-emerald-200/80"
      }`}
    >
      {isError ? (
        <AlertCircle className="mt-0.5 h-6 w-6 shrink-0 text-rose-600" aria-hidden />
      ) : (
        <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-emerald-600" aria-hidden />
      )}
      <div className="min-w-0 flex-1">
        <p
          className={`text-xs font-bold ${isError ? "text-rose-700" : "text-emerald-800"}`}
        >
          {headline}
        </p>
        <p className={`mt-1 text-sm font-semibold leading-snug ${isError ? "text-rose-900" : "text-gray-900"}`}>
          {message}
        </p>
      </div>
      <button
        type="button"
        onClick={onClose}
        className={`shrink-0 rounded-lg p-1.5 transition-colors ${
          isError
            ? "text-rose-500 hover:bg-rose-100 hover:text-rose-800"
            : "text-emerald-600 hover:bg-emerald-100/80 hover:text-emerald-900"
        }`}
        aria-label="閉じる"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  )
}
