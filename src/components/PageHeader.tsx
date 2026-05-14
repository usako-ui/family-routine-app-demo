"use client"

import type { ReactNode } from "react"
import { Calendar, Clock } from "lucide-react"
import LiveClock from "@/components/LiveClock"

type Props = {
  title: string
  subtitle?: string
  right?: ReactNode
}

// "5月13日（水）" 形式
function formatToday(): string {
  const now = new Date()
  const weekdays = ["日", "月", "火", "水", "木", "金", "土"]
  return `${now.getMonth() + 1}月${now.getDate()}日（${weekdays[now.getDay()]}）`
}

export function PageHeader({ title, subtitle, right }: Props) {
  const todayLabel = formatToday()

  return (
    <header className="bg-white border-b border-gray-100 px-4 md:px-6 py-3 md:py-4 flex items-center justify-between gap-3 shrink-0">
      <div className="min-w-0 flex-1">
        {/* 今日の日付・いまの時刻（タブレットでも一目で分かるレイアウト） */}
        <div
          className="
            mb-2 flex w-full max-w-full flex-wrap items-center gap-x-3 gap-y-2
            rounded-xl border border-[#1F2A44]/12 bg-[#1F2A44]/5 px-3 py-2.5
            shadow-[inset_0_1px_0_rgba(255,255,255,0.65)] md:gap-x-4 md:px-4 md:py-3 sm:w-fit
          "
          aria-label={`今日は${todayLabel}。いまの時刻を表示しています。`}
        >
          <div className="flex min-w-0 items-center gap-2">
            <Calendar
              className="size-5 shrink-0 text-[#1F2A44]/55 md:size-[1.35rem]"
              strokeWidth={2}
              aria-hidden
            />
            <span className="truncate text-base font-semibold leading-snug text-[#1F2A44] md:text-lg">
              {todayLabel}
            </span>
          </div>
          <span
            className="hidden h-7 w-px shrink-0 bg-[#1F2A44]/12 sm:block"
            aria-hidden
          />
          <div className="flex items-center gap-2">
            <Clock
              className="size-5 shrink-0 text-[#1F2A44]/55 md:size-[1.35rem]"
              strokeWidth={2}
              aria-hidden
            />
            <span
              className="font-mono text-lg font-semibold tabular-nums tracking-tight text-[#1F2A44] md:text-xl"
              aria-live="polite"
              aria-atomic="true"
            >
              <LiveClock />
            </span>
          </div>
        </div>
        {/* タイトル */}
        <h1 className="text-xl font-bold text-[#1F2A44]">{title}</h1>
        {/* サブタイトル（任意） */}
        {subtitle && (
          <p className="text-xs text-gray-400 mt-0.5">{subtitle}</p>
        )}
      </div>
      {/* 右側カスタム要素 */}
      {right && <div>{right}</div>}
    </header>
  )
}
