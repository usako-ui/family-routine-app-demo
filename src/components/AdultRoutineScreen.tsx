"use client"

import type { ReactNode } from "react"
import { Sun, Moon, RotateCcw, Loader2, List } from "lucide-react"
import { Routine, Member, Category } from "@/types/routine"
import { RoutineCard } from "@/components/RoutineCard"
import { ROUTINE_CATEGORIES, ROUTINE_CATEGORY_LABEL } from "@/lib/routineOrder"
import { MEMBER_CHIP_500 } from "@/lib/memberColors"

type Props = {
  /** 例: 5月12日（月） */
  formatTodayLabel: string
  /** メンバー切替に出す一覧（ホームは全員・大人ページは大人のみなど） */
  memberTabs: Member[]
  activeMemberId: string
  onMemberChange: (id: string) => void
  activeCategory: Category
  onCategoryChange: (cat: Category) => void
  routinesByCategory: Record<Category, Routine[]>
  completedMap: Record<string, boolean>
  onToggle: (id: string) => void
  onReset: () => void
  loading: boolean
  /** ご褒美スタンプ（登録カテゴリがあるときのみ） */
  stampBoard?: ReactNode
}

/**
 * 子ども向けダッシュボード（進捗リング・派手なチップ等）とは別の、大人向けの落ち着いた一覧UI。
 */
export function AdultRoutineScreen({
  formatTodayLabel,
  memberTabs,
  activeMemberId,
  onMemberChange,
  activeCategory,
  onCategoryChange,
  routinesByCategory,
  completedMap,
  onToggle,
  onReset,
  loading,
  stampBoard,
}: Props) {
  const activeRoutines = routinesByCategory[activeCategory]
  const activeMember = memberTabs.find((m) => m.id === activeMemberId)
  const completedCount = activeRoutines.filter(
    (r) => completedMap[`${activeMemberId}-${r.id}`]
  ).length
  const total = activeRoutines.length

  return (
    <>
      <header className="bg-white border-b border-gray-200/80 px-6 py-4 flex flex-wrap items-end justify-between gap-4 shrink-0">
        <div>
          <p className="text-gray-500 text-sm">{formatTodayLabel}</p>
          <h1 className="text-lg font-semibold text-[#1F2A44] tracking-tight">大人のタスク</h1>
          <p className="text-gray-500 text-xs mt-1">子どものルーティンとは別の、大人向けの整理用です</p>
        </div>
        <div className="flex items-center gap-5">
          <p className="text-sm text-gray-600 tabular-nums">
            <span className="text-gray-400">完了</span>{" "}
            <span className="font-semibold text-[#1F2A44]">{completedCount}</span>
            <span className="text-gray-400"> / {total}</span>
          </p>
          <button
            type="button"
            onClick={onReset}
            className="flex items-center gap-1.5 text-xs text-gray-500 hover:text-[#1F2A44] transition-colors"
          >
            <RotateCcw size={13} />
            リセット
          </button>
        </div>
      </header>

      {memberTabs.length > 0 && (
        <div className="bg-white border-b border-gray-50 px-6 py-3 flex gap-2 shrink-0 overflow-x-auto">
          {memberTabs.map((m) => {
            const on = activeMemberId === m.id
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => onMemberChange(m.id)}
                className={`
                  shrink-0 rounded-full px-5 py-2 text-sm font-medium leading-tight
                  transition-all duration-150
                  ${on
                    ? `${MEMBER_CHIP_500[m.color] ?? "bg-gray-400"} text-white shadow-sm`
                    : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                  }
                `}
              >
                {m.name}
              </button>
            )
          })}
        </div>
      )}

      {stampBoard}

      <div className="flex gap-2 px-6 pt-4 pb-2 bg-white border-b border-gray-100 shrink-0 overflow-x-auto">
        {ROUTINE_CATEGORIES.map((cat) => {
          const list = routinesByCategory[cat]
          const count = list.length
          const completed = list.filter((r) => completedMap[`${activeMemberId}-${r.id}`]).length
          const tabOn = activeCategory === cat
          return (
            <button
              key={cat}
              type="button"
              onClick={() => onCategoryChange(cat)}
              className={`
                flex shrink-0 items-center gap-2 rounded-full px-5 py-2 text-sm font-medium
                transition-all duration-200
                ${tabOn
                  ? "bg-[#1F2A44] text-white shadow-sm"
                  : "bg-gray-100 text-gray-400 hover:bg-gray-200"
                }
              `}
            >
              {cat === "朝" ? <Sun size={14} /> : cat === "帰宅後" ? <Moon size={14} /> : <List size={14} />}
              {ROUTINE_CATEGORY_LABEL[cat]}
              <span
                className={`
                text-xs px-1.5 py-0.5 rounded-full
                ${tabOn
                  ? "bg-white/20 text-white"
                  : "bg-gray-200 text-gray-400"
                }
              `}
              >
                {completed}/{count}
              </span>
            </button>
          )
        })}
      </div>

      <main className="flex-1 overflow-y-auto bg-[#F8FAFC]">
        {loading ? (
          <div className="flex items-center justify-center h-64">
            <Loader2 className="animate-spin text-[#1F2A44]/40 w-8 h-8" />
          </div>
        ) : (
          <div className="px-6 py-6 max-w-2xl">
            <section>
              {activeRoutines.map((routine) => (
                <RoutineCard
                  key={routine.id}
                  routine={routine}
                  completed={completedMap[`${activeMemberId}-${routine.id}`] ?? false}
                  onToggle={onToggle}
                  viewerColor={activeMember?.color}
                />
              ))}
              {activeRoutines.length === 0 && (
                <p className="text-center text-gray-400 text-sm mt-8">ルーティンがありません</p>
              )}
            </section>
          </div>
        )}
      </main>
    </>
  )
}
