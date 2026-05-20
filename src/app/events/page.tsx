"use client"

import { useState, useEffect, useCallback, useMemo, type ReactNode } from "react"
import { ChevronLeft, ChevronRight, ChevronDown, Loader2, LayoutGrid, FileEdit, StickyNote } from "lucide-react"
import { MemoPanel } from "@/components/MemoPanel"
import { BucketMemoExpandedPanel } from "@/components/BucketMemoExpandedPanel"
import { EntryExtrasSection } from "@/components/EntryExtrasSection"
import { ScheduleDayOverridePanel } from "@/components/ScheduleDayOverridePanel"
import {
  EventEntry,
  Member,
  ScheduleEntry,
  ScheduleHiddenEntry,
  ScheduleOverrideEntry,
  MemoEntry,
} from "@/types/routine"
import { AppToast } from "@/components/AppToast"
import { Sidebar } from "@/components/Sidebar"
import { PageHeader } from "@/components/PageHeader"
import { useAppToast } from "@/hooks/useAppToast"
import { parseApiErrorMessage } from "@/lib/apiFeedback"
import { TOAST } from "@/lib/toastMessages"
import {
  getEveryoneEventCellClasses,
  getEventsForDate,
  UnifiedEvent,
} from "@/lib/calendarUtils"
import { formatYmJapan, formatYmdJapan, toCalendarYmd } from "@/lib/jstFormat"
import {
  getScheduleMemoDate,
  SCHEDULE_RECURRING_MEMO_DATE,
} from "@/lib/scheduleMemoDate"
import { getMemberCalendarCellClasses, MEMBER_CHIP_400, MEMBER_CHIP_600 } from "@/lib/memberColors"
import { getMonthKey, MONTH_MEMO_DATE } from "@/lib/weekUtils"
import {
  fetchEventsPageData,
  postEvent,
  putEvent,
  deleteEvent,
  postSchedule,
  deleteSchedule,
  postScheduleHidden,
  deleteScheduleHidden,
} from "@/lib/apiClient"

const EVENT_TYPES = ["学校行事", "習い事", "家族行事", "その他"] as const
const DAY_LABELS = ["月", "火", "水", "木", "金", "土", "日"] as const

type FormState = { date: string; startTime: string; type: string; title: string; memo: string; person: string }
const emptyForm: FormState = { date: "", startTime: "", type: "学校行事", title: "", memo: "", person: "" }

type ScheduleFormState = {
  repeatType: "毎週" | "単発"
  dayOfWeek: string
  date: string
  taskName: string
  startTime: string
  endTime: string
  memo: string
  person: string
}
const emptyScheduleForm: ScheduleFormState = {
  repeatType: "毎週",
  dayOfWeek: "月",
  date: "",
  taskName: "",
  startTime: "",
  endTime: "",
  memo: "",
  person: "",
}

// 行事ページ用データ取得（React state に触れない）
async function loadEventsPageData(month: string) {
  return fetchEventsPageData(month)
}

// "YYYY-MM" → "YYYY年M月" 表示用
function formatMonth(ym: string): string {
  const [y, m] = ym.split("-")
  return `${y}年${Number(m)}月`
}

// currentMonth の前後1ヶ月を返す
function shiftMonth(ym: string, delta: number): string {
  const [y, m] = ym.split("-").map(Number)
  const d = new Date(y, m - 1 + delta, 1)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`
}

// その月のカレンダーグリッド用 Date 配列（日〜土の42マス）
function buildCalendarDays(ym: string): Date[] {
  const [y, m] = ym.split("-").map(Number)
  const firstDay = new Date(y, m - 1, 1)
  const startOffset = firstDay.getDay()
  const start = new Date(firstDay)
  start.setDate(1 - startOffset)
  return Array.from({ length: 42 }, (_, i) => {
    const d = new Date(start)
    d.setDate(start.getDate() + i)
    return d
  })
}

function readMonthQueryFromWindow(): string | null {
  if (typeof window === "undefined") return null
  const m = new URLSearchParams(window.location.search).get("month")
  return m && /^\d{4}-\d{2}$/.test(m) ? m : null
}

type EventsMobilePanel = "calendar" | "form"

function MonthMemoArea({
  monthKey,
  memoDate,
  currentMonth,
}: {
  monthKey: string
  memoDate: string
  currentMonth: string
}) {
  const [content, setContent] = useState("")
  const [attachmentId, setAttachmentId] = useState("")
  const [attachmentName, setAttachmentName] = useState("")
  const [saved, setSaved] = useState(false)
  const [loading, setLoading] = useState(true)
  const [isExpanded, setIsExpanded] = useState(false)

  const hasContent = content.trim().length > 0 || Boolean(attachmentId)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setContent("")
    setAttachmentId("")
    setAttachmentName("")
    const load = async () => {
      const res = await fetch(
        `/api/memo?targetType=event&targetId=${encodeURIComponent(monthKey)}&date=${encodeURIComponent(memoDate)}`
      )
      const data = (await res.json()) as MemoEntry[]
      if (!cancelled) {
        const row = Array.isArray(data) ? data[0] : undefined
        setContent(row?.content ?? "")
        setAttachmentId(row?.attachmentId ?? "")
        setAttachmentName(row?.attachmentName ?? "")
        setLoading(false)
      }
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [monthKey, memoDate])

  const handleSave = async () => {
    await fetch("/api/memo", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        targetType: "event",
        targetId: monthKey,
        date: memoDate,
        content,
      }),
    })
    setSaved(true)
    setTimeout(() => setSaved(false), 2000)
  }

  const [y, m] = currentMonth.split("-")
  const monthLabel = `${y}年${Number(m)}月`

  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden mt-4 mb-4">
      <button
        type="button"
        onClick={() => setIsExpanded((prev) => !prev)}
        className="w-full flex items-center justify-between px-4 py-3 text-left hover:bg-gray-50 transition-colors"
      >
        <div className="flex items-center gap-2">
          <StickyNote size={15} className="text-amber-400" />
          <span className="text-sm font-medium text-[#1F2A44]">{monthLabel}のメモ</span>
          {hasContent && <span className="w-2 h-2 rounded-full bg-amber-400" />}
        </div>
        <ChevronDown
          size={16}
          className={`text-gray-400 transition-transform duration-200 ${
            isExpanded ? "rotate-180" : ""
          }`}
        />
      </button>

      {isExpanded && (
        <BucketMemoExpandedPanel
          content={content}
          onContentChange={setContent}
          loading={loading}
          saved={saved}
          onSave={handleSave}
          placeholder="今月の持ち物・連絡事項・備忘録など..."
          footerLabel="行事に紐づかないメモ"
          targetId={monthKey}
          memoTargetType="event"
          memoDate={memoDate}
          attachmentId={attachmentId}
          attachmentName={attachmentName}
          onAttachmentUpdate={(fileId, fileName) => {
            setAttachmentId(fileId)
            setAttachmentName(fileName)
          }}
          onAttachmentDelete={() => {
            setAttachmentId("")
            setAttachmentName("")
          }}
          layout="monthly"
        />
      )}
    </div>
  )
}

export default function EventsPage() {
  const [events, setEvents]       = useState<EventEntry[]>([])
  const [schedules, setSchedules] = useState<ScheduleEntry[]>([])
  const [members, setMembers]     = useState<Member[]>([])
  const [scheduleHiddens, setScheduleHiddens] = useState<ScheduleHiddenEntry[]>([])
  const [scheduleOverrides, setScheduleOverrides] = useState<ScheduleOverrideEntry[]>([])
  const [loading, setLoading]     = useState(true)
  const [currentMonth, setCurrentMonth] = useState(formatYmJapan())
  // 週間予定から ?month= で遷移したときに表示月を合わせる（SSRと揃えるため初回のみ）
  useEffect(() => {
    const m = readMonthQueryFromWindow()
    if (!m) return
    // eslint-disable-next-line react-hooks/set-state-in-effect -- マウント時のURL同期のみ
    setCurrentMonth(m)
  }, [])
  const [editingId, setEditingId]     = useState<string | null>(null)
  const [form, setForm]               = useState<FormState>(emptyForm)
  const [formMode, setFormMode] = useState<"event" | "schedule">("event")
  const [scheduleEditingId, setScheduleEditingId] = useState<string | null>(null)
  const [scheduleClickYmd, setScheduleClickYmd] = useState("")
  const [scheduleForm, setScheduleForm] = useState<ScheduleFormState>(emptyScheduleForm)
  const [selectedPerson, setSelectedPerson] = useState<string>("all")
  const [mobilePanel, setMobilePanel] = useState<EventsMobilePanel>("calendar")
  const [memoTarget, setMemoTarget] = useState<{
    open: boolean
    id: string
    date: string
    targetType: "schedule" | "event"
  } | null>(null)
  const { toast, showToast, dismissToast } = useAppToast()

  const today = formatYmdJapan()
  const monthKey = getMonthKey(currentMonth)

  const editingEvent = useMemo(
    () => (editingId ? events.find((e) => e.id === editingId) : undefined),
    [editingId, events]
  )

  const editingSchedule = useMemo(
    () =>
      scheduleEditingId
        ? schedules.find((s) => s.id === scheduleEditingId)
        : undefined,
    [scheduleEditingId, schedules]
  )

  const eventMemoDate = useMemo(() => {
    if (editingEvent) return toCalendarYmd(editingEvent.date)
    if ((form.date ?? "").trim() !== "") return toCalendarYmd(form.date)
    return today
  }, [editingEvent, form.date, today])

  const scheduleMemoDate = useMemo(() => {
    if (editingSchedule) return getScheduleMemoDate(editingSchedule)
    if (
      scheduleForm.repeatType === "単発" &&
      (scheduleForm.date ?? "").trim() !== ""
    ) {
      return toCalendarYmd(scheduleForm.date)
    }
    return SCHEDULE_RECURRING_MEMO_DATE
  }, [editingSchedule, scheduleForm.repeatType, scheduleForm.date])

  const reloadEventsData = useCallback(async () => {
    setLoading(true)
    const { evData, scData, mbData, hidData, ovrData } = await loadEventsPageData(currentMonth)
    setEvents(evData)
    setSchedules(scData)
    setMembers(mbData.sort((a, b) => a.order - b.order))
    setScheduleHiddens(hidData)
    setScheduleOverrides(ovrData)
    setLoading(false)
  }, [currentMonth])

  useEffect(() => {
    let cancelled = false
    void loadEventsPageData(currentMonth).then(({ evData, scData, mbData, hidData, ovrData }) => {
      if (cancelled) return
      setEvents(evData)
      setSchedules(scData)
      setMembers(mbData.sort((a, b) => a.order - b.order))
      setScheduleHiddens(hidData)
      setScheduleOverrides(ovrData)
      setLoading(false)
    })
    return () => {
      cancelled = true
    }
  }, [currentMonth])

  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState !== "visible") return
      void reloadEventsData()
    }
    document.addEventListener("visibilitychange", refresh)
    return () => document.removeEventListener("visibilitychange", refresh)
  }, [reloadEventsData])

  // 登録
  const handleAdd = async () => {
    const title = form.title.trim()
    const date = toCalendarYmd(form.date)
    if (!title || !date) return
    const payload = {
      date,
      startTime: form.startTime ?? "",
      type: form.type ?? "学校行事",
      title,
      memo: form.memo ?? "",
      person: String(form.person ?? "").trim(),
    }
    try {
      const res = await postEvent(payload)
      if (!res.ok) {
        showToast(await parseApiErrorMessage(res, TOAST.registerFailed), "error")
        return
      }
      await reloadEventsData()
      setForm(emptyForm)
      setFormMode("event")
      setMobilePanel("calendar")
      showToast(TOAST.registered)
    } catch {
      showToast(TOAST.registerFailed, "error")
    }
  }

  // 更新
  const handleUpdate = async () => {
    const title = form.title.trim()
    const date = toCalendarYmd(form.date)
    if (!title || !date || !editingId) return
    const payload = {
      id: editingId,
      date,
      startTime: form.startTime ?? "",
      type: form.type ?? "学校行事",
      title,
      memo: form.memo ?? "",
      person: String(form.person ?? "").trim(),
    }
    try {
      const res = await putEvent(payload)
      if (!res.ok) {
        showToast(await parseApiErrorMessage(res, TOAST.updateFailed), "error")
        return
      }
      await reloadEventsData()
      setEditingId(null)
      setForm(emptyForm)
      setFormMode("event")
      setMobilePanel("calendar")
      showToast(TOAST.updated)
    } catch {
      showToast(TOAST.updateFailed, "error")
    }
  }

  // 削除
  const handleDelete = async () => {
    if (!editingId) return
    try {
      const res = await deleteEvent(editingId)
      if (!res.ok) {
        showToast(await parseApiErrorMessage(res, TOAST.deleteFailed), "error")
        return
      }
      await reloadEventsData()
      setEditingId(null)
      setForm(emptyForm)
      setFormMode("event")
      setMobilePanel("calendar")
      showToast(TOAST.deleted)
    } catch {
      showToast(TOAST.deleteFailed, "error")
    }
  }

  const resetScheduleEditor = () => {
    setFormMode("event")
    setScheduleEditingId(null)
    setScheduleClickYmd("")
    setScheduleForm(emptyScheduleForm)
  }

  // 週間予定を更新（週間予定シートの1行を更新）
  const handleScheduleUpdate = async () => {
    if (!scheduleEditingId || !scheduleForm.taskName.trim()) return
    try {
      const res = await postSchedule({
        action: "updateSchedule",
        id: scheduleEditingId,
        ...scheduleForm,
      })
      if (!res.ok) {
        showToast(await parseApiErrorMessage(res, TOAST.updateFailed), "error")
        return
      }
      await reloadEventsData()
      resetScheduleEditor()
      setMobilePanel("calendar")
      showToast(TOAST.scheduleUpdated)
    } catch {
      showToast(TOAST.updateFailed, "error")
    }
  }

  // 週間予定を削除（毎週・単発ともに行ごと削除）
  const handleScheduleDeleteRow = async () => {
    if (!scheduleEditingId) return
    if (!window.confirm("この週間予定をすべて削除しますか？")) return
    try {
      const res = await deleteSchedule(scheduleEditingId)
      if (!res.ok) {
        showToast(await parseApiErrorMessage(res, TOAST.deleteFailed), "error")
        return
      }
      await reloadEventsData()
      resetScheduleEditor()
      setMobilePanel("calendar")
      showToast(TOAST.scheduleDeleted)
    } catch {
      showToast(TOAST.deleteFailed, "error")
    }
  }

  // この日だけ月カレンダーから非表示（祝日など）
  const handleScheduleHideThisDay = async () => {
    if (!scheduleEditingId || !scheduleClickYmd) return
    try {
      const res = await postScheduleHidden({
        date: scheduleClickYmd,
        scheduleId: scheduleEditingId,
      })
      if (!res.ok) {
        showToast(await parseApiErrorMessage(res, TOAST.hideFailed), "error")
        return
      }
      await reloadEventsData()
      resetScheduleEditor()
      setMobilePanel("calendar")
      showToast(TOAST.dayHidden)
    } catch {
      showToast(TOAST.hideFailed, "error")
    }
  }

  // 非表示を解除
  const handleScheduleUnhideThisDay = async (hiddenRowId: string) => {
    try {
      const res = await deleteScheduleHidden(hiddenRowId)
      if (!res.ok) {
        showToast(await parseApiErrorMessage(res, TOAST.unhideFailed), "error")
        return
      }
      await reloadEventsData()
      resetScheduleEditor()
      setMobilePanel("calendar")
      showToast(TOAST.dayShown)
    } catch {
      showToast(TOAST.unhideFailed, "error")
    }
  }

  const scrollFormIntoView = useCallback(() => {
    requestAnimationFrame(() => {
      document.getElementById("event-form")?.scrollIntoView({ behavior: "smooth", block: "nearest" })
    })
  }, [])

  // 編集開始
  const handleEditEntry = (entry: EventEntry) => {
    resetScheduleEditor()
    setFormMode("event")
    setEditingId(entry.id)
    setForm({
      date: toCalendarYmd(entry.date),
      startTime: entry.startTime ?? "",
      type: entry.type ?? "学校行事",
      title: entry.title ?? "",
      memo: entry.memo ?? "",
      person: String(entry.person ?? "").trim(),
    })
    setMobilePanel("form")
    scrollFormIntoView()
  }

  // カレンダー上の週間予定をタップしたとき
  const handleEditScheduleFromCalendar = (entry: ScheduleEntry, cellYmd: string) => {
    setEditingId(null)
    setForm(emptyForm)
    setFormMode("schedule")
    setScheduleEditingId(entry.id)
    setScheduleClickYmd(cellYmd)
    setScheduleForm({
      repeatType: entry.repeatType === "単発" ? "単発" : "毎週",
      dayOfWeek:  entry.dayOfWeek ?? "",
      date:       entry.date ?? "",
      taskName:   entry.taskName ?? "",
      startTime:  entry.startTime ?? "",
      endTime:    entry.endTime ?? "",
      memo:       entry.memo ?? "",
      person:     entry.person ?? "",
    })
    setMobilePanel("form")
    scrollFormIntoView()
  }

  const mobilePanelTabs: { id: EventsMobilePanel; label: string; icon: ReactNode }[] = [
    { id: "calendar", label: "カレンダー", icon: <LayoutGrid className="h-4 w-4 shrink-0" aria-hidden /> },
    { id: "form", label: "登録・編集", icon: <FileEdit className="h-4 w-4 shrink-0" aria-hidden /> },
  ]

  // メンバーフィルタ（person="" は全員なのでどのフィルタでも表示）
  const filteredEvents = selectedPerson === "all"
    ? events
    : events.filter(
        (e) =>
          e.person === selectedPerson ||
          String(e.person ?? "").trim() === ""
      )
  const filteredSchedules = selectedPerson === "all"
    ? schedules
    : schedules.filter(
        (s) =>
          s.person === selectedPerson ||
          String(s.person ?? "").trim() === ""
      )
  const visibleScheduleIdSet = new Set(filteredSchedules.map((s) => s.id))
  const filteredScheduleHiddens = scheduleHiddens.filter((h) =>
    visibleScheduleIdSet.has(h.scheduleId)
  )
  const filteredScheduleOverrides = scheduleOverrides.filter((o) =>
    visibleScheduleIdSet.has(o.scheduleId)
  )

  const calDays = buildCalendarDays(currentMonth)
  const [curY, curM] = currentMonth.split("-").map(Number)

  const hiddenRowForEditing =
    scheduleEditingId && scheduleClickYmd
      ? scheduleHiddens.find(
          (h) => h.scheduleId === scheduleEditingId && h.date === scheduleClickYmd
        )
      : undefined

  return (
    <div className="relative flex h-[100dvh] max-h-[100dvh] overflow-hidden">
      <div className="hidden shrink-0 lg:block">
        <Sidebar />
      </div>

      <div className="flex min-w-0 flex-1 flex-col overflow-hidden bg-gray-50">
        <PageHeader title="月の行事" subtitle="スケジュール管理" />

        <main className="flex min-h-0 flex-1 flex-col overflow-hidden px-4 py-4 sm:px-6 sm:py-5">
          <div className="mx-auto flex w-full max-w-7xl min-h-0 flex-1 flex-col">
            {/* メンバーフィルタ */}
            <div className="mb-3 flex shrink-0 gap-2 overflow-x-auto pb-2 sm:mb-4">
              <button
                type="button"
                onClick={() => setSelectedPerson("all")}
                className={`shrink-0 rounded-full px-4 py-1.5 text-sm font-medium transition-colors ${
                  selectedPerson === "all"
                    ? "bg-indigo-600 text-white"
                    : "border border-gray-200 bg-white text-gray-600"
                }`}
              >
                すべて
              </button>
              {members.map((m) => (
                <button
                  type="button"
                  key={m.id}
                  onClick={() => setSelectedPerson(m.id)}
                  className={`flex shrink-0 items-center gap-1.5 rounded-full px-4 py-1.5 text-sm font-medium transition-colors ${
                    selectedPerson === m.id
                      ? `${MEMBER_CHIP_600[m.color] ?? "bg-indigo-500"} text-white`
                      : "border border-gray-200 bg-white text-gray-600"
                  }`}
                >
                  <span className={`h-4 w-4 shrink-0 rounded-full ${MEMBER_CHIP_400[m.color] ?? "bg-indigo-400"}`} />
                  {m.name}
                </button>
              ))}
            </div>

            {/* 小〜中画面：カレンダーとフォームを切替 */}
            <div
              className="mb-3 flex shrink-0 gap-1.5 rounded-2xl border border-gray-100 bg-white/90 p-1 shadow-sm backdrop-blur-sm lg:hidden"
              role="tablist"
              aria-label="月の行事の表示切替"
            >
              {mobilePanelTabs.map(({ id, label, icon }) => (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={mobilePanel === id}
                  onClick={() => setMobilePanel(id)}
                  className={`flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl px-2 text-xs font-medium transition-colors sm:text-sm ${
                    mobilePanel === id
                      ? "bg-[#1F2A44] text-white shadow-sm"
                      : "text-gray-500 hover:bg-gray-50"
                  }`}
                >
                  {icon}
                  <span>{label}</span>
                </button>
              ))}
            </div>

            {/* 月ナビゲーション */}
            <div className="mb-3 flex shrink-0 items-center justify-between rounded-2xl border border-gray-100 bg-white px-3 py-3 shadow-sm sm:mb-4 sm:px-4 sm:py-4">
              <button
                type="button"
                onClick={() => {
                  setLoading(true)
                  setEditingId(null)
                  resetScheduleEditor()
                  setForm(emptyForm)
                  setCurrentMonth(shiftMonth(currentMonth, -1))
                }}
                className="rounded-lg p-2 text-gray-400 transition-colors hover:bg-gray-50 hover:text-gray-700"
                aria-label="前の月"
              >
                <ChevronLeft size={20} />
              </button>
              <span className="text-base font-bold text-gray-800">{formatMonth(currentMonth)}</span>
              <button
                type="button"
                onClick={() => {
                  setLoading(true)
                  setEditingId(null)
                  resetScheduleEditor()
                  setForm(emptyForm)
                  setCurrentMonth(shiftMonth(currentMonth, 1))
                }}
                className="rounded-lg p-2 text-gray-400 transition-colors hover:bg-gray-50 hover:text-gray-700"
                aria-label="次の月"
              >
                <ChevronRight size={20} />
              </button>
            </div>

            {loading ? (
              <div className="flex flex-1 flex-col items-center justify-center gap-2 py-12">
                <Loader2 className="h-8 w-8 animate-spin text-indigo-400" />
                <p className="text-xs text-gray-400">読み込み中</p>
              </div>
            ) : (
              <div className="flex min-h-0 flex-1 flex-col gap-4 lg:flex-row lg:items-stretch lg:gap-6">
                {/* 左：カレンダー（PCは内部スクロール） */}
                <div
                  className={`flex min-h-0 min-w-0 flex-1 flex-col lg:overflow-hidden ${mobilePanel !== "calendar" ? "hidden lg:flex" : ""}`}
                >
                  <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm">
                    {/* 曜日ヘッダー */}
                    <div className="grid shrink-0 grid-cols-7 border-b border-gray-100 px-1 pt-2 sm:px-2">
                      {["日", "月", "火", "水", "木", "金", "土"].map((d, i) => (
                        <div
                          key={d}
                          className={`py-1.5 text-center text-xs font-bold ${
                            i === 0 ? "text-rose-500" : i === 6 ? "text-sky-500" : "text-gray-500"
                          }`}
                        >
                          {d}
                        </div>
                      ))}
                    </div>

                    <div className="min-h-0 flex-1 overflow-y-auto p-2 sm:p-3 lg:max-h-[calc(100dvh-14rem)]">
                      <div className="grid grid-cols-7">
                        {calDays.map((d, i) => {
                          const ymd        = formatYmdJapan(d)
                          const isToday    = ymd === today
                          const isPastDay  = ymd < today
                          const isCurMonth = d.getMonth() + 1 === curM && d.getFullYear() === curY
                          const isSun      = d.getDay() === 0
                          const isSat      = d.getDay() === 6
                          const dayItems   = getEventsForDate(
                            d,
                            filteredSchedules,
                            filteredEvents,
                            filteredScheduleHiddens,
                            filteredScheduleOverrides
                          )

                          return (
                            <div
                              key={i}
                              className="min-h-[72px] border-t border-gray-100 p-0.5 sm:min-h-[76px] sm:p-1 lg:min-h-[70px]"
                            >
                              <div className="mb-0.5">
                                <span
                                  className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-sm font-medium ${
                                    isToday
                                      ? "bg-indigo-600 text-white"
                                      : !isCurMonth
                                        ? "text-gray-300"
                                        : isSun
                                          ? "text-rose-500"
                                          : isSat
                                            ? "text-sky-500"
                                            : "text-gray-800"
                                  }`}
                                >
                                  {d.getDate()}
                                </span>
                              </div>

                              {dayItems.map((item: UnifiedEvent) => {
                                const pastCls = isPastDay ? "opacity-55 grayscale" : ""
                                if (item.source === "event") {
                                  const ev = events.find(e => e.id === item.id)
                                  const mem = item.person ? members.find((mm) => mm.id === item.person) : undefined
                                  const memberCell = mem && item.person
                                    ? getMemberCalendarCellClasses(mem.color)
                                    : null
                                  return (
                                    <button
                                      key={item.id}
                                      type="button"
                                      onClick={() => ev && handleEditEntry(ev)}
                                      className={`mb-0.5 w-full truncate rounded px-1 py-0.5 text-left text-[10px] leading-tight sm:text-xs ${
                                        memberCell ??
                                        getEveryoneEventCellClasses(item.eventType)
                                      } ${pastCls}`}
                                    >
                                      {item.time && (
                                        <span className="mr-0.5 opacity-90">{item.time}</span>
                                      )}
                                      {item.title}
                                    </button>
                                  )
                                }
                                const mem = item.person ? members.find((mm) => mm.id === item.person) : undefined
                                const cellCls = mem
                                  ? getMemberCalendarCellClasses(mem.color)
                                  : "border border-gray-200/90 bg-slate-100 text-slate-700 border-l-[3px] border-l-slate-400"
                                const sc = schedules.find((s) => s.id === item.id)
                                return (
                                  <button
                                    key={item.id}
                                    type="button"
                                    onClick={() => sc && handleEditScheduleFromCalendar(sc, ymd)}
                                    className={`mb-0.5 w-full truncate rounded px-1 py-0.5 text-left text-[10px] leading-tight sm:text-xs ${cellCls} ${pastCls}`}
                                  >
                                    {item.time && (
                                      <span className={`mr-0.5 opacity-90 ${mem ? "" : "text-slate-500"}`}>{item.time}</span>
                                    )}
                                    {item.title}
                                  </button>
                                )
                              })}
                            </div>
                          )
                        })}
                      </div>
                    </div>
                  </div>

                  <MonthMemoArea
                    monthKey={monthKey}
                    memoDate={MONTH_MEMO_DATE}
                    currentMonth={currentMonth}
                  />
                </div>

                {/* 右：登録・編集フォーム */}
                <div
                  id="event-form"
                  className={`shrink-0 overflow-y-auto rounded-2xl border border-gray-100 bg-white p-4 shadow-sm sm:p-5 max-h-[calc(100dvh-13rem)] lg:max-h-[calc(100dvh-7.5rem)] lg:w-[min(100%,380px)] lg:self-start xl:w-[400px] ${mobilePanel !== "form" ? "hidden lg:block" : ""}`}
                >
                  <h2 className="mb-3 text-sm font-semibold text-gray-800">
                    {formMode === "schedule"
                      ? "週間予定を編集（月カレンダー）"
                      : editingId
                        ? "行事を編集"
                        : "行事を登録"}
                  </h2>
                  {formMode === "schedule" && scheduleEditingId ? (
                    <div className="flex flex-col gap-3">
                      <EntryExtrasSection
                        targetType="schedule"
                        targetId={scheduleEditingId}
                        memoDate={scheduleMemoDate}
                        attachmentId={
                          schedules.find((s) => s.id === scheduleEditingId)?.attachmentId
                        }
                        attachmentName={
                          schedules.find((s) => s.id === scheduleEditingId)?.attachmentName
                        }
                        sheetMemo={scheduleForm.memo}
                        editable
                        onAttachmentUpdate={(fileId, fileName) => {
                          setSchedules((prev) =>
                            prev.map((s) =>
                              s.id === scheduleEditingId
                                ? {
                                    ...s,
                                    attachmentId: fileId,
                                    attachmentName: fileName,
                                  }
                                : s
                            )
                          )
                        }}
                        onAttachmentDelete={() => {
                          setSchedules((prev) =>
                            prev.map((s) =>
                              s.id === scheduleEditingId
                                ? {
                                    ...s,
                                    attachmentId: "",
                                    attachmentName: "",
                                  }
                                : s
                            )
                          )
                        }}
                        onMemoEdit={() =>
                          setMemoTarget({
                            open: true,
                            id: scheduleEditingId,
                            date: scheduleMemoDate,
                            targetType: "schedule",
                          })
                        }
                      />
                      <p className="text-xs text-gray-500">
                        タップした日: {scheduleClickYmd}。下の「毎週の基本設定」は全週共通、「この日だけの変更」はその日のみ有効です。
                      </p>
                      {scheduleForm.repeatType === "毎週" &&
                        scheduleClickYmd &&
                        editingSchedule && (
                          <ScheduleDayOverridePanel
                            schedule={editingSchedule}
                            dateYmd={scheduleClickYmd}
                            overrides={filteredScheduleOverrides}
                            onSaved={() => void reloadEventsData()}
                          />
                        )}
                      <p className="text-xs font-medium text-gray-600">毎週の基本設定（全週共通）</p>
                      <div className="flex gap-2">
                        {(["毎週", "単発"] as const).map((type) => (
                          <button
                            key={type}
                            type="button"
                            onClick={() => setScheduleForm({ ...scheduleForm, repeatType: type })}
                            className={`min-h-[44px] flex-1 rounded-xl px-3 text-sm font-medium transition-colors sm:min-h-0 sm:flex-none sm:px-4 ${
                              scheduleForm.repeatType === type
                                ? "bg-indigo-600 text-white"
                                : "bg-gray-100 text-gray-600"
                            }`}
                          >
                            {type}
                          </button>
                        ))}
                      </div>
                      {scheduleForm.repeatType === "毎週" ? (
                        <select
                          value={scheduleForm.dayOfWeek ?? ""}
                          onChange={(e) => setScheduleForm({ ...scheduleForm, dayOfWeek: e.target.value })}
                          className="min-h-[44px] w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm text-gray-700 sm:min-h-0 sm:w-28"
                        >
                          {DAY_LABELS.map((d) => (
                            <option key={d} value={d}>{d}曜日</option>
                          ))}
                        </select>
                      ) : (
                        <input
                          type="date"
                          value={scheduleForm.date ?? ""}
                          onChange={(e) => setScheduleForm({ ...scheduleForm, date: e.target.value })}
                          className="min-h-[44px] w-full max-w-[12rem] rounded-xl border border-gray-200 px-3 py-2 text-sm text-gray-700 sm:min-h-0"
                        />
                      )}
                      <select
                        value={scheduleForm.person ?? ""}
                        onChange={(e) => setScheduleForm({ ...scheduleForm, person: e.target.value })}
                        className="min-h-[44px] w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm text-gray-700 sm:min-h-0"
                      >
                        <option value="">全員</option>
                        {members.map((m) => (
                          <option key={m.id} value={m.id}>{m.name}</option>
                        ))}
                      </select>
                      <input
                        type="text"
                        placeholder="タスク名"
                        value={scheduleForm.taskName ?? ""}
                        onChange={(e) => setScheduleForm({ ...scheduleForm, taskName: e.target.value })}
                        className="min-h-[44px] w-full rounded-xl border border-gray-200 px-3 py-2 text-sm text-gray-700 sm:min-h-0"
                      />
                      <div className="flex flex-wrap gap-3">
                        <div className="flex min-w-[7rem] flex-1 flex-col gap-1 sm:flex-none">
                          <span className="text-xs text-gray-400">開始</span>
                          <input
                            type="time"
                            value={scheduleForm.startTime ?? ""}
                            onChange={(e) => setScheduleForm({ ...scheduleForm, startTime: e.target.value })}
                            className="min-h-[44px] w-full rounded-xl border border-gray-200 px-3 py-2 text-sm text-gray-700 sm:min-h-0 sm:w-32"
                          />
                        </div>
                        <div className="flex min-w-[7rem] flex-1 flex-col gap-1 sm:flex-none">
                          <span className="text-xs text-gray-400">終了（任意）</span>
                          <input
                            type="time"
                            value={scheduleForm.endTime ?? ""}
                            onChange={(e) => setScheduleForm({ ...scheduleForm, endTime: e.target.value })}
                            className="min-h-[44px] w-full rounded-xl border border-gray-200 px-3 py-2 text-sm text-gray-700 sm:min-h-0 sm:w-32"
                          />
                        </div>
                      </div>
                      <input
                        type="text"
                        placeholder="メモ（任意）"
                        value={scheduleForm.memo ?? ""}
                        onChange={(e) => setScheduleForm({ ...scheduleForm, memo: e.target.value })}
                        className="min-h-[44px] w-full rounded-xl border border-gray-200 px-3 py-2 text-sm text-gray-700 sm:min-h-0"
                      />
                      <div className="flex flex-col gap-2 pt-1">
                        <button
                          type="button"
                          onClick={handleScheduleUpdate}
                          className="min-h-[44px] w-full rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-indigo-700 sm:min-h-0"
                        >
                          週間予定を更新
                        </button>
                        {hiddenRowForEditing && (
                          <button
                            type="button"
                            onClick={() => handleScheduleUnhideThisDay(hiddenRowForEditing.id)}
                            className="min-h-[44px] w-full rounded-xl border border-gray-200 bg-white px-4 py-2 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50 sm:min-h-0"
                          >
                            この日の非表示を解除
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={handleScheduleDeleteRow}
                          className="min-h-[44px] w-full rounded-xl bg-rose-500 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-rose-600 sm:min-h-0"
                        >
                          週間予定を削除（全体）
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            resetScheduleEditor()
                            setMobilePanel("calendar")
                          }}
                          className="min-h-[44px] rounded-xl bg-gray-100 px-4 py-2 text-sm font-medium text-gray-600 transition-colors hover:bg-gray-200 sm:min-h-0"
                        >
                          キャンセル
                        </button>
                      </div>
                    </div>
                  ) : (
                  <div className="flex flex-col gap-3">
                    {editingId && (
                      <EntryExtrasSection
                        targetType="event"
                        targetId={editingId}
                        memoDate={eventMemoDate}
                        attachmentId={
                          events.find((e) => e.id === editingId)?.attachmentId
                        }
                        attachmentName={
                          events.find((e) => e.id === editingId)?.attachmentName
                        }
                        sheetMemo={form.memo}
                        editable
                        onAttachmentUpdate={(fileId, fileName) => {
                          setEvents((prev) =>
                            prev.map((e) =>
                              e.id === editingId
                                ? {
                                    ...e,
                                    attachmentId: fileId,
                                    attachmentName: fileName,
                                  }
                                : e
                            )
                          )
                        }}
                        onAttachmentDelete={() => {
                          setEvents((prev) =>
                            prev.map((e) =>
                              e.id === editingId
                                ? {
                                    ...e,
                                    attachmentId: "",
                                    attachmentName: "",
                                  }
                                : e
                            )
                          )
                        }}
                        onMemoEdit={() =>
                          setMemoTarget({
                            open: true,
                            id: editingId,
                            date: eventMemoDate,
                            targetType: "event",
                          })
                        }
                      />
                    )}
                    <input
                      type="date"
                      value={form.date ?? ""}
                      onChange={(e) => setForm({ ...form, date: e.target.value })}
                      className="min-h-[44px] w-full max-w-[12rem] rounded-xl border border-gray-200 px-3 py-2 text-sm text-gray-700 sm:min-h-0"
                    />

                    <div className="flex min-w-[7rem] max-w-[12rem] flex-col gap-1">
                      <span className="text-xs text-gray-400">開始時刻（任意）</span>
                      <input
                        type="time"
                        value={form.startTime ?? ""}
                        onChange={(e) => setForm({ ...form, startTime: e.target.value })}
                        className="min-h-[44px] w-full rounded-xl border border-gray-200 px-3 py-2 text-sm text-gray-700 sm:min-h-0"
                      />
                    </div>

                    <select
                      value={form.type ?? "学校行事"}
                      onChange={(e) => setForm({ ...form, type: e.target.value })}
                      className="min-h-[44px] w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm text-gray-700 sm:min-h-0"
                    >
                      {EVENT_TYPES.map((t) => (
                        <option key={t} value={t}>{t}</option>
                      ))}
                    </select>

                    <input
                      type="text"
                      placeholder="例: 運動会"
                      value={form.title ?? ""}
                      onChange={(e) => setForm({ ...form, title: e.target.value })}
                      className="min-h-[44px] w-full rounded-xl border border-gray-200 px-3 py-2 text-sm text-gray-700 sm:min-h-0"
                    />

                    <select
                      value={form.person ?? ""}
                      onChange={(e) => setForm({ ...form, person: e.target.value })}
                      className="min-h-[44px] w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm text-gray-700 sm:min-h-0"
                    >
                      <option value="">全員</option>
                      {members.map((m) => (
                        <option key={m.id} value={m.id}>{m.name}</option>
                      ))}
                    </select>

                    <input
                      type="text"
                      placeholder="メモ（任意）"
                      value={form.memo ?? ""}
                      onChange={(e) => setForm({ ...form, memo: e.target.value })}
                      className="min-h-[44px] w-full rounded-xl border border-gray-200 px-3 py-2 text-sm text-gray-700 sm:min-h-0"
                    />

                    <div className="flex flex-wrap gap-2 pt-1">
                      {editingId ? (
                        <>
                          <button
                            type="button"
                            onClick={handleUpdate}
                            className="min-h-[44px] flex-1 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-indigo-700 sm:min-h-0 sm:flex-none"
                          >
                            更新する
                          </button>
                          <button
                            type="button"
                            onClick={handleDelete}
                            className="min-h-[44px] flex-1 rounded-xl bg-rose-500 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-rose-600 sm:min-h-0 sm:flex-none"
                          >
                            削除する
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingId(null)
                              setForm(emptyForm)
                              setFormMode("event")
                              resetScheduleEditor()
                              setMobilePanel("calendar")
                            }}
                            className="min-h-[44px] rounded-xl bg-gray-100 px-4 py-2 text-sm font-medium text-gray-600 transition-colors hover:bg-gray-200 sm:min-h-0"
                          >
                            キャンセル
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={handleAdd}
                          className="min-h-[44px] w-full rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-indigo-700 sm:min-h-0 sm:w-auto"
                        >
                          登録する
                        </button>
                      )}
                    </div>
                  </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </main>
      </div>

      {memoTarget && (
        <MemoPanel
          targetType={memoTarget.targetType}
          targetId={memoTarget.id}
          date={memoTarget.date}
          isOpen={memoTarget.open}
          onClose={() => setMemoTarget(null)}
        />
      )}

      <AppToast
        message={toast?.message ?? null}
        variant={toast?.variant ?? "success"}
        onClose={dismissToast}
      />
    </div>
  )
}
