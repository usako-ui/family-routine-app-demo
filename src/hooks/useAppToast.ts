"use client"

import { useCallback, useState } from "react"

export type ToastState = {
  message: string
  variant: "success" | "error"
} | null

export function useAppToast() {
  const [toast, setToast] = useState<ToastState>(null)

  const dismissToast = useCallback(() => setToast(null), [])

  const showToast = useCallback(
    (message: string, variant: "success" | "error" = "success") => {
      setToast({ message, variant })
    },
    []
  )

  return { toast, dismissToast, showToast }
}
