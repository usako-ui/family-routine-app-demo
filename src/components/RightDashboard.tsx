"use client"

import { useState, useEffect } from "react"
import { Clock, CalendarDays } from "lucide-react"
import { CircleProgress } from "@/components/CircleProgress"
import { formatWeekdayKanjiJapan } from "@/lib/jstFormat"
import type { Category, Routine, ScheduleEntry } from "@/types/routine"

type Props = {
  routinesByCategory: Record<Category, Routine[]>
  completedMap: Record<string, boolean>
  activeMemberId: string
  schedules: ScheduleEntry[]
  today: string // "YYYY-MM-DD"
}

function useNow(): Date {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 60_000)
    return () => clearInterval(id)
  }, [])
  return now
}

export function RightDashboard({
  routinesByCategory,
  completedMap,
  activeMemberId,
  schedules,
  today,
}: Props) {
  const now = useNow()

  // 全カテゴリ合算
  const allRoutines = (["朝", "帰宅後", "その他"] as Category[]).flatMap(
    (cat) => routinesByCategory[cat] ?? []
  )
  const total = allRoutines.length
  const doneCount = allRoutines.filter(
    (r) => completedMap[`${activeMemberId}-${r.id}`]
  ).length
  const remaining = total - doneCount
  const allDone = total > 0 && remaining === 0

  // 次のタスク: 未完了 + estimatedTime あり → 現在時刻以降で最も近いもの
  const timeStr = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`
  const pendingWithTime = allRoutines
    .filter((r) => r.estimatedTime && !completedMap[`${activeMemberId}-${r.id}`])
    .sort((a, b) => (a.estimatedTime ?? "").localeCompare(b.estimatedTime ?? ""))
  const nextTask =
    pendingWithTime.find((r) => (r.estimatedTime ?? "") >= timeStr) ??
    pendingWithTime[0] ??
    null

  // 今日の予定（最大3件）
  const todayDayLabel = formatWeekdayKanjiJapan(now)
  const todaySchedules = schedules
    .filter((s) => {
      if (s.repeatType === "単発") return s.date === today
      return s.dayOfWeek === todayDayLabel
    })
    .sort((a, b) => a.startTime.localeCompare(b.startTime))
    .slice(0, 3)

  return (
    <div className="flex flex-col gap-3">

      {/* 今日の進捗カード */}
      <div className="rounded-2xl border border-gray-100 bg-white p-4 shadow-sm">
        <p className="mb-3 text-xs font-medium text-gray-400">今日の進捗</p>
        <div className="flex items-center gap-4">
          <CircleProgress completed={doneCount} total={total} />
          <div className="min-w-0">
            {allDone ? (
              <p className="text-sm font-bold text-emerald-500">全部できた！✨</p>
            ) : (
              <>
                <p className="text-sm font-semibold text-[#1F2A44]">
                  {doneCount} / {total} 完了
                </p>
                <p className="mt-0.5 text-xs text-gray-400">
                  あと{remaining}個でコンプリート
                </p>
              </>
            )}
          </div>
        </div>
      </div>

      {/* 次のタスクカード */}
      {nextTask && (
        <div className="rounded-2xl border border-indigo-100 bg-indigo-50/50 p-4 shadow-sm">
          <div className="mb-2 flex items-center gap-1.5">
            <Clock className="h-3.5 w-3.5 text-indigo-400" />
            <p className="text-xs font-medium text-indigo-400">次はこれ！</p>
          </div>
          {nextTask.estimatedTime && (
            <p className="text-lg font-bold tabular-nums leading-none text-[#1F2A44]">
              {nextTask.estimatedTime}
            </p>
          )}
          <p className="mt-1 text-sm leading-snug text-gray-600">
            {nextTask.taskName}
          </p>
        </div>
      )}

      {/* 今日の予定カード */}
      {todaySchedules.length > 0 && (
        <div className="rounded-2xl border border-gray-100 bg-white p-4 shadow-sm">
          <div className="mb-3 flex items-center gap-1.5">
            <CalendarDays className="h-3.5 w-3.5 text-gray-400" />
            <p className="text-xs font-medium text-gray-400">今日の予定</p>
          </div>
          <ul className="flex flex-col gap-2.5">
            {todaySchedules.map((s) => (
              <li key={s.id} className="flex items-baseline gap-2.5">
                <span className="w-10 shrink-0 text-right text-xs tabular-nums text-gray-400">
                  {s.startTime}
                </span>
                <span className="min-w-0 truncate text-sm font-medium text-[#1F2A44]">
                  {s.taskName}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* 全完了ご褒美カード */}
      {allDone && total > 0 && (
        <div className="rounded-2xl border border-pink-100 bg-gradient-to-br from-pink-50 via-white to-violet-50/60 p-4 shadow-sm">
          <p className="text-sm font-bold text-pink-500">お疲れさまでした ✨</p>
          <p className="mt-1 text-xs text-gray-400">今日のタスクを全部クリア！</p>
        </div>
      )}

    </div>
  )
}
