"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { Star } from "lucide-react"
import { AnimatePresence, motion } from "framer-motion"
import { getStampIcon } from "@/lib/stampIcons"
import {
  pickRandomStampAppearance,
  STAMP_FALLBACK_BY_CATEGORY,
  STAMP_SLOT_LABEL,
  stampSurfaceClass,
} from "@/lib/stampUtils"
import type { Category, StampEntry } from "@/types/routine"

export type CategoryStampStatus = {
  category: Category
  done: boolean
}

type Props = {
  memberId: string
  date: string
  /** ルーティンが1件以上あるカテゴリのみ渡す */
  categories: CategoryStampStatus[]
  refreshKey?: number
}

function StampSlot({
  stamp,
  label,
  achieved,
  dimmed = false,
}: {
  stamp: Pick<StampEntry, "iconName" | "color"> | null
  label: string
  achieved: boolean
  dimmed?: boolean
}) {
  const Icon = stamp ? getStampIcon(stamp.iconName) : Star
  const surface = stamp ? stampSurfaceClass(stamp.color) : ""

  return (
    <div className="flex min-w-[64px] shrink-0 snap-center flex-col items-center gap-1">
      <AnimatePresence mode="wait">
        {achieved && stamp ? (
          <motion.div
            key="achieved"
            initial={{ scale: 0.85, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.85, opacity: 0 }}
            transition={{ type: "spring", stiffness: 200, damping: 18 }}
            className={`flex h-16 w-16 items-center justify-center rounded-2xl shadow-sm ring-2 ring-offset-1 ${surface}`}
          >
            <Icon className={`h-5 w-5 ${stamp.color}`} strokeWidth={2} />
          </motion.div>
        ) : (
          <motion.div
            key="empty"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className={`flex h-16 w-16 items-center justify-center rounded-2xl border-2 border-dashed transition-colors
              ${dimmed
                ? "border-gray-200 bg-gray-50"
                : "border-indigo-200 bg-indigo-50/50"
              }`}
          >
            <Star
              className={`h-5 w-5 ${dimmed ? "text-gray-300" : "text-indigo-200"}`}
              strokeWidth={1.5}
            />
          </motion.div>
        )}
      </AnimatePresence>

      <span
        className={`text-[10px] font-medium leading-tight ${
          achieved ? "text-gray-600" : "text-gray-300"
        }`}
      >
        {label}
      </span>

      <AnimatePresence>
        {achieved && (
          <motion.span
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="text-[9px] font-bold tracking-wide text-emerald-500"
          >
            GET!
          </motion.span>
        )}
      </AnimatePresence>
    </div>
  )
}

export function StampBoard({
  memberId,
  date,
  categories,
  refreshKey = 0,
}: Props) {
  const [stamps, setStamps] = useState<StampEntry[]>([])
  const ensuredRef = useRef<Set<string>>(new Set())

  useEffect(() => {
    ensuredRef.current = new Set()
  }, [memberId, date])

  useEffect(() => {
    let cancelled = false
    void (async () => {
      if (!memberId) {
        if (!cancelled) setStamps([])
        return
      }
      const res = await fetch(
        `/api/stamp?memberId=${encodeURIComponent(memberId)}&date=${encodeURIComponent(date)}`
      )
      const data: unknown = await res.json()
      if (!cancelled) {
        setStamps(Array.isArray(data) ? (data as StampEntry[]) : [])
      }
    })()
    return () => {
      cancelled = true
    }
  }, [memberId, date, refreshKey])

  const ensureStamp = useCallback(
    async (category: Category) => {
      const key = `${date}|${memberId}|${category}`
      if (!memberId || ensuredRef.current.has(key)) return
      ensuredRef.current.add(key)
      const appearance = pickRandomStampAppearance()
      const entry: StampEntry = {
        date,
        memberId,
        category,
        iconName: appearance.iconName,
        color: appearance.color,
      }
      await fetch("/api/stamp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(entry),
      })
      setStamps((prev) => {
        const rest = prev.filter((s) => s.category !== category)
        return [...rest, entry]
      })
    },
    [date, memberId]
  )

  useEffect(() => {
    if (!memberId) return
    for (const { category, done } of categories) {
      if (!done) continue
      const saved = stamps.find((s) => s.category === category)
      if (!saved) void ensureStamp(category)
    }
  }, [memberId, categories, stamps, ensureStamp])

  if (categories.length === 0) return null

  const doneCount = categories.filter((c) => c.done).length
  const total = categories.length
  const allDone = doneCount === total
  const remaining = total - doneCount

  return (
    <div
      className={`
        mb-1 mt-3 overflow-hidden rounded-2xl border px-4 py-3 shadow-sm transition-colors duration-500
        ${allDone
          ? "border-emerald-200 bg-gradient-to-r from-emerald-50 via-white to-emerald-50/50"
          : "border-gray-100 bg-white"
        }
      `}
    >
      {/* ヘッダー */}
      <div className="mb-2.5 flex items-center justify-between">
        <p className="text-xs font-medium text-gray-400">今日のがんばり</p>
        <AnimatePresence mode="wait">
          {allDone ? (
            <motion.p
              key="done"
              initial={{ opacity: 0, x: 8 }}
              animate={{ opacity: 1, x: 0 }}
              className="text-xs font-semibold text-emerald-500"
            >
              全部できた！✨
            </motion.p>
          ) : (
            <motion.p
              key="remaining"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="text-xs font-medium text-indigo-400"
            >
              あと{remaining}個でコンプリート
            </motion.p>
          )}
        </AnimatePresence>
      </div>

      {/* スタンプレーン（横スクロール・スナップ付き） */}
      {/* py-2 px-1 でring/shadowが上下左右でクリップされないよう余白確保 */}
      <div className="no-scrollbar flex snap-x snap-mandatory gap-3 overflow-x-auto px-1 py-2">
        {categories.map(({ category, done }) => {
          const saved = stamps.find((s) => s.category === category)
          const display =
            saved ?? (done ? { ...STAMP_FALLBACK_BY_CATEGORY[category] } : null)
          return (
            <StampSlot
              key={category}
              stamp={display}
              label={STAMP_SLOT_LABEL[category]}
              achieved={Boolean(display)}
              dimmed={!done}
            />
          )
        })}
      </div>
    </div>
  )
}
