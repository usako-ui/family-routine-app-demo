"use client"

import { useEffect } from "react"
import { AlertCircle, CheckCircle2, X } from "lucide-react"

type AppToastProps = {
  message: string | null
  onClose: () => void
  variant?: "success" | "error"
}

export function AppToast({ message, onClose, variant = "success" }: AppToastProps) {
  useEffect(() => {
    if (!message) return
    const t = window.setTimeout(onClose, variant === "error" ? 4500 : 3200)
    return () => window.clearTimeout(t)
  }, [message, onClose, variant])

  if (!message) return null

  const isError = variant === "error"

  return (
    <div
      role={isError ? "alert" : "status"}
      aria-live={isError ? "assertive" : "polite"}
      aria-atomic="true"
      className={`fixed bottom-5 left-1/2 z-[100] flex w-[min(100%,18rem)] -translate-x-1/2 items-center gap-2.5 rounded-xl border px-3.5 py-2.5 shadow-lg sm:w-auto sm:max-w-[20rem] ${
        isError
          ? "border-rose-300 bg-rose-50 text-rose-950"
          : "border-emerald-300 bg-emerald-50 text-emerald-950"
      }`}
    >
      {isError ? (
        <AlertCircle className="h-5 w-5 shrink-0 text-rose-600" aria-hidden />
      ) : (
        <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" aria-hidden />
      )}
      <p className={`min-w-0 flex-1 text-sm font-semibold leading-snug ${isError ? "text-rose-900" : "text-gray-900"}`}>
        {message}
      </p>
      <button
        type="button"
        onClick={onClose}
        className={`shrink-0 rounded-lg p-1 transition-colors ${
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
