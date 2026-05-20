"use client"

import { useState, useEffect, useMemo, useCallback } from "react"
import { Loader2, Plus, X } from "lucide-react"
import { Routine, Member, Category, ScheduleEntry } from "@/types/routine"
import { Sidebar } from "@/components/Sidebar"
import { AdultRoutineScreen } from "@/components/AdultRoutineScreen"
import { RightDashboard } from "@/components/RightDashboard"
import { formatYmdJapan } from "@/lib/jstFormat"
import { compareBySheetOrder, nextOrderInCategory, ROUTINE_CATEGORIES, ROUTINE_CATEGORY_LABEL } from "@/lib/routineOrder"
import { routineVisibleForViewer } from "@/lib/routineVisibility"
import { isHistoryCompletedTrue } from "@/lib/historyCompleted"
import {
  fetchRoutines,
  fetchMembers,
  fetchHistory,
  fetchSchedules,
  postHistory,
  postRoutine,
} from "@/lib/apiClient"

// 現在時刻から初期カテゴリを判定（ホームと同じ）
const getInitialCategory = (): Category => {
  const hour = new Date().getHours()
  return hour >= 5 && hour < 12 ? "朝" : "帰宅後"
}

function formatToday(): string {
  const now = new Date()
  const weekdays = ["日", "月", "火", "水", "木", "金", "土"]
  return `${now.getMonth() + 1}月${now.getDate()}日（${weekdays[now.getDay()]}）`
}

export default function AdultTasksPage() {
  const [routines, setRoutines] = useState<Routine[]>([])
  const [members, setMembers] = useState<Member[]>([])
  const [activeCategory, setActiveCategory] = useState<Category>(() => getInitialCategory())
  const [activeMemberId, setActiveMemberId] = useState<string>("")
  const [completedMap, setCompletedMap] = useState<Record<string, boolean>>({})
  const [loading, setLoading] = useState(true)
  const [schedules, setSchedules] = useState<ScheduleEntry[]>([])
  const [addOpen, setAddOpen] = useState(false)
  const [addSaving, setAddSaving] = useState(false)
  const [addError, setAddError] = useState("")
  const [quickCategory, setQuickCategory] = useState<Category>(() => getInitialCategory())
  const [quickTaskName, setQuickTaskName] = useState("")
  const [quickTaskTime, setQuickTaskTime] = useState("")

  const today = formatYmdJapan()

  const adultMembersSorted = useMemo(
    () => [...members].filter((m) => m.role === "adult").sort((a, b) => a.order - b.order),
    [members]
  )

  useEffect(() => {
    const init = async () => {
      const [routineData, memberJson, scheduleData] = await Promise.all([
        fetchRoutines(),
        fetchMembers(),
        fetchSchedules(),
      ])
      const memberData: Member[] = Array.isArray(memberJson) ? memberJson : []
      setRoutines(routineData)
      setMembers(memberData)
      setSchedules(Array.isArray(scheduleData) ? scheduleData : [])
      const adults = [...memberData].filter((m) => m.role === "adult").sort((a, b) => a.order - b.order)
      setActiveMemberId(adults[0]?.id ?? "")
      setLoading(false)
    }
    init()
  }, [])

  useEffect(() => {
    if (!activeMemberId) return
    const loadHistory = async () => {
      const data = await fetchHistory(today, activeMemberId)
      const newMap: Record<string, boolean> = {}
      data
        .filter((h) => isHistoryCompletedTrue(h.completed))
        .forEach((h) => {
          newMap[`${activeMemberId}-${h.routineId}`] = true
        })
      setCompletedMap((prev) => {
        const next = { ...prev }
        Object.keys(next)
          .filter((k) => k.startsWith(`${activeMemberId}-`))
          .forEach((k) => delete next[k])
        return { ...next, ...newMap }
      })
    }
    void loadHistory()
  }, [activeMemberId, today])

  const handleToggle = async (id: string) => {
    const key = `${activeMemberId}-${id}`
    const newCompleted = !completedMap[key]
    setCompletedMap((prev) => ({ ...prev, [key]: newCompleted }))
    void postHistory({
      date: today,
      routineId: id,
      completed: newCompleted,
      memberId: activeMemberId,
    })
  }

  const handleReset = () => {
    setCompletedMap((prev) => {
      const next = { ...prev }
      Object.keys(next)
        .filter((k) => k.startsWith(`${activeMemberId}-`))
        .forEach((k) => delete next[k])
      return next
    })
  }

  const routinesByCategory = useMemo(() => {
    const viewer = members.find((m) => m.id === activeMemberId)
    const map = {
      朝: [] as Routine[],
      帰宅後: [] as Routine[],
      その他: [] as Routine[],
    }
    for (const r of routines) {
      if (r.category === "朝" || r.category === "帰宅後" || r.category === "その他") {
        if (activeMemberId && viewer && !routineVisibleForViewer(r, viewer)) continue
        map[r.category].push(r)
      }
    }
    ;(Object.keys(map) as Category[]).forEach((k) => {
      map[k].sort(compareBySheetOrder)
    })
    return map
  }, [routines, activeMemberId, members])

  const activeMember = useMemo(
    () => adultMembersSorted.find((m) => m.id === activeMemberId),
    [adultMembersSorted, activeMemberId]
  )

  const openAddModal = useCallback(() => {
    setQuickCategory(activeCategory)
    setQuickTaskName("")
    setQuickTaskTime("")
    setAddError("")
    setAddOpen(true)
  }, [activeCategory])

  const closeAddModal = useCallback(() => {
    if (addSaving) return
    setAddOpen(false)
    setAddError("")
  }, [addSaving])

  useEffect(() => {
    if (!addOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeAddModal()
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [addOpen, closeAddModal])

  const handleQuickAddRoutine = async () => {
    const name = quickTaskName.trim()
    if (!name) {
      setAddError("タスク名を入力")
      return
    }
    if (!activeMemberId) {
      setAddError("メンバーを選択")
      return
    }
    setAddSaving(true)
    setAddError("")
    try {
      const order = nextOrderInCategory(routines, quickCategory)
      const res = await postRoutine({
        category: quickCategory,
        taskName: name,
        order,
        estimatedTime: quickTaskTime.trim(),
        audience: "大人共通",
        assignedMemberIds: [activeMemberId],
      })
      const data = (await res.json()) as { error?: string; success?: boolean }
      if (!res.ok || data.error || data.success === false) {
        setAddError(data.error ? String(data.error) : "追加できませんでした")
        return
      }
      const list = await fetchRoutines()
      setRoutines(Array.isArray(list) ? list : [])
      setActiveCategory(quickCategory)
      setAddOpen(false)
      setQuickTaskName("")
      setQuickTaskTime("")
    } catch {
      setAddError("通信エラー")
    } finally {
      setAddSaving(false)
    }
  }

  return (
    <div className="flex h-screen overflow-hidden">
      <div className="hidden lg:block">
        <Sidebar />
      </div>

      <div className="flex-1 flex overflow-hidden bg-[#F8FAFC]">

        {/* 左カラム: 既存コンテンツ */}
        <div className="flex-1 min-w-0 flex flex-col overflow-hidden">
        {loading ? (
          <div className="flex flex-1 items-center justify-center">
            <Loader2 className="animate-spin text-[#1F2A44]/40 w-8 h-8" />
          </div>
        ) : adultMembersSorted.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
            <p className="text-[#1F2A44] font-medium">大人メンバーがいません</p>
            <p className="text-gray-500 text-sm mt-2 max-w-sm">
              設定のメンバー管理で、区分を「大人」にしたメンバーがここに表示されます。
            </p>
          </div>
        ) : (
          <>
            <AdultRoutineScreen
              formatTodayLabel={formatToday()}
              memberTabs={adultMembersSorted}
              activeMemberId={activeMemberId}
              onMemberChange={setActiveMemberId}
              activeCategory={activeCategory}
              onCategoryChange={setActiveCategory}
              routinesByCategory={routinesByCategory}
              completedMap={completedMap}
              onToggle={handleToggle}
              onReset={handleReset}
              loading={false}
            />
            {addOpen && (
              <div
                className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 sm:items-center"
                onClick={closeAddModal}
                role="presentation"
              >
                <div
                  role="dialog"
                  aria-modal="true"
                  aria-labelledby="adult-quick-add-title"
                  className="w-full max-w-md rounded-2xl border border-gray-100 bg-white p-5 shadow-xl"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="mb-4 flex items-start justify-between gap-2">
                    <h2 id="adult-quick-add-title" className="text-lg font-semibold text-[#1F2A44]">
                      タスクを追加
                    </h2>
                    <button
                      type="button"
                      onClick={closeAddModal}
                      className="rounded-lg p-2 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-600"
                      aria-label="閉じる"
                    >
                      <X className="h-5 w-5" />
                    </button>
                  </div>
                  <p className="mb-4 text-xs leading-relaxed text-gray-500">
                    選択中の「{activeMember?.name ?? "メンバー"}」の一覧に表示されます（「大人共通」で登録）。詳細は設定のタスク管理から変更できます。
                  </p>
                  <div className="flex flex-col gap-3">
                    <div>
                      <label className="mb-1 block text-xs font-medium text-gray-600">カテゴリ</label>
                      <select
                        value={quickCategory}
                        onChange={(e) => setQuickCategory(e.target.value as Category)}
                        className="min-h-[44px] w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm text-gray-800 sm:min-h-0"
                      >
                        {ROUTINE_CATEGORIES.map((c) => (
                          <option key={c} value={c}>
                            {ROUTINE_CATEGORY_LABEL[c]}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-gray-600">タスク名</label>
                      <input
                        type="text"
                        value={quickTaskName}
                        onChange={(e) => setQuickTaskName(e.target.value)}
                        placeholder="例: ゴミ出し"
                        className="min-h-[44px] w-full rounded-xl border border-gray-200 px-3 py-2 text-sm text-gray-800 sm:min-h-0"
                        autoFocus
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-gray-600">目安時間（任意）</label>
                      <input
                        type="time"
                        value={quickTaskTime}
                        onChange={(e) => setQuickTaskTime(e.target.value)}
                        className="min-h-[44px] w-full max-w-[11rem] rounded-xl border border-gray-200 px-3 py-2 text-sm text-gray-800 sm:min-h-0"
                      />
                    </div>
                    {addError && (
                      <p className="text-xs text-rose-600" role="alert">
                        {addError}
                      </p>
                    )}
                    <div className="mt-2 flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={addSaving}
                        onClick={closeAddModal}
                        className="min-h-[44px] flex-1 rounded-xl border border-gray-200 px-4 py-2 text-sm font-medium text-gray-600 transition-colors hover:bg-gray-50 disabled:opacity-50 sm:min-h-0 sm:flex-none"
                      >
                        キャンセル
                      </button>
                      <button
                        type="button"
                        disabled={addSaving}
                        onClick={() => void handleQuickAddRoutine()}
                        className="min-h-[44px] flex-1 rounded-xl bg-[#1F2A44] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#2a3a5c] disabled:opacity-50 sm:min-h-0 sm:flex-none"
                      >
                        {addSaving ? (
                          <span className="flex items-center justify-center gap-2">
                            <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                            追加中…
                          </span>
                        ) : (
                          "追加する"
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </>
        )}
        </div>

        {/* 右カラム: ダッシュボード（xl以上のみ） */}
        {!loading && adultMembersSorted.length > 0 && (
          <aside className="hidden xl:flex w-[320px] shrink-0 flex-col overflow-y-auto border-l border-gray-100 bg-[#F8FAFC] p-4">
            <RightDashboard
              routinesByCategory={routinesByCategory}
              completedMap={completedMap}
              activeMemberId={activeMemberId}
              schedules={schedules}
              today={today}
            />
          </aside>
        )}

      </div>

      {!loading && adultMembersSorted.length > 0 && activeMemberId && (
        <button
          type="button"
          onClick={openAddModal}
          className="fixed bottom-6 right-6 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-[#1F2A44] shadow-lg transition-colors hover:bg-[#2a3a5c] active:scale-95"
          aria-label="タスクを追加"
        >
          <Plus className="h-6 w-6 text-white" />
        </button>
      )}
    </div>
  )
}
