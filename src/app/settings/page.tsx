"use client"

import { useState, useEffect, useCallback, useMemo } from "react"
import { Users2, Pencil, Trash2, Loader2, X, Clock, Plus, CircleHelp } from "lucide-react"
import { Member, MemberTime, Routine, Category, type RoutineAudience } from "@/types/routine"
import { Sidebar } from "@/components/Sidebar"
import { PageHeader } from "@/components/PageHeader"
import { AppToast } from "@/components/AppToast"
import { formatEstimatedTimeForDisplay } from "@/lib/formatEstimatedTime"
import {
  ROUTINE_CATEGORIES,
  ROUTINE_CATEGORY_LABEL,
  buildRoutineSections,
  nextOrderInCategory,
  compareByEstimatedTime,
  type RoutineListFilter,
} from "@/lib/routineOrder"
import { effectiveRoutineAudience, routineVisibleForViewer } from "@/lib/routineVisibility"
import {
  MEMBER_COLOR_OPTIONS,
  MEMBER_CHIP_400,
  MEMBER_RING,
  MEMBER_COLOR_LABEL,
  coerceMemberAccentForForm,
  type MemberAccentId,
} from "@/lib/memberColors"
import {
  fetchMembers,
  fetchRoutines,
  fetchMemberTimes,
  postMember,
  putMember,
  deleteMember as apiDeleteMember,
  postRoutine,
  putRoutine,
  postMemberTime,
  deleteMemberTime,
} from "@/lib/apiClient"

type ColorOption = MemberAccentId
const COLORS = MEMBER_COLOR_OPTIONS

type MemberFormState = { name: string; color: ColorOption; order: number; role: Member["role"] }
const emptyMemberForm: MemberFormState = { name: "", color: "indigo", order: 1, role: "child" }

/** 目安時刻: 共通シート値のみ / メンバーごとの上書き（子ども・大人どちらでも可） */
type TaskTargetScope = "common" | "perMember"

type RoutineForm = {
  category: Category
  taskName: string
  order: number
  estimatedTime: string
  audience: RoutineAudience
  assignedMemberIds: string[]
}

const routineEmptyForm: RoutineForm = {
  category: "朝",
  taskName: "",
  order: 1,
  estimatedTime: "",
  audience: "子ども共通",
  assignedMemberIds: [],
}

/** 設定画面のタスク一覧用ソート（カテゴリ→表示順） */
function sortRoutinesForSettings(data: Routine[]): Routine[] {
  return [...data].sort((a, b) => {
    const ai = ROUTINE_CATEGORIES.indexOf(a.category)
    const bi = ROUTINE_CATEGORIES.indexOf(b.category)
    const acat = ai === -1 ? ROUTINE_CATEGORIES.length : ai
    const bcat = bi === -1 ? ROUTINE_CATEGORIES.length : bi
    if (acat !== bcat) return acat - bcat
    return a.order - b.order || a.id.localeCompare(b.id)
  })
}

/** fetch の JSON を安全に解釈（本文が空・不正なときは失敗扱い） */
async function parseJsonSafe(res: Response): Promise<{ ok: true; data: Record<string, unknown> } | { ok: false }> {
  const text = await res.text()
  if (!text.trim()) return { ok: false }
  try {
    return { ok: true, data: JSON.parse(text) as Record<string, unknown> }
  } catch {
    return { ok: false }
  }
}

export default function SettingsPage() {
  // タブ
  const [activeTab, setActiveTab] = useState<"members" | "tasks">("members")

  // メンバー管理
  const [members, setMembers]     = useState<Member[]>([])
  const [loading, setLoading]     = useState(true)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [form, setForm]           = useState<MemberFormState>(emptyMemberForm)

  // タスク管理
  const [routines, setRoutines]               = useState<Routine[]>([])
  const [memberTimes, setMemberTimes]         = useState<MemberTime[]>([])
  const [selectedMemberId, setSelectedMemberId] = useState<string>("")
  const [editingRoutineId, setEditingRoutineId] = useState<string | null>(null)
  const [routineForm, setRoutineForm]         = useState<RoutineForm>(routineEmptyForm)
  const [memberTimeInput, setMemberTimeInput] = useState<string>("")
  const [toast, setToast] = useState<{ message: string; variant: "success" | "error" } | null>(null)
  const [taskFilter, setTaskFilter] = useState<RoutineListFilter>("all")
  const [taskSort, setTaskSort] = useState<"sheet" | "time">("sheet")
  const [reordering, setReordering] = useState(false)
  const [taskSaving, setTaskSaving] = useState(false)
  /** タスクフォーム: 共通＝全員のルーティン／子ども指定＝個別目安時間の対象 */
  const [taskTargetScope, setTaskTargetScope] = useState<TaskTargetScope>("common")
  /** 個別目安時間を付けるメンバー（taskTargetScope が perMember のとき） */
  const [taskFormMemberId, setTaskFormMemberId] = useState<string>("")
  /** タスク追加・編集パネル（一覧を広く使うためドロワー表示） */
  const [taskEditorOpen, setTaskEditorOpen] = useState(false)
  /** メンバー追加・編集パネル */
  const [memberEditorOpen, setMemberEditorOpen] = useState(false)

  const dismissToast = useCallback(() => setToast(null), [])
  const showToast = useCallback((message: string, variant: "success" | "error" = "success") => {
    setToast({ message, variant })
  }, [])

  // 初回ロード
  useEffect(() => {
    Promise.all([fetchMembers(), fetchRoutines()]).then(([memberData, routineData]) => {
      setMembers(Array.isArray(memberData) ? memberData : [])
      setRoutines(sortRoutinesForSettings(Array.isArray(routineData) ? routineData : []))
      setLoading(false)
    })
  }, [])

  // メンバー選択時に個別時間を取得（setState は .then 内で非同期に実行）
  useEffect(() => {
    if (!selectedMemberId) return
    let cancelled = false
    void fetchMemberTimes(selectedMemberId).then((rows) => {
      if (cancelled) return
      setMemberTimes(rows)
    })
    return () => {
      cancelled = true
    }
  }, [selectedMemberId])

  // 個別目安の対象メンバーが一覧から消えたら共通に戻す
  useEffect(() => {
    if (taskTargetScope !== "perMember" || !taskFormMemberId.trim()) return
    if (!members.some((m) => m.id === taskFormMemberId)) {
      queueMicrotask(() => {
        setTaskTargetScope("common")
        setTaskFormMemberId("")
      })
    }
  }, [members, taskTargetScope, taskFormMemberId])

  // 表示順は手入力せず、新規は種別ごとの末尾、編集で種別変更時は移動先の末尾へ自動
  useEffect(() => {
    const syncOrder = () => {
      if (editingRoutineId) {
        const ex = routines.find((r) => r.id === editingRoutineId)
        if (!ex) return
        if (routineForm.category === ex.category) {
          setRoutineForm((prev) => (prev.order === ex.order ? prev : { ...prev, order: ex.order }))
        } else {
          const next = nextOrderInCategory(routines, routineForm.category, editingRoutineId)
          setRoutineForm((prev) => (prev.order === next ? prev : { ...prev, order: next }))
        }
        return
      }
      const next = nextOrderInCategory(routines, routineForm.category)
      setRoutineForm((prev) => (prev.order === next ? prev : { ...prev, order: next }))
    }
    queueMicrotask(syncOrder)
  }, [editingRoutineId, routineForm.category, routines])

  const reloadRoutines = async () => {
    const data = await fetchRoutines()
    setRoutines(sortRoutinesForSettings(Array.isArray(data) ? data : []))
  }

  const reloadMemberTimes = async () => {
    if (!selectedMemberId) return
    setMemberTimes(await fetchMemberTimes(selectedMemberId))
  }

  const childMembers = members.filter((m) => m.role === "child")
  const adultMembers = members.filter((m) => m.role === "adult")
  const taskFormMember = members.find((m) => m.id === taskFormMemberId)

  // タスクフォーム「表示する人」チェックボックスの対象メンバー一覧
  const routinePickMembers = useMemo((): Member[] => {
    if (routineForm.audience === "子ども共通") return childMembers
    if (routineForm.audience === "大人共通") return adultMembers
    return members
  }, [routineForm.audience, members, childMembers, adultMembers])
  // 個別時間の保存・削除・一覧照合に使うメンバーID（フォームの対象者を優先）
  const effectiveMemberIdForMemberTime =
    taskTargetScope === "perMember" && taskFormMemberId.trim()
      ? taskFormMemberId.trim()
      : selectedMemberId

  // ホーム表示の対象者チェックをトグル（空＝その区分内の全員）
  const toggleRoutineAssignedMember = (memberId: string) => {
    setRoutineForm((prev) => {
      const next = new Set(prev.assignedMemberIds)
      if (next.has(memberId)) next.delete(memberId)
      else next.add(memberId)
      return { ...prev, assignedMemberIds: Array.from(next) }
    })
  }

  // タスク編集パネルを閉じてフォームを初期化
  const closeTaskEditor = useCallback(() => {
    setTaskEditorOpen(false)
    setEditingRoutineId(null)
    setRoutineForm(routineEmptyForm)
    setMemberTimeInput("")
    setTaskTargetScope("common")
    setTaskFormMemberId("")
  }, [])

  // 新規タスク用にパネルを開く（一覧上のメンバー選択に合わせて初期値を揃える）
  const openNewRoutinePanel = useCallback(() => {
    setEditingRoutineId(null)
    setMemberTimeInput("")
    if (selectedMemberId) {
      const sel = members.find((x) => x.id === selectedMemberId)
      setTaskTargetScope("perMember")
      setTaskFormMemberId(selectedMemberId)
      setRoutineForm({
        ...routineEmptyForm,
        audience: sel?.role === "adult" ? "大人共通" : "子ども共通",
      })
    } else {
      setTaskTargetScope("common")
      setTaskFormMemberId("")
      setRoutineForm(routineEmptyForm)
    }
    setTaskEditorOpen(true)
  }, [members, selectedMemberId])

  // メンバー編集パネルを閉じる
  const closeMemberEditor = useCallback(() => {
    setMemberEditorOpen(false)
    setEditingId(null)
    setForm(emptyMemberForm)
  }, [])

  const openNewMemberPanel = useCallback(() => {
    setEditingId(null)
    const nextOrder = members.length === 0 ? 1 : Math.max(...members.map((m) => m.order), 0) + 1
    setForm({ ...emptyMemberForm, order: nextOrder })
    setMemberEditorOpen(true)
  }, [members])

  // --- メンバー操作 ---
  const handleAdd = async () => {
    if (!form.name.trim()) return
    const res = await postMember(form)
    const data = (await res.json()) as { error?: string }
    if (!res.ok || data.error) {
      showToast(data.error ? String(data.error) : "追加できませんでした", "error")
      return
    }
    setMembers(await fetchMembers())
    closeMemberEditor()
    showToast("メンバーを追加")
  }

  const handleUpdate = async () => {
    if (!form.name.trim() || !editingId) return
    const res = await putMember({ id: editingId, ...form })
    const data = (await res.json()) as { error?: string }
    if (!res.ok || data.error) {
      showToast(data.error ? String(data.error) : "更新できませんでした", "error")
      return
    }
    setMembers(await fetchMembers())
    closeMemberEditor()
    showToast("メンバーを更新")
  }

  const handleDelete = async (id: string) => {
    const res = await apiDeleteMember(id)
    const data = (await res.json()) as { error?: string }
    if (!res.ok || data.error) {
      showToast(data.error ? String(data.error) : "削除できませんでした", "error")
      return
    }
    setMembers(await fetchMembers())
    if (editingId === id) closeMemberEditor()
    showToast("メンバーを削除")
  }

  const handleEdit = (member: Member) => {
    setEditingId(member.id)
    setForm({
      name:  member.name,
      color: coerceMemberAccentForForm(member.color),
      order: member.order,
      role:  member.role === "adult" ? "adult" : "child",
    })
    setMemberEditorOpen(true)
  }

  // --- タスク操作（新規は共通＋個別時間を1ボタンで連続保存可能） ---
  const handleAddRoutine = async () => {
    if (!routineForm.taskName.trim()) return
    if (routineForm.audience === "個別" && routineForm.assignedMemberIds.length === 0) {
      showToast("個別はメンバーを1人以上選択", "error")
      return
    }
    if (taskTargetScope === "perMember" && memberTimeInput.trim() && !taskFormMemberId.trim()) {
      showToast("個別時間: 対象者を選択", "error")
      return
    }
    setTaskSaving(true)
    try {
      const orderToSave = nextOrderInCategory(routines, routineForm.category)
      const res = await postRoutine({
        category: routineForm.category,
        taskName: routineForm.taskName,
        order: orderToSave,
        estimatedTime: routineForm.estimatedTime || "",
        audience: routineForm.audience,
        assignedMemberIds: routineForm.assignedMemberIds,
      })
      const parsed = await parseJsonSafe(res)
      if (!parsed.ok) {
        showToast("応答を読み取れません", "error")
        return
      }
      const data = parsed.data as { success?: boolean; id?: string; error?: string }
      if (!res.ok || data.error || data.success === false) {
        showToast(data.error ? String(data.error) : "追加できませんでした", "error")
        return
      }
      if (!data.id) {
        showToast("保存を確認できません", "error")
        return
      }
      const newId = String(data.id)
      const memberIdForSave =
        taskTargetScope === "perMember" && taskFormMemberId.trim() ? taskFormMemberId.trim() : ""
      if (memberIdForSave && memberTimeInput.trim() && newId) {
        const mtRes = await postMemberTime({
          memberId: memberIdForSave,
          routineId: newId,
          estimatedTime: memberTimeInput,
        })
        const mtParsed = await parseJsonSafe(mtRes)
        if (!mtParsed.ok) {
          await reloadRoutines()
          await reloadMemberTimes()
          closeTaskEditor()
          showToast("タスクは追加済・個別時間は未確認", "error")
          return
        }
        const mtData = mtParsed.data as { error?: string; success?: boolean }
        if (!mtRes.ok || mtData.error || mtData.success === false) {
          await reloadRoutines()
          await reloadMemberTimes()
          closeTaskEditor()
          showToast(
            mtData.error ? String(mtData.error) : "タスク追加済・個別時間は失敗",
            "error"
          )
          return
        }
      }
      const savedMemberTime = !!(memberIdForSave && memberTimeInput.trim())
      await reloadRoutines()
      if (memberIdForSave) setSelectedMemberId(memberIdForSave)
      await reloadMemberTimes()
      closeTaskEditor()
      if (savedMemberTime) {
        showToast("タスク＋個別時間を追加")
      } else {
        showToast("タスクを追加")
      }
    } finally {
      setTaskSaving(false)
    }
  }

  const handleUpdateRoutine = async () => {
    if (!routineForm.taskName.trim() || !editingRoutineId) return
    if (routineForm.audience === "個別" && routineForm.assignedMemberIds.length === 0) {
      showToast("個別はメンバーを1人以上選択", "error")
      return
    }
    if (taskTargetScope === "perMember" && memberTimeInput.trim() && !taskFormMemberId.trim()) {
      showToast("個別時間: 対象者を選択", "error")
      return
    }
    setTaskSaving(true)
    try {
      const existing = routines.find((r) => r.id === editingRoutineId)
      let orderToSave = routineForm.order
      if (existing) {
        if (routineForm.category === existing.category) {
          orderToSave = existing.order
        } else {
          orderToSave = nextOrderInCategory(routines, routineForm.category, editingRoutineId)
        }
      }
      const res = await putRoutine({
        id: editingRoutineId,
        category: routineForm.category,
        taskName: routineForm.taskName,
        order: orderToSave,
        estimatedTime: routineForm.estimatedTime || "",
        audience: routineForm.audience,
        assignedMemberIds: routineForm.assignedMemberIds,
      })
      const parsed = await parseJsonSafe(res)
      if (!parsed.ok) {
        showToast("応答を読み取れません", "error")
        return
      }
      const data = parsed.data as { error?: string; success?: boolean }
      if (!res.ok || data.error || data.success === false) {
        showToast(data.error ? String(data.error) : "更新できませんでした", "error")
        return
      }
      const memberIdForSave =
        taskTargetScope === "perMember" && taskFormMemberId.trim() ? taskFormMemberId.trim() : ""
      let memberSaved = false
      if (memberIdForSave && memberTimeInput.trim()) {
        const mtRes = await postMemberTime({
          memberId: memberIdForSave,
          routineId: editingRoutineId,
          estimatedTime: memberTimeInput,
        })
        const mtParsed = await parseJsonSafe(mtRes)
        if (!mtParsed.ok) {
          await reloadRoutines()
          await reloadMemberTimes()
          showToast("タスクは更新済・個別時間は未確認", "error")
          return
        }
        const mtData = mtParsed.data as { error?: string; success?: boolean }
        if (!mtRes.ok || mtData.error || mtData.success === false) {
          await reloadRoutines()
          await reloadMemberTimes()
          showToast(
            mtData.error ? String(mtData.error) : "タスク更新済・個別時間は失敗",
            "error"
          )
          return
        }
        memberSaved = true
      }
      await reloadRoutines()
      if (memberIdForSave) setSelectedMemberId(memberIdForSave)
      await reloadMemberTimes()
      closeTaskEditor()
      showToast(memberSaved ? "タスク＋個別時間を保存" : "タスクを保存")
    } finally {
      setTaskSaving(false)
    }
  }

  const handleDeleteMemberTime = async () => {
    if (!editingRoutineId) return
    const mid = effectiveMemberIdForMemberTime
    if (!mid) {
      showToast("対象メンバーを選択してください", "error")
      return
    }
    const res = await deleteMemberTime({
      memberId: mid,
      routineId: editingRoutineId,
    })
    const parsed = await parseJsonSafe(res)
    if (!parsed.ok) {
      showToast("応答を読み取れません", "error")
      return
    }
    const data = parsed.data as { error?: string; success?: boolean }
    if (!res.ok || data.error || data.success === false) {
      showToast(data.error ? String(data.error) : "リセットできませんでした", "error")
      return
    }
    await reloadMemberTimes()
    setMemberTimeInput("")
    showToast("個別時間をリセット")
  }

  // 選択した種別のタスクを目安時間順に並べ、表示順をシートへ保存
  const applyTimeOrderForCategory = async (cat: Category) => {
    const sorted = [...routines.filter((r) => r.category === cat)].sort(compareByEstimatedTime)
    setReordering(true)
    try {
      for (let i = 0; i < sorted.length; i++) {
        const r = sorted[i]
        const newOrder = i + 1
        if (r.order === newOrder) continue
        const res = await putRoutine({
          id: r.id,
          category: r.category,
          taskName: r.taskName,
          order: newOrder,
          estimatedTime: r.estimatedTime ?? "",
          audience: effectiveRoutineAudience(r),
          assignedMemberIds: r.assignedMemberIds ?? [],
        })
        const parsed = await parseJsonSafe(res)
        if (!parsed.ok) {
          showToast("並べ替え: 応答エラー", "error")
          await reloadRoutines()
          return
        }
        const data = parsed.data as { error?: string; success?: boolean }
        if (!res.ok || data.error || data.success === false) {
          showToast(data.error ? String(data.error) : "並べ替えを保存できません", "error")
          await reloadRoutines()
          return
        }
      }
      await reloadRoutines()
      showToast(`${ROUTINE_CATEGORY_LABEL[cat]}を時刻順で保存`)
    } finally {
      setReordering(false)
    }
  }

  const selectedMemberForTaskList = useMemo(
    () => (selectedMemberId ? members.find((m) => m.id === selectedMemberId) : undefined),
    [members, selectedMemberId]
  )

  const routinesForTaskList = useMemo(() => {
    if (!selectedMemberForTaskList) return routines
    return routines.filter((r) => routineVisibleForViewer(r, selectedMemberForTaskList))
  }, [routines, selectedMemberForTaskList])

  const taskSections = useMemo(
    () => buildRoutineSections(routinesForTaskList, taskFilter, taskSort),
    [routinesForTaskList, taskFilter, taskSort]
  )

  return (
    <div className="relative flex h-[100dvh] max-h-[100dvh] overflow-hidden">
      <div className="hidden shrink-0 lg:block">
        <Sidebar />
      </div>

      <div className="flex min-w-0 flex-1 flex-col overflow-hidden bg-gray-50">
        <PageHeader title="設定" subtitle="アプリ設定" />

        <main className="flex-1 overflow-y-auto px-4 py-4 sm:px-6 sm:py-6">
          <div className="mx-auto w-full max-w-5xl">

            {/* タブ切替 */}
            <div className="mb-6 flex flex-wrap gap-2">
              {(["members", "tasks"] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => {
                    if (tab === "members") closeTaskEditor()
                    if (tab === "tasks") closeMemberEditor()
                    setActiveTab(tab)
                  }}
                  className={`min-h-[44px] rounded-full px-5 py-2 text-sm font-medium transition-all sm:min-h-0
                    ${activeTab === tab
                      ? "bg-[#1F2A44] text-white"
                      : "bg-gray-100 text-gray-500"}`}
                >
                  {tab === "members" ? "メンバー管理" : "タスク管理"}
                </button>
              ))}
            </div>

            {/* メンバー管理：一覧優先・追加・編集はドロワー */}
            {activeTab === "members" && (
              <>
                <div className="flex flex-col gap-3">
                  <div className="flex flex-col gap-3 rounded-xl border border-gray-100 bg-white p-3 shadow-sm sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
                    <div className="flex min-w-0 items-center gap-2">
                      <Users2 className="h-5 w-5 shrink-0 text-indigo-500" aria-hidden />
                      <div>
                        <h2 className="text-base font-semibold text-gray-800">家族メンバー</h2>
                        <p className="text-xs text-gray-500">
                          行をタップで編集
                          <span className="text-gray-300"> · </span>
                          予定の担当者に使います
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={openNewMemberPanel}
                      className="inline-flex min-h-[44px] w-full shrink-0 items-center justify-center gap-2 rounded-xl bg-[#1F2A44] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#2a3859] sm:w-auto sm:min-h-0"
                    >
                      <Plus className="h-4 w-4 shrink-0" aria-hidden />
                      メンバーを追加
                    </button>
                  </div>

                  {loading ? (
                    <div className="flex h-28 items-center justify-center rounded-xl border border-gray-100 bg-white">
                      <Loader2 className="h-8 w-8 animate-spin text-indigo-400" />
                    </div>
                  ) : members.length === 0 ? (
                    <p className="rounded-xl border border-dashed border-gray-200 bg-white py-10 text-center text-sm text-gray-400">
                      メンバーが登録されていません
                    </p>
                  ) : (
                    <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                      {members.map((member) => {
                        const color = MEMBER_CHIP_400[member.color] ? member.color : "indigo"
                        return (
                          <li key={member.id} className="relative">
                            <div
                              className={`flex items-center gap-2 rounded-xl border bg-white p-2.5 shadow-sm transition-colors sm:p-3
                                ${editingId === member.id && memberEditorOpen ? "border-indigo-300 ring-1 ring-indigo-100" : "border-gray-100 hover:border-gray-200"}`}
                            >
                              <button
                                type="button"
                                onClick={() => handleEdit(member)}
                                className="flex min-w-0 flex-1 items-center gap-2.5 text-left sm:gap-3"
                              >
                                <div
                                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-bold text-white sm:h-11 sm:w-11 sm:text-base ${MEMBER_CHIP_400[color]}`}
                                >
                                  {member.name.charAt(0)}
                                </div>
                                <div className="min-w-0 flex-1">
                                  <p className="truncate font-medium text-gray-800">{member.name}</p>
                                  <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                                      {member.role === "adult" ? "大人" : "子ども"}
                                    </span>
                                    <span className="text-[11px] tabular-nums text-gray-400">順 {member.order}</span>
                                  </div>
                                </div>
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleDelete(member.id)}
                                className="min-h-[44px] min-w-[44px] shrink-0 rounded-lg p-2 text-gray-300 transition-colors hover:bg-red-50 hover:text-red-500 sm:min-h-0 sm:min-w-0"
                                aria-label="削除"
                              >
                                <Trash2 size={16} />
                              </button>
                            </div>
                          </li>
                        )
                      })}
                    </ul>
                  )}
                </div>

                {memberEditorOpen && (
                  <>
                    <button
                      type="button"
                      className="fixed inset-0 z-40 bg-black/40"
                      aria-label="編集パネルを閉じる"
                      onClick={closeMemberEditor}
                    />
                    <aside
                      className="fixed inset-x-0 bottom-0 z-50 flex max-h-[min(92dvh,880px)] flex-col rounded-t-2xl border border-gray-100 bg-white shadow-2xl lg:inset-y-0 lg:left-auto lg:right-0 lg:max-h-none lg:w-full lg:max-w-md lg:rounded-none lg:border-l lg:border-t-0"
                      role="dialog"
                      aria-modal="true"
                      aria-labelledby="member-editor-title"
                    >
                      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-gray-100 px-4 py-3">
                        <h3 id="member-editor-title" className="text-base font-semibold text-gray-800">
                          {editingId ? "メンバーを編集" : "メンバーを追加"}
                        </h3>
                        <button
                          type="button"
                          onClick={closeMemberEditor}
                          className="rounded-lg p-2 text-gray-500 hover:bg-gray-100"
                          aria-label="閉じる"
                        >
                          <X className="h-5 w-5" />
                        </button>
                      </div>

                      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4">
                        <details className="group mb-4 rounded-xl border border-gray-100 bg-slate-50/60 px-3 py-2 text-xs text-slate-600">
                          <summary className="flex cursor-pointer list-none items-center gap-2 font-medium text-slate-700 marker:content-none [&::-webkit-details-marker]:hidden">
                            <CircleHelp className="h-4 w-4 shrink-0 text-slate-400" aria-hidden />
                            「区分」について
                          </summary>
                          <p className="mt-2 leading-relaxed">
                            <strong className="text-slate-700">子ども</strong>
                            は今日のルーティンなどメイン画面向け。
                            <strong className="text-slate-700">大人</strong>
                            は「大人のタスク」ページの対象になります。予定の担当者としても選べます。
                          </p>
                        </details>

                        <div className="flex flex-col gap-4">
                          <div>
                            <label htmlFor="member-name" className="mb-1 block text-xs font-medium text-gray-600">
                              表示名
                            </label>
                            <input
                              id="member-name"
                              type="text"
                              placeholder="例: ママ"
                              value={form.name}
                              onChange={(e) => setForm({ ...form, name: e.target.value })}
                              className="min-h-[44px] w-full rounded-xl border border-gray-200 px-3 py-2 text-sm text-gray-700 sm:min-h-0"
                            />
                          </div>

                          <div>
                            <p className="mb-2 text-xs font-medium text-gray-600">カラー</p>
                            <div className="flex flex-wrap gap-2">
                              {COLORS.map((c) => (
                                <button
                                  key={c}
                                  type="button"
                                  title={MEMBER_COLOR_LABEL[c]}
                                  onClick={() => setForm({ ...form, color: c })}
                                  className={`h-9 w-9 shrink-0 rounded-full sm:h-10 sm:w-10 ${MEMBER_CHIP_400[c]} transition-all ${
                                    form.color === c ? `ring-2 ring-offset-2 ${MEMBER_RING[c]}` : ""
                                  }`}
                                  aria-label={`カラー ${MEMBER_COLOR_LABEL[c]}`}
                                />
                              ))}
                            </div>
                          </div>

                          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                            <fieldset className="rounded-xl border border-gray-100 bg-gray-50/80 px-3 py-2.5 sm:py-3">
                              <legend className="px-1 text-xs font-medium text-gray-500">区分</legend>
                              <div className="mt-1 flex flex-wrap gap-3">
                                <label className="flex cursor-pointer items-center gap-2 text-sm text-gray-700">
                                  <input
                                    type="radio"
                                    name="memberRoleDrawer"
                                    className="h-4 w-4 accent-indigo-600"
                                    checked={form.role === "child"}
                                    onChange={() => setForm({ ...form, role: "child" })}
                                  />
                                  子ども
                                </label>
                                <label className="flex cursor-pointer items-center gap-2 text-sm text-gray-700">
                                  <input
                                    type="radio"
                                    name="memberRoleDrawer"
                                    className="h-4 w-4 accent-indigo-600"
                                    checked={form.role === "adult"}
                                    onChange={() => setForm({ ...form, role: "adult" })}
                                  />
                                  大人
                                </label>
                              </div>
                            </fieldset>
                            <div>
                              <label htmlFor="member-order-drawer" className="mb-1 block text-xs font-medium text-gray-500">
                                並び順
                              </label>
                              <input
                                id="member-order-drawer"
                                type="number"
                                min={1}
                                value={form.order}
                                onChange={(e) => setForm({ ...form, order: Number(e.target.value) })}
                                className="min-h-[44px] w-full rounded-xl border border-gray-200 px-3 py-2 text-sm text-gray-700 sm:min-h-0"
                              />
                            </div>
                          </div>

                          <div className="flex flex-wrap gap-2 border-t border-gray-100 pt-3">
                            {editingId ? (
                              <>
                                <button
                                  type="button"
                                  onClick={() => void handleUpdate()}
                                  className="min-h-[44px] flex-1 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-indigo-700 sm:flex-none sm:min-h-0"
                                >
                                  更新
                                </button>
                                <button
                                  type="button"
                                  onClick={closeMemberEditor}
                                  className="min-h-[44px] rounded-xl bg-gray-100 px-4 py-2.5 text-sm font-medium text-gray-600 transition-colors hover:bg-gray-200 sm:min-h-0"
                                >
                                  キャンセル
                                </button>
                              </>
                            ) : (
                              <button
                                type="button"
                                onClick={() => void handleAdd()}
                                className="min-h-[44px] w-full rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-indigo-700 sm:min-h-0"
                              >
                                追加する
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    </aside>
                  </>
                )}
              </>
            )}

            {/* タスク管理：一覧優先・追加・編集はドロワー */}
            {activeTab === "tasks" && (
              <>
                {members.length > 0 && (
                  <div className="mb-3 flex flex-col gap-2 sm:mb-4">
                    <div className="text-xs text-gray-500">
                      <span className="font-medium text-gray-700">一覧の視点</span>
                      <span className="text-gray-400"> · </span>
                      メンバーを選ぶとその人のホームに出るタスクだけ表示（もう一度で全員）
                    </div>
                    <div className="flex flex-wrap gap-2">
                    {members.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => {
                          const next = m.id === selectedMemberId ? "" : m.id
                          setSelectedMemberId(next)
                          setEditingRoutineId(null)
                          setMemberTimeInput("")
                          setTaskEditorOpen(false)
                          if (next) {
                            const sel = members.find((x) => x.id === next)
                            setTaskTargetScope("perMember")
                            setTaskFormMemberId(next)
                            setRoutineForm({
                              ...routineEmptyForm,
                              audience: sel?.role === "adult" ? "大人共通" : "子ども共通",
                            })
                          } else {
                            setTaskTargetScope("common")
                            setTaskFormMemberId("")
                            setRoutineForm(routineEmptyForm)
                          }
                        }}
                        className={`min-h-[44px] rounded-full px-4 py-2 text-sm font-medium transition-all sm:min-h-0
                          ${selectedMemberId === m.id
                            ? "bg-[#1F2A44] text-white"
                            : "border border-gray-200 bg-white text-gray-600"}`}
                      >
                        {m.name}
                      </button>
                    ))}
                    </div>
                  </div>
                )}

                <div className="flex flex-col gap-3">
                  <div className="flex flex-col gap-3 rounded-xl border border-gray-100 bg-white p-3 shadow-sm sm:flex-row sm:flex-wrap sm:items-end sm:justify-between">
                    <div className="flex min-w-0 flex-1 flex-col gap-3 sm:flex-row sm:items-end">
                      <div className="min-w-0 flex-1 sm:max-w-[12rem]">
                        <label className="mb-0.5 block text-xs text-gray-500">種別</label>
                        <select
                          value={taskFilter}
                          onChange={(e) =>
                            setTaskFilter(
                              e.target.value === "all" ? "all" : (e.target.value as Category)
                            )
                          }
                          className="min-h-[44px] w-full rounded-xl border border-gray-200 px-3 py-2 text-sm text-gray-700 sm:min-h-0"
                        >
                          <option value="all">すべて</option>
                          {ROUTINE_CATEGORIES.map((c) => (
                            <option key={c} value={c}>
                              {ROUTINE_CATEGORY_LABEL[c]}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="min-w-0 flex-1 sm:max-w-[12rem]">
                        <label className="mb-0.5 block text-xs text-gray-500">並び</label>
                        <select
                          value={taskSort}
                          onChange={(e) => setTaskSort(e.target.value as "sheet" | "time")}
                          className="min-h-[44px] w-full rounded-xl border border-gray-200 px-3 py-2 text-sm text-gray-700 sm:min-h-0"
                        >
                          <option value="sheet">登録順</option>
                          <option value="time">目安時刻順</option>
                        </select>
                      </div>
                      {taskFilter !== "all" && (
                        <button
                          type="button"
                          disabled={reordering}
                          onClick={() => void applyTimeOrderForCategory(taskFilter)}
                          className="min-h-[44px] rounded-xl bg-slate-700 px-3 py-2 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50 sm:min-h-0 sm:text-sm"
                        >
                          {reordering ? "保存中…" : "この種別を時刻順で保存"}
                        </button>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={openNewRoutinePanel}
                      className="inline-flex min-h-[44px] w-full shrink-0 items-center justify-center gap-2 rounded-xl bg-[#1F2A44] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#2a3859] sm:w-auto sm:min-h-0"
                    >
                      <Plus className="h-4 w-4 shrink-0" aria-hidden />
                      タスクを追加
                    </button>
                  </div>

                  {loading ? (
                    <div className="flex h-32 items-center justify-center">
                      <Loader2 className="h-8 w-8 animate-spin text-indigo-400" />
                    </div>
                  ) : taskSections.length === 0 ? (
                    <p className="rounded-xl border border-dashed border-gray-200 bg-white py-10 text-center text-sm text-gray-400">
                      該当するタスクがありません
                    </p>
                  ) : (
                    taskSections.map(({ category: cat, items }) => (
                      <div key={cat} className="rounded-xl border border-gray-100 bg-white p-3 shadow-sm sm:p-4">
                        <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-400">
                          {ROUTINE_CATEGORY_LABEL[cat]}
                        </h3>
                        <ul className="space-y-1.5">
                          {items.map((r) => {
                            const effAud = effectiveRoutineAudience(r)
                            const audShort =
                              effAud === "家族全員"
                                ? "全員"
                                : effAud === "子ども共通"
                                  ? "子ども"
                                  : effAud === "大人共通"
                                    ? "大人"
                                    : "個別"
                            const memberTime = Array.isArray(memberTimes)
                              ? memberTimes.find(
                                  (mt) => mt.routineId === r.id && mt.memberId === selectedMemberId
                                )
                              : undefined
                            const rawTime = memberTime?.estimatedTime ?? r.estimatedTime ?? ""
                            const displayTime = rawTime ? formatEstimatedTimeForDisplay(rawTime) : ""
                            return (
                              <li key={r.id}>
                                <div
                                  className={`flex flex-wrap items-center gap-x-2 gap-y-1 rounded-lg border px-2.5 py-2 sm:flex-nowrap sm:gap-3 sm:px-3
                                    ${editingRoutineId === r.id && taskEditorOpen
                                      ? "border-indigo-300 bg-indigo-50/40"
                                      : "border-transparent bg-gray-50/80 hover:bg-gray-50"}`}
                                >
                                  <span className="min-w-0 flex-1 truncate text-sm font-medium text-gray-800">
                                    {r.taskName}
                                  </span>
                                  <div className="flex shrink-0 flex-wrap items-center gap-1.5 sm:justify-end">
                                    <span
                                      className="rounded-full bg-white px-2 py-0.5 text-[11px] font-medium text-slate-600 ring-1 ring-gray-200/80"
                                      title="表示区分"
                                    >
                                      {audShort}
                                    </span>
                                    {r.assignedMemberIds &&
                                      r.assignedMemberIds.length > 0 &&
                                      effAud !== "個別" && (
                                        <span
                                          className="rounded-full bg-indigo-50 px-1.5 py-0.5 text-[11px] font-medium text-indigo-700"
                                          title="対象メンバーを限定"
                                        >
                                          一部
                                        </span>
                                      )}
                                    {displayTime && (
                                      <span
                                        className="inline-flex items-center gap-0.5 text-xs tabular-nums text-gray-500"
                                        title={memberTime ? "この人の個別目安" : "共通の目安"}
                                      >
                                        <Clock className="h-3.5 w-3.5 shrink-0 text-gray-400" aria-hidden />
                                        {displayTime}
                                      </span>
                                    )}
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setEditingRoutineId(r.id)
                                        setRoutineForm({
                                          category: r.category,
                                          taskName: r.taskName,
                                          order: r.order,
                                          estimatedTime: r.estimatedTime
                                            ? formatEstimatedTimeForDisplay(r.estimatedTime)
                                            : "",
                                          audience: effAud,
                                          assignedMemberIds: [...(r.assignedMemberIds ?? [])],
                                        })
                                        const mt = memberTimes.find(
                                          (x) => x.routineId === r.id && x.memberId === selectedMemberId
                                        )
                                        if (mt) {
                                          setTaskTargetScope("perMember")
                                          setTaskFormMemberId(mt.memberId)
                                        } else {
                                          setTaskTargetScope("common")
                                          setTaskFormMemberId("")
                                        }
                                        setMemberTimeInput(
                                          mt?.estimatedTime
                                            ? formatEstimatedTimeForDisplay(mt.estimatedTime)
                                            : ""
                                        )
                                        setTaskEditorOpen(true)
                                      }}
                                      className="min-h-[40px] min-w-[40px] shrink-0 rounded-lg p-2 text-gray-400 transition-colors hover:bg-white hover:text-indigo-600 sm:min-h-0 sm:min-w-0"
                                      aria-label="編集"
                                    >
                                      <Pencil size={15} />
                                    </button>
                                  </div>
                                </div>
                              </li>
                            )
                          })}
                        </ul>
                      </div>
                    ))
                  )}
                </div>

                {taskEditorOpen && (
                  <>
                    <button
                      type="button"
                      className="fixed inset-0 z-40 bg-black/40"
                      aria-label="編集パネルを閉じる"
                      onClick={closeTaskEditor}
                    />
                    <aside
                      className="fixed inset-x-0 bottom-0 z-50 flex max-h-[min(92dvh,880px)] flex-col rounded-t-2xl border border-gray-100 bg-white shadow-2xl lg:inset-y-0 lg:left-auto lg:right-0 lg:max-h-none lg:w-full lg:max-w-md lg:rounded-none lg:border-l lg:border-t-0"
                      role="dialog"
                      aria-modal="true"
                      aria-labelledby="task-editor-title"
                    >
                      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-gray-100 px-4 py-3">
                        <h3 id="task-editor-title" className="text-base font-semibold text-gray-800">
                          {editingRoutineId ? "タスクを編集" : "タスクを追加"}
                        </h3>
                        <button
                          type="button"
                          onClick={closeTaskEditor}
                          className="rounded-lg p-2 text-gray-500 hover:bg-gray-100"
                          aria-label="閉じる"
                        >
                          <X className="h-5 w-5" />
                        </button>
                      </div>

                      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4">
                        <details className="group mb-4 rounded-xl border border-gray-100 bg-slate-50/60 px-3 py-2 text-xs text-slate-600">
                          <summary className="flex cursor-pointer list-none items-center gap-2 font-medium text-slate-700 marker:content-none [&::-webkit-details-marker]:hidden">
                            <CircleHelp className="h-4 w-4 shrink-0 text-slate-400" aria-hidden />
                            表示区分と目安時刻の違い
                          </summary>
                          <p className="mt-2 leading-relaxed">
                            「表示区分」はホームに<strong>誰に見せるか</strong>。「目安時刻」は<strong>いつ頃か</strong>の目安です。共通の時刻と、メンバーごとに違う時刻を両方持てます。
                          </p>
                        </details>

                        <div className="flex flex-col gap-4">
                          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                            <div>
                              <label className="mb-1 block text-xs font-medium text-gray-600">カテゴリ</label>
                              <select
                                value={routineForm.category}
                                onChange={(e) =>
                                  setRoutineForm({ ...routineForm, category: e.target.value as Category })
                                }
                                className="min-h-[44px] w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm text-gray-800 shadow-sm sm:min-h-0"
                              >
                                <option value="朝">朝のルーティーン</option>
                                <option value="帰宅後">帰宅後のルーティーン</option>
                                <option value="その他">その他のルーティーン</option>
                              </select>
                            </div>
                            <div className="sm:col-span-2">
                              <label className="mb-1 block text-xs font-medium text-gray-600">タスク名</label>
                              <input
                                type="text"
                                placeholder="例: 着替える"
                                value={routineForm.taskName}
                                onChange={(e) => setRoutineForm({ ...routineForm, taskName: e.target.value })}
                                className="min-h-[44px] w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm text-gray-800 shadow-sm sm:min-h-0"
                              />
                            </div>
                          </div>

                          <div>
                            <label className="mb-1 block text-xs font-medium text-gray-600">表示区分</label>
                            <select
                              value={routineForm.audience}
                              onChange={(e) => {
                                const v = e.target.value as RoutineAudience
                                setRoutineForm((prev) => {
                                  const childIdSet = new Set(childMembers.map((c) => c.id))
                                  const adultIdSet = new Set(adultMembers.map((a) => a.id))
                                  let ids = prev.assignedMemberIds
                                  if (v === "子ども共通") ids = ids.filter((id) => childIdSet.has(id))
                                  else if (v === "大人共通") ids = ids.filter((id) => adultIdSet.has(id))
                                  else if (v === "家族全員") {
                                    const all = new Set(members.map((m) => m.id))
                                    ids = ids.filter((id) => all.has(id))
                                  }
                                  return { ...prev, audience: v, assignedMemberIds: ids }
                                })
                              }}
                              className="min-h-[44px] w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm text-gray-800 shadow-sm sm:min-h-0"
                            >
                              <option value="家族全員">家族全員</option>
                              <option value="子ども共通">子ども共通</option>
                              <option value="大人共通">大人共通</option>
                              <option value="個別">個別</option>
                            </select>
                          </div>

                          {routinePickMembers.length > 0 && (
                            <div>
                              <label className="mb-1 block text-xs font-medium text-gray-600">
                                {routineForm.audience === "個別" ? "表示するメンバー（必須）" : "さらに絞る（任意）"}
                              </label>
                              <div className="flex flex-wrap gap-2">
                                {routinePickMembers.map((m) => (
                                  <label
                                    key={m.id}
                                    className={`flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-sm transition-colors sm:min-h-0
                                    ${routineForm.assignedMemberIds.includes(m.id)
                                      ? "border-indigo-400 bg-indigo-50 text-indigo-900 ring-1 ring-indigo-200"
                                      : "border-gray-200 bg-white text-gray-600 hover:border-gray-300"}`}
                                  >
                                    <input
                                      type="checkbox"
                                      className="h-4 w-4 rounded border-gray-300 text-indigo-600"
                                      checked={routineForm.assignedMemberIds.includes(m.id)}
                                      onChange={() => toggleRoutineAssignedMember(m.id)}
                                    />
                                    {m.name}
                                  </label>
                                ))}
                              </div>
                              <details className="mt-2 text-xs text-gray-500">
                                <summary className="cursor-pointer text-gray-600">チェックの意味</summary>
                                <ul className="mt-1 list-inside list-disc space-y-0.5 leading-relaxed">
                                  <li>チェックなし＝その区分の全員に表示</li>
                                  <li>チェックあり＝選んだ人だけに限定</li>
                                  <li>「個別」は1人以上必須</li>
                                </ul>
                              </details>
                            </div>
                          )}

                          {routineForm.audience === "子ども共通" && childMembers.length === 0 && (
                            <p className="text-xs text-amber-600">子どもメンバーを登録すると「子ども共通」を使えます。</p>
                          )}
                          {routineForm.audience === "大人共通" && adultMembers.length === 0 && (
                            <p className="text-xs text-amber-600">大人メンバーを登録すると「大人共通」を使えます。</p>
                          )}

                          <div className="rounded-xl border border-gray-100 bg-gray-50/80 p-3">
                            <div className="mb-2 flex items-center gap-2 text-xs font-semibold text-gray-700">
                              <Clock className="h-4 w-4 text-emerald-600" aria-hidden />
                              目安の時刻
                            </div>
                            <div className="mb-3 flex flex-col gap-2 sm:flex-row">
                              <button
                                type="button"
                                onClick={() => {
                                  setTaskTargetScope("common")
                                  setTaskFormMemberId("")
                                }}
                                className={`min-h-[44px] flex-1 rounded-xl border px-3 py-2 text-sm font-medium transition-all sm:min-h-0
                                ${taskTargetScope === "common"
                                  ? "border-emerald-500 bg-emerald-50 text-emerald-900 ring-2 ring-emerald-400/30"
                                  : "border-gray-200 bg-white text-gray-600 hover:border-gray-300"}`}
                              >
                                共通のみ
                              </button>
                              <button
                                type="button"
                                disabled={members.length === 0}
                                onClick={() => {
                                  setTaskTargetScope("perMember")
                                  if (members.length === 0) return
                                  if (!taskFormMemberId) {
                                    const pref =
                                      selectedMemberId && members.some((x) => x.id === selectedMemberId)
                                        ? selectedMemberId
                                        : members[0].id
                                    setTaskFormMemberId(pref)
                                  }
                                }}
                                className={`min-h-[44px] flex-1 rounded-xl border px-3 py-2 text-sm font-medium transition-all disabled:cursor-not-allowed disabled:opacity-50 sm:min-h-0
                                ${taskTargetScope === "perMember"
                                  ? "border-emerald-500 bg-emerald-50 text-emerald-900 ring-2 ring-emerald-400/30"
                                  : "border-gray-200 bg-white text-gray-600 hover:border-gray-300"}`}
                              >
                                個別も設定
                              </button>
                            </div>
                            {members.length === 0 && (
                              <p className="mb-2 text-xs text-amber-600">メンバーを登録すると個別の目安を付けられます。</p>
                            )}

                            {taskTargetScope === "perMember" && members.length > 0 && (
                              <div className="mb-3">
                                <label className="mb-1 block text-xs font-medium text-gray-600">個別を付ける相手</label>
                                <select
                                  value={taskFormMemberId}
                                  onChange={(e) => setTaskFormMemberId(e.target.value)}
                                  className="min-h-[44px] w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm text-gray-800 shadow-sm sm:min-h-0"
                                >
                                  <option value="">選択してください</option>
                                  {members.map((m) => (
                                    <option key={m.id} value={m.id}>
                                      {m.name}
                                      {m.role === "adult" ? "（大人）" : "（子ども）"}
                                    </option>
                                  ))}
                                </select>
                              </div>
                            )}

                            <div className="mb-2">
                              <label className="mb-1 block text-xs font-medium text-gray-600">
                                {taskTargetScope === "perMember" ? "共通の目安（任意）" : "共通の目安"}
                              </label>
                              <input
                                type="time"
                                value={routineForm.estimatedTime}
                                onChange={(e) =>
                                  setRoutineForm({ ...routineForm, estimatedTime: e.target.value })
                                }
                                className="min-h-[44px] w-full max-w-[11rem] rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm text-gray-800 shadow-sm sm:min-h-0"
                              />
                            </div>

                            {taskTargetScope === "perMember" && taskFormMemberId && taskFormMember && (
                              <div>
                                <label className="mb-1 block text-xs font-medium text-gray-600">
                                  {taskFormMember.name}の個別（任意・この人の画面で優先）
                                </label>
                                <input
                                  type="time"
                                  value={memberTimeInput}
                                  onChange={(e) => setMemberTimeInput(e.target.value)}
                                  className="min-h-[44px] w-full max-w-[11rem] rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm text-gray-800 shadow-sm sm:min-h-0"
                                />
                              </div>
                            )}
                          </div>

                          <details className="rounded-lg border border-dashed border-gray-200 bg-gray-50/50 px-3 py-2 text-xs text-gray-500">
                            <summary className="cursor-pointer font-medium text-gray-600">表示順について</summary>
                            <p className="mt-2 leading-relaxed">
                              新規は「{ROUTINE_CATEGORY_LABEL[routineForm.category]}」の末尾に追加されます
                              {editingRoutineId ? "（編集中はシートの順を維持）" : `（次: ${routineForm.order}）`}。
                              一覧の「この種別を時刻順で保存」で、その種別の表示順を目安に合わせられます。
                            </p>
                          </details>

                          <div className="flex flex-wrap gap-2 border-t border-gray-100 pt-3">
                            {editingRoutineId ? (
                              <>
                                <button
                                  type="button"
                                  disabled={taskSaving || reordering}
                                  onClick={handleUpdateRoutine}
                                  className="flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60 sm:min-h-0 sm:flex-none"
                                >
                                  {taskSaving ? (
                                    <>
                                      <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden />
                                      保存中…
                                    </>
                                  ) : (
                                    "変更を保存"
                                  )}
                                </button>
                                {effectiveMemberIdForMemberTime &&
                                  Array.isArray(memberTimes) &&
                                  memberTimes.some(
                                    (mt) =>
                                      mt.routineId === editingRoutineId &&
                                      mt.memberId === effectiveMemberIdForMemberTime
                                  ) && (
                                    <button
                                      type="button"
                                      disabled={taskSaving || reordering}
                                      onClick={handleDeleteMemberTime}
                                      className="min-h-[44px] rounded-xl bg-gray-100 px-3 py-2.5 text-sm font-medium text-gray-600 transition-colors hover:bg-gray-200 disabled:cursor-not-allowed disabled:opacity-50 sm:min-h-0"
                                    >
                                      個別リセット
                                    </button>
                                  )}
                                <button
                                  type="button"
                                  disabled={taskSaving}
                                  onClick={closeTaskEditor}
                                  className="min-h-[44px] rounded-xl bg-gray-100 px-4 py-2.5 text-sm font-medium text-gray-600 transition-colors hover:bg-gray-200 disabled:cursor-not-allowed disabled:opacity-50 sm:min-h-0"
                                >
                                  キャンセル
                                </button>
                              </>
                            ) : (
                              <button
                                type="button"
                                disabled={taskSaving || reordering}
                                onClick={handleAddRoutine}
                                className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-3 text-sm font-medium text-white transition-colors hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60 sm:min-h-[44px]"
                              >
                                {taskSaving ? (
                                  <>
                                    <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden />
                                    送信中…
                                  </>
                                ) : taskTargetScope === "perMember" && memberTimeInput.trim() && taskFormMemberId.trim() ? (
                                  "共通と個別をまとめて追加"
                                ) : (
                                  "タスクを追加"
                                )}
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    </aside>
                  </>
                )}
              </>
            )}

          </div>
        </main>
      </div>

      <AppToast
        message={toast?.message ?? null}
        variant={toast?.variant ?? "success"}
        onClose={dismissToast}
      />
    </div>
  )
}
