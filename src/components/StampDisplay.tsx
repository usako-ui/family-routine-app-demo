"use client"

import { useEffect, useState } from "react"
import { getStampIcon } from "@/lib/stampIcons"
import type { StampEntry } from "@/types/routine"

type Props = {
  memberId: string
  date: string
  /** ホームの本体データ読み込み後にスタンプを取得（初回表示を優先） */
  deferUntilReady?: boolean
}

export function StampDisplay({ memberId, date, deferUntilReady = false }: Props) {
  const [stamps, setStamps] = useState<StampEntry[]>([])

  useEffect(() => {
    if (!memberId || deferUntilReady) return

    let cancelled = false

    const load = async () => {
      const res = await fetch(
        `/api/stamp?memberId=${encodeURIComponent(memberId)}&date=${encodeURIComponent(date)}`
      )
      const data: unknown = await res.json()
      if (!cancelled) {
        setStamps(Array.isArray(data) ? (data as StampEntry[]) : [])
      }
    }

    void load()
    return () => {
      cancelled = true
    }
  }, [memberId, date, deferUntilReady])

  if (stamps.length === 0) return null

  return (
    <div className="flex gap-2 px-6 py-2">
      {stamps.map((s) => {
        const IconComp = getStampIcon(s.iconName)
        return (
          <div
            key={s.category}
            className="flex flex-col items-center gap-0.5"
          >
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-gray-50">
              <IconComp className={`h-4 w-4 ${s.color}`} strokeWidth={1.5} />
            </div>
            <span className="text-[10px] text-gray-400">{s.category}</span>
          </div>
        )
      })}
    </div>
  )
}
