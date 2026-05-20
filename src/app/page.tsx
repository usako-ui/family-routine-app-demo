"use client"

import { useState, useEffect, useMemo, useRef, useCallback } from "react"
import { Sun, Moon, RotateCcw, Plus, Loader2, List, X, StickyNote } from "lucide-react"
import { MemoPanel } from "@/components/MemoPanel"
import { StampModal } from "@/components/StampModal"
import { StampBoard, type CategoryStampStatus } from "@/components/StampBoard"
import { Routine, HistoryEntry, Member, MemberTime, Category } from "@/types/routine"
import { Sidebar } from "@/components/Sidebar"
import { PageHeader } from "@/components/PageHeader"
import { CircleProgress } from "@/components/CircleProgress"
import { RoutineCard } from "@/components/RoutineCard"
import { AdultRoutineScreen } from "@/components/AdultRoutineScreen"
import { formatYmdJapan } from "@/lib/jstFormat"
import { ROUTINE_CATEGORIES, compareBySheetOrder, nextOrderInCategory, ROUTINE_CATEGORY_LABEL } from "@/lib/routineOrder"
import { routineVisibleForViewer } from "@/lib/routineVisibility"
import { isHistoryCompletedTrue } from "@/lib/historyCompleted"
import { MEMBER_CHIP_500 } from "@/lib/memberColors"
import { getTimeSlotCategoryJapan, pickHomeDefaultCategory } from "@/lib/homeDefaultCategory"
import {
  fetchHomeBootstrap,
  fetchHistory as fetchMemberDayHistory,
  postHistory,
  fetchMemberTimes,
  postRoutine,
  fetchRoutines,
} from "@/lib/apiClient"

/** メンバー別目安時刻でルーティン行の estimatedTime を上書き（設定画面と同じルール） */
function routinesWithMemberEstimatedTimes(list: Routine[], memberTimes: MemberTime[]): Routine[] {
  if (memberTimes.length === 0) return list
  const byRoutineId = new Map<string, string>()
  for (const mt of memberTimes) {
    const rid = String(mt.routineId ?? "").trim()
    const t = String(mt.estimatedTime ?? "").trim()
    if (!rid || !t) continue
    byRoutineId.set(rid, mt.estimatedTime)
  }
  if (byRoutineId.size === 0) return list
  return list.map((r) => {
    const o = byRoutineId.get(r.id)
    return o !== undefined ? { ...r, estimatedTime: o } : r
  })
}

// "5月12日（月）" 形式
function formatToday(): string {
  const now = new Date()
  const weekdays = ["日", "月", "火", "水", "木", "金", "土"]
  return `${now.getMonth() + 1}月${now.getDate()}日（${weekdays[now.getDay()]}）`
}

export default function HomePage() {
  const [routines, setRoutines]         = useState<Routine[]>([])
  const [members, setMembers]           = useState<Member[]>([])
  const [activeCategory, setActiveCategory] = useState<Category>(() => getTimeSlotCategoryJapan())
  const [activeMemberId, setActiveMemberId] = useState<string>("")
  // キー: `${memberId}-${routineId}` でメンバー別完了状態管理
  const [completedMap, setCompletedMap] = useState<Record<string, boolean>>({})
  /** 選択中メンバーの個別目安時刻（固定ルーティンシートの共通値を上書き） */
  const [memberTimes, setMemberTimes]   = useState<MemberTime[]>([])
  const [loading, setLoading]           = useState(true)
  /** ホームからのクイック追加モーダル */
  const [addOpen, setAddOpen]           = useState(false)
  const [addSaving, setAddSaving]       = useState(false)
  const [addError, setAddError]         = useState("")
  const [quickCategory, setQuickCategory] = useState<Category>("朝")
  const [quickTaskName, setQuickTaskName] = useState("")
  const [quickTaskTime, setQuickTaskTime] = useState("")
  const [memoOpen, setMemoOpen] = useState(false)
  const [stampModal, setStampModal] = useState<{
    open: boolean
    category: Category
  }>({ open: false, category: "朝" })
  const [prevCompletedByCategory, setPrevCompletedByCategory] = useState<
    Record<Category, number>
  >({ 朝: 0, 帰宅後: 0, その他: 0 })
  const [stampRefreshKey, setStampRefreshKey] = useState(0)
  const stampMemberKeyRef = useRef("")
  /** シート同期済みの「メンバーID|日付」 */
  const historySyncedFor = useRef<string>("")
  /** ユーザーが時間帯タブを手動選択したら、自動の初期タブ選定で上書きしない */
  const categoryManuallySelectedRef = useRef(false)
  /** bootstrap で個別目安時刻まで取得済みのメンバー（初回の二重取得を防ぐ） */
  const memberTimesBootstrappedRef = useRef<string | null>(null)

  // シート・GAS は日付文字列で突き合わせるため、UTC の toISOString は使わない
  const today = formatYmdJapan()

  // 子ども・大人を含む表示順（ホームの切替用）
  const routineViewerMembers = useMemo(
    () => [...members].sort((a, b) => a.order - b.order),
    [members]
  )

  const activeMember = useMemo(
    () => members.find((m) => m.id === activeMemberId),
    [members, activeMemberId]
  )
  const isAdultViewer = activeMember?.role === "adult"

  // 初回: ルーティン・メンバー・既定メンバーの履歴を1リクエストで取得（ブラウザ↔サーバの往復を削減）
  useEffect(() => {
    const ac = new AbortController()
    const init = async () => {
      try {
        const payload = await fetchHomeBootstrap(today, { signal: ac.signal })
        const memberData: Member[] = Array.isArray(payload.members) ? payload.members : []
        const routineData = Array.isArray(payload.routines) ? payload.routines : []
        const defaultMemberId = payload.defaultMemberId ?? ""

        const newMap: Record<string, boolean> = {}
        if (defaultMemberId && Array.isArray(payload.history)) {
          payload.history
            .filter((h) => isHistoryCompletedTrue(h.completed))
            .forEach((h) => {
              newMap[`${defaultMemberId}-${h.routineId}`] = true
            })
        }

        setRoutines(routineData)
        setMembers(memberData)
        setActiveMemberId(defaultMemberId)
        setCompletedMap(newMap)
        const bootTimes = Array.isArray(payload.memberTimes) ? payload.memberTimes : []
        setMemberTimes(bootTimes)
        memberTimesBootstrappedRef.current = defaultMemberId || null
        historySyncedFor.current = `${defaultMemberId}|${today}`
      } catch {
        if (!ac.signal.aborted) {
          setRoutines([])
          setMembers([])
          setActiveMemberId("")
          setCompletedMap({})
          setMemberTimes([])
          memberTimesBootstrappedRef.current = null
          historySyncedFor.current = ""
        }
      } finally {
        if (!ac.signal.aborted) setLoading(false)
      }
    }
    void init()
    return () => ac.abort()
  }, [today])

  // メンバー切替時: そのメンバーの完了履歴を取得（初回は bootstrap で済ませるためスキップ）
  useEffect(() => {
    if (!activeMemberId) return
    const marker = `${activeMemberId}|${today}`
    if (historySyncedFor.current === marker) return

    const loadMemberHistory = async () => {
      const data = await fetchMemberDayHistory(today, activeMemberId)
      const newMap: Record<string, boolean> = {}
      data
        .filter((h) => isHistoryCompletedTrue(h.completed))
        .forEach((h) => {
          newMap[`${activeMemberId}-${h.routineId}`] = true
        })
      // 現メンバーの完了状態のみ更新（他メンバーの状態は保持）
      setCompletedMap((prev) => {
        const next = { ...prev }
        Object.keys(next)
          .filter((k) => k.startsWith(`${activeMemberId}-`))
          .forEach((k) => delete next[k])
        return { ...next, ...newMap }
      })
      historySyncedFor.current = marker
    }
    void loadMemberHistory()
  }, [activeMemberId, today])

  // 選択メンバーの個別目安時刻を取得（今日のルーティン表示・時刻順ソートに反映）
  useEffect(() => {
    if (!activeMemberId) {
      setMemberTimes([])
      return
    }
    if (memberTimesBootstrappedRef.current === activeMemberId) {
      memberTimesBootstrappedRef.current = null
      return
    }
    const ac = new AbortController()
    // 切替直後に前メンバーの個別時刻が残らないよう一旦クリア
    setMemberTimes([])
    const run = async () => {
      try {
        const data = await fetchMemberTimes(activeMemberId, { signal: ac.signal })
        if (ac.signal.aborted) return
        setMemberTimes(data)
      } catch {
        if (!ac.signal.aborted) setMemberTimes([])
      }
    }
    void run()
    return () => ac.abort()
  }, [activeMemberId])

  const routinesForActiveMember = useMemo(
    () => routinesWithMemberEstimatedTimes(routines, memberTimes),
    [routines, memberTimes]
  )

  // 楽観的UI更新 + メンバーIDつきで保存
  const handleToggle = async (id: string) => {
    const key          = `${activeMemberId}-${id}`
    const newCompleted = !completedMap[key]
    setCompletedMap((prev) => ({ ...prev, [key]: newCompleted }))
    void postHistory({
      date: today,
      routineId: id,
      completed: newCompleted,
      memberId: activeMemberId,
    })
  }

  // 現メンバーの完了状態のみリセット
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
    for (const r of routinesForActiveMember) {
      if (r.category === "朝" || r.category === "帰宅後" || r.category === "その他") {
        if (activeMemberId && viewer && !routineVisibleForViewer(r, viewer)) continue
        map[r.category].push(r)
      }
    }
    ;(Object.keys(map) as Category[]).forEach((k) => {
      map[k].sort(compareBySheetOrder)
    })
    return map
  }, [routinesForActiveMember, activeMemberId, members])

  // メンバーまたは日付が変わったら、新しい文脈で再度「既定の時間帯」を選べるようにする
  useEffect(() => {
    categoryManuallySelectedRef.current = false
  }, [activeMemberId, today])

  // 今日のルーティン: 現在時刻の時間帯を優先し、全完了なら「その他」の未完了などへ（手動タブ中は触らない）
  useEffect(() => {
    if (loading || !activeMemberId) return
    if (categoryManuallySelectedRef.current) return
    const next = pickHomeDefaultCategory(activeMemberId, routinesByCategory, completedMap)
    setActiveCategory((prev) => (prev === next ? prev : next))
  }, [loading, activeMemberId, today, routinesByCategory, completedMap])

  const handleCategoryChange = useCallback((cat: Category) => {
    categoryManuallySelectedRef.current = true
    setActiveCategory(cat)
  }, [])

  const activeRoutines = routinesByCategory[activeCategory]
  const completedCount    = activeRoutines.filter((r) => completedMap[`${activeMemberId}-${r.id}`]).length

  const completedCountByCategory = useMemo(() => {
    const counts = { 朝: 0, 帰宅後: 0, その他: 0 } as Record<Category, number>
    if (!activeMemberId) return counts
    for (const cat of ROUTINE_CATEGORIES) {
      counts[cat] = routinesByCategory[cat].filter(
        (r) => completedMap[`${activeMemberId}-${r.id}`]
      ).length
    }
    return counts
  }, [activeMemberId, routinesByCategory, completedMap])

  const stampCategories = useMemo((): CategoryStampStatus[] => {
    if (!activeMemberId) return []
    return ROUTINE_CATEGORIES.filter(
      (cat) => routinesByCategory[cat].length > 0
    ).map((cat) => {
      const total = routinesByCategory[cat].length
      const completed = completedCountByCategory[cat]
      return { category: cat, done: total > 0 && completed === total }
    })
  }, [activeMemberId, routinesByCategory, completedCountByCategory])

  const stampBoardNode =
    stampCategories.length > 0 ? (
      <StampBoard
        memberId={activeMemberId}
        date={today}
        refreshKey={stampRefreshKey}
        categories={stampCategories}
      />
    ) : null

  useEffect(() => {
    if (loading || !activeMemberId) return
    const key = `${activeMemberId}|${today}`
    if (stampMemberKeyRef.current !== key) {
      stampMemberKeyRef.current = key
      setPrevCompletedByCategory(completedCountByCategory)
      return
    }

    for (const cat of ROUTINE_CATEGORIES) {
      const total = routinesByCategory[cat].length
      if (total === 0) continue
      const completed = completedCountByCategory[cat]
      if (
        completed === total &&
        prevCompletedByCategory[cat] < total
      ) {
        setStampModal({ open: true, category: cat })
        break
      }
    }
    setPrevCompletedByCategory(completedCountByCategory)
  }, [
    loading,
    activeMemberId,
    today,
    completedCountByCategory,
    routinesByCategory,
    prevCompletedByCategory,
  ])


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

  // モーダル表示中は Esc で閉じる
  useEffect(() => {
    if (!addOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeAddModal()
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [addOpen, closeAddModal])

  // クイック追加：スプレッドシートへ保存しルーティン一覧を再取得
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
    const viewer = members.find((m) => m.id === activeMemberId)
    const audience = viewer?.role === "adult" ? "大人共通" : "子ども共通"
    setAddSaving(true)
    setAddError("")
    try {
      const order = nextOrderInCategory(routines, quickCategory)
      const res = await postRoutine({
        category: quickCategory,
        taskName: name,
        order,
        estimatedTime: quickTaskTime.trim(),
        audience,
        assignedMemberIds: [activeMemberId],
      })
      const data = (await res.json()) as { error?: string; success?: boolean }
      if (!res.ok || data.error || data.success === false) {
        setAddError(data.error ? String(data.error) : "追加できませんでした")
        return
      }
      const list = await fetchRoutines()
      setRoutines(Array.isArray(list) ? list : [])
      categoryManuallySelectedRef.current = true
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

      <div className="flex-1 flex flex-col overflow-hidden bg-[#F8FAFC]">
        {isAdultViewer ? (
          <AdultRoutineScreen
            formatTodayLabel={formatToday()}
            memberTabs={routineViewerMembers}
            activeMemberId={activeMemberId}
            onMemberChange={setActiveMemberId}
            activeCategory={activeCategory}
            onCategoryChange={handleCategoryChange}
            routinesByCategory={routinesByCategory}
            completedMap={completedMap}
            onToggle={handleToggle}
            onReset={handleReset}
            loading={loading}
            stampBoard={stampBoardNode}
          />
        ) : (
          <>
            {/* 共通ヘッダー（子ども向けダッシュボード） */}
            <PageHeader
              title="今日のルーティン"
              subtitle="ひとつずつ、できたを記録する"
              right={
                <div className="flex items-center gap-3">
                  <CircleProgress completed={completedCount} total={activeRoutines.length} />
                  <button
                    type="button"
                    onClick={() => setMemoOpen(true)}
                    className="flex items-center gap-1 text-sm text-gray-400 transition-colors hover:text-indigo-500"
                  >
                    <StickyNote size={14} />
                    メモ
                  </button>
                  <button
                    type="button"
                    onClick={handleReset}
                    className="flex items-center gap-1.5 text-xs text-gray-400 hover:text-gray-600 transition-colors"
                  >
                    <RotateCcw size={13} />
                    リセット
                  </button>
                </div>
              }
            />

            {/* メンバー切替（子ども優先の既定選択・大人も切替可能） */}
            {routineViewerMembers.length > 0 && (
              <div className="bg-white border-b border-gray-50 px-6 py-3 flex gap-2 shrink-0 overflow-x-auto">
                {routineViewerMembers.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setActiveMemberId(m.id)}
                    className={`
                  shrink-0 rounded-full px-5 py-2 text-sm font-medium leading-tight
                  transition-all duration-150
                  ${activeMemberId === m.id
                    ? `${MEMBER_CHIP_500[m.color] ?? "bg-gray-400"} text-white shadow-sm`
                    : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                  }
                `}
                  >
                    {m.name}
                  </button>
                ))}
              </div>
            )}

            {stampBoardNode}

            {/* 時間帯タブ */}
            <div className="flex gap-2 px-6 pt-4 pb-2 bg-white border-b border-gray-100 shrink-0 overflow-x-auto">
              {ROUTINE_CATEGORIES.map((cat) => {
                const list = routinesByCategory[cat]
                const count = list.length
                const completed = list.filter((r) => completedMap[`${activeMemberId}-${r.id}`]).length
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => handleCategoryChange(cat)}
                    className={`
                  flex shrink-0 items-center gap-2 rounded-full px-5 py-2 text-sm font-medium
                  transition-all duration-200
                  ${activeCategory === cat
                    ? "bg-[#1F2A44] text-white shadow-sm"
                    : "bg-gray-100 text-gray-400 hover:bg-gray-200"
                  }
                `}
                  >
                    {cat === "朝" ? <Sun size={14} /> : cat === "帰宅後" ? <Moon size={14} /> : <List size={14} />}
                    {cat === "朝" ? "朝のルーティーン" : cat === "帰宅後" ? "帰宅後のルーティーン" : "その他のルーティーン"}
                    <span className={`
                  text-xs px-1.5 py-0.5 rounded-full
                  ${activeCategory === cat
                    ? "bg-white/20 text-white"
                    : "bg-gray-200 text-gray-400"
                  }
                `}>
                      {completed}/{count}
                    </span>
                  </button>
                )
              })}
            </div>

            {/* メインコンテンツ */}
            <main className="flex-1 overflow-y-auto">
              {loading ? (
                <div className="flex items-center justify-center h-64">
                  <Loader2 className="animate-spin text-[#F472B6] w-8 h-8" />
                </div>
              ) : (
                <div className="px-6 py-6 max-w-2xl">
                  <section>
                    {activeRoutines.map((routine) => (
                      <RoutineCard
                        key={routine.id}
                        routine={routine}
                        completed={completedMap[`${activeMemberId}-${routine.id}`] ?? false}
                        onToggle={handleToggle}
                      />
                    ))}
                    {activeRoutines.length === 0 && (
                      <p className="text-center text-gray-400 text-sm mt-8">
                        ルーティンがありません
                      </p>
                    )}
                  </section>
                </div>
              )}
            </main>
          </>
        )}
        {/* クイック追加モーダル（子ども・大人ビュー共通） */}
        {addOpen && (
          <div
            className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 sm:items-center"
            onClick={closeAddModal}
            role="presentation"
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="quick-add-title"
              className="w-full max-w-md rounded-2xl border border-gray-100 bg-white p-5 shadow-xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="mb-4 flex items-start justify-between gap-2">
                <h2 id="quick-add-title" className="text-lg font-bold text-[#1F2A44]">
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
                {isAdultViewer
                  ? `選択中の「${activeMember?.name ?? "メンバー"}」の大人のタスク一覧に表示されます（保存時は「大人共通」として登録されます）。細かい表示設定は設定のタスク管理から変更できます。`
                  : `選択中の「${activeMember?.name ?? "メンバー"}」の今日のルーティン一覧に表示されます（保存時は「子ども共通」として登録されます）。細かい表示設定は設定のタスク管理から変更できます。`}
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
                    placeholder={isAdultViewer ? "例: ゴミ出し" : "例: 着替える"}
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
                    className="min-h-[44px] flex-1 rounded-xl bg-[#F472B6] px-4 py-2 text-sm font-medium text-white transition-colors hover:brightness-105 disabled:opacity-50 sm:min-h-0 sm:flex-none"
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
      </div>

      {/* FAB（子ども・大人ビュー共通） */}
      {!loading && routineViewerMembers.length > 0 && activeMemberId && (
      <button
        type="button"
        onClick={openAddModal}
        className="fixed bottom-20 lg:bottom-6 right-6 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-[#F472B6] shadow-lg transition-all hover:brightness-105 active:scale-95"
        aria-label="タスクを追加"
      >
        <Plus className="h-6 w-6 text-white" />
      </button>
      )}

      {!isAdultViewer && (
        <MemoPanel
          targetType="today"
          targetId={activeMemberId}
          date={today}
          isOpen={memoOpen}
          onClose={() => setMemoOpen(false)}
        />
      )}

      <StampModal
        isOpen={stampModal.open}
        category={stampModal.category}
        memberId={activeMemberId}
        memberName={activeMember?.name ?? ""}
        date={today}
        onSaved={() => setStampRefreshKey((k) => k + 1)}
        onClose={() => {
          setStampModal((prev) => ({ ...prev, open: false }))
          setStampRefreshKey((k) => k + 1)
        }}
      />
    </div>
  )
}
