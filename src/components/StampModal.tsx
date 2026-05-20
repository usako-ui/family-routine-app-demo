"use client"

import { useEffect, useMemo, useRef } from "react"
import { STAMP_ICONS } from "@/lib/stampIcons"
import { ROUTINE_CATEGORY_LABEL } from "@/lib/routineOrder"
import { stampBgClass, STAMP_COLORS } from "@/lib/stampUtils"
import type { Category } from "@/types/routine"

type Props = {
  isOpen: boolean
  category: Category
  memberId: string
  memberName: string
  /** 日本時間の暦日（formatYmdJapan） */
  date: string
  onClose: () => void
  onSaved?: () => void
}

export function StampModal({
  isOpen,
  category,
  memberId,
  memberName,
  date,
  onClose,
  onSaved,
}: Props) {
  const stampIndex = useMemo(
    () => Math.floor(Math.random() * STAMP_ICONS.length),
    [isOpen]
  )
  const colorIndex = useMemo(
    () => Math.floor(Math.random() * STAMP_COLORS.length),
    [isOpen]
  )

  const stamp = STAMP_ICONS[stampIndex]
  const colorClass = STAMP_COLORS[colorIndex]
  const bgClass = stampBgClass(colorClass)
  const StampIcon = stamp.component
  const onSavedRef = useRef(onSaved)
  const savedOnceRef = useRef(false)

  useEffect(() => {
    onSavedRef.current = onSaved
  }, [onSaved])

  useEffect(() => {
    if (!isOpen) {
      savedOnceRef.current = false
      return
    }
    if (!memberId || !date || savedOnceRef.current) return
    savedOnceRef.current = true

    void fetch("/api/stamp", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        date,
        memberId,
        category,
        iconName: stamp.name,
        color: colorClass,
      }),
    }).then((res) => {
      if (res.ok) onSavedRef.current?.()
    })
  }, [isOpen, memberId, date, category, stamp.name, colorClass])

  if (!isOpen) return null

  const categoryLabel = ROUTINE_CATEGORY_LABEL[category]

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/20">
      <div className="mx-4 flex w-full max-w-xs flex-col items-center gap-4 rounded-3xl bg-white p-8 shadow-2xl">
        <div
          className={`flex h-24 w-24 animate-bounce items-center justify-center rounded-full ${bgClass}`}
        >
          <StampIcon
            className={`h-12 w-12 ${colorClass}`}
            strokeWidth={1.5}
          />
        </div>

        <div className="text-center">
          <p className="text-lg font-bold text-[#1F2A44]">
            {memberName}、すごい！
          </p>
          <p className="mt-1 text-sm text-gray-400">
            {categoryLabel}
            <br />
            ぜんぶできたよ🎉
          </p>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="rounded-full bg-[#1F2A44] px-8 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#2d3e5f]"
        >
          やったー！
        </button>
      </div>
    </div>
  )
}
