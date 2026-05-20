"use client"

import Link from "next/link"
import { useState, useEffect, useCallback, useMemo, type ReactNode } from "react"
import {
  Loader2,
  CalendarClock,
  Trash2,
  LayoutGrid,
  List,
  FileEdit,
  StickyNote,
  ChevronDown,
} from "lucide-react"
import { MemoPanel } from "@/components/MemoPanel"
import { AttachmentButton } from "@/components/AttachmentButton"
import { BucketMemoExpandedPanel } from "@/components/BucketMemoExpandedPanel"
import { EntryExtrasSection } from "@/components/EntryExtrasSection"
import { ScheduleDayOverridePanel } from "@/components/ScheduleDayOverridePanel"
import {
  Member,
  ScheduleEntry,
  EventEntry,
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
  EVENT_TYPE_BAR,
  EVENT_TYPE_COLOR,
  getEventsForDate,
  UnifiedEvent,
  isScheduleEntryInWeek,
  isEventEntryInWeek,
} from "@/lib/calendarUtils"
import { formatYmdJapan, formatYmJapan, toCalendarYmd } from "@/lib/jstFormat"
import {
  getScheduleMemoDate,
  SCHEDULE_RECURRING_MEMO_DATE,
} from "@/lib/scheduleMemoDate"
import { MEMBER_CHIP_400, MEMBER_CHIP_600, MEMBER_TEXT_500 } from "@/lib/memberColors"
import { getWeekKey, WEEK_MEMO_DATE } from "@/lib/weekUtils"
import {
  fetchSchedules,
  fetchMembers,
  fetchEvents,
  fetchScheduleHiddensForMonth,
  fetchScheduleOverridesForMonth,
  postSchedule,
  deleteSchedule,
  deleteEvent,
} from "@/lib/apiClient"

const DAY_LABELS = ["月", "火", "水", "木", "金", "土", "日"]

type FormState = {
  repeatType: "毎週" | "単発"
  dayOfWeek: string
  date: string
  taskName: string
  startTime: string
  endTime: string
  memo: string
  person: string
}
const emptyForm: FormState = {
  repeatType: "毎週",
  dayOfWeek: "月",
  date: "",
  taskName: "",
  startTime: "",
  endTime: "",
  memo: "",
  person: "",
}

// 今週月曜〜日曜のDate配列を生成
function getWeekDates(): Date[] {
  const today = new Date()
  const day = today.getDay()
  const monday = new Date(today)
  monday.setDate(today.getDate() - (day === 0 ? 6 : day - 1))
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday)
    d.setDate(monday.getDate() + i)
    return d
  })
}

async function fetchScheduleHiddensForMonths(months: string[]): Promise<ScheduleHiddenEntry[]> {
  const arrs = await Promise.all(months.map((m) => fetchScheduleHiddensForMonth(m)))
  return arrs.flat()
}

async function fetchScheduleOverridesForMonths(
  months: string[]
): Promise<ScheduleOverrideEntry[]> {
  const arrs = await Promise.all(months.map((m) => fetchScheduleOverridesForMonth(m)))
  return arrs.flat()
}

/** 今週の月に加え前後を含め、月の行事を取りこぼさないよう取得月を広げる */
function eventMonthsSpanningWeekWithBuffer(weekDates: readonly Date[]): string[] {
  const shiftYm = (ym: string, delta: number) => {
    const [y, m] = ym.split("-").map(Number)
    if (!Number.isFinite(y) || !Number.isFinite(m)) return formatYmJapan(weekDates[0])
    const d = new Date(y, m - 1 + delta, 1)
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`
  }
  const base = [...new Set(weekDates.map((d) => formatYmJapan(d)))]
  const w0 = formatYmJapan(weekDates[0])
  const w6 = formatYmJapan(weekDates[6])
  return [...new Set([...base, shiftYm(w0, -1), shiftYm(w6, 1), shiftYm(w6, 2), shiftYm(w6, 3)])]
}

function normalizeEventEntryWeekly(e: EventEntry): EventEntry {
  return {
    id: String(e.id ?? ""),
    date: toCalendarYmd(e.date),
    type: e.type ?? "その他",
    title: e.title ?? "",
    memo: e.memo ?? "",
    person: String(e.person ?? "").trim(),
    startTime: e.startTime ?? "",
  }
}

/** 複数月の行事API結果を id で重複排除してマージ */
function mergeEventFetchResults(arrays: EventEntry[][]): EventEntry[] {
  const map = new Map<string, EventEntry>()
  for (const arr of arrays) {
    if (!Array.isArray(arr)) continue
    for (const raw of arr) {
      const e = normalizeEventEntryWeekly(raw)
      if (e.id) map.set(e.id, e)
    }
  }
  return Array.from(map.values())
}

async function fetchEventsMergedForWeek(weekDates: readonly Date[]): Promise<EventEntry[]> {
  const months = eventMonthsSpanningWeekWithBuffer(weekDates)
  const arrs = await Promise.all(months.map((m) => fetchEvents(m)))
  return mergeEventFetchResults(arrs)
}

type MobilePanel = "week" | "form" | "supplementary"

function WeekMemoArea({
  weekKey,
  memoDate,
}: {
  weekKey: string
  memoDate: string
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
    const load = async () => {
      const res = await fetch(
        `/api/memo?targetType=schedule&targetId=${encodeURIComponent(weekKey)}&date=${encodeURIComponent(memoDate)}`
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
  }, [weekKey, memoDate])

  const handleSave = async () => {
    await fetch("/api/memo", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        targetType: "schedule",
        targetId: weekKey,
        date: memoDate,
        content,
      }),
    })
    setSaved(true)
    setTimeout(() => setSaved(false), 2000)
  }

  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden mt-4">
      <button
        type="button"
        onClick={() => setIsExpanded((prev) => !prev)}
        className="w-full flex items-center justify-between px-4 py-3 text-left hover:bg-gray-50 transition-colors"
      >
        <div className="flex items-center gap-2">
          <StickyNote size={15} className="text-amber-400" />
          <span className="text-sm font-medium text-[#1F2A44]">今週のメモ</span>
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
          placeholder="今週の持ち物・連絡事項・備忘録など..."
          footerLabel="予定に紐づかないメモ"
          targetId={weekKey}
          memoTargetType="schedule"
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
          layout="weekly"
        />
      )}
    </div>
  )
}

export default function WeeklyPage() {
  const [schedules, setSchedules]       = useState<ScheduleEntry[]>([])
  const [events, setEvents]             = useState<EventEntry[]>([])
  const [members, setMembers]           = useState<Member[]>([])
  const [scheduleHiddens, setScheduleHiddens] = useState<ScheduleHiddenEntry[]>([])
  const [scheduleOverrides, setScheduleOverrides] = useState<ScheduleOverrideEntry[]>([])
  const [scheduleClickYmd, setScheduleClickYmd] = useState("")
  const [loading, setLoading]           = useState(true)
  const [selectedPerson, setSelectedPerson] = useState<string>("all")
  const [editingId, setEditingId]       = useState<string | null>(null)
  const [form, setForm]                 = useState<FormState>(emptyForm)
  const [mobilePanel, setMobilePanel]   = useState<MobilePanel>("week")
  const [memoTarget, setMemoTarget] = useState<{
    open: boolean
    id: string
    date: string
  } | null>(null)
  const { toast, showToast, dismissToast } = useAppToast()

  const weekDates = useMemo(() => getWeekDates(), [])
  const todayYmd  = formatYmdJapan()
  const today = todayYmd
  const weekKey = getWeekKey(new Date())

  const editingSchedule = useMemo(
    () => (editingId ? schedules.find((s) => s.id === editingId) : undefined),
    [editingId, schedules]
  )

  const scheduleMemoDate = useMemo(() => {
    if (editingSchedule) return getScheduleMemoDate(editingSchedule)
    if (form.repeatType === "単発" && form.date.trim() !== "") {
      return toCalendarYmd(form.date)
    }
    return SCHEDULE_RECURRING_MEMO_DATE
  }, [editingSchedule, form.repeatType, form.date])

  useEffect(() => {
    const refreshSchedules = () => {
      if (document.visibilityState !== "visible") return
      void fetchSchedules().then(setSchedules)
    }
    document.addEventListener("visibilitychange", refreshSchedules)
    return () => document.removeEventListener("visibilitychange", refreshSchedules)
  }, [])

  useEffect(() => {
    const load = async () => {
      const hiddenMonths = [...new Set(weekDates.map((d) => formatYmJapan(d)))]
      const eventMonths = eventMonthsSpanningWeekWithBuffer(weekDates)
      const [scheduleData, memberData, ...rest] = await Promise.all([
        fetchSchedules(),
        fetchMembers(),
        ...eventMonths.map((m) => fetchEvents(m)),
        ...hiddenMonths.map((m) => fetchScheduleHiddensForMonth(m)),
        ...hiddenMonths.map((m) => fetchScheduleOverridesForMonth(m)),
      ])
      const eventMonthCount = eventMonths.length
      const hiddenMonthCount = hiddenMonths.length
      const eventArrays = rest.slice(0, eventMonthCount) as EventEntry[][]
      const hiddenArrays = rest.slice(
        eventMonthCount,
        eventMonthCount + hiddenMonthCount
      ) as ScheduleHiddenEntry[][]
      const overrideArrays = rest.slice(
        eventMonthCount + hiddenMonthCount
      ) as ScheduleOverrideEntry[][]
      setSchedules(scheduleData)
      setMembers(memberData)
      setEvents(mergeEventFetchResults(eventArrays))
      setScheduleHiddens(hiddenArrays.flat())
      setScheduleOverrides(overrideArrays.flat())
      setLoading(false)
    }
    load()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // メンバーフィルタ（person="" は全員なのでどのフィルタでも表示）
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

  const hiddenMonthsKey = useMemo(
    () => [...new Set(weekDates.map((d) => formatYmJapan(d)))].sort().join(","),
    [weekDates]
  )

  const reloadScheduleExtras = useCallback(async () => {
    const months = hiddenMonthsKey.split(",").filter(Boolean)
    const [hids, ovs] = await Promise.all([
      fetchScheduleHiddensForMonths(months),
      fetchScheduleOverridesForMonths(months),
    ])
    setScheduleHiddens(hids)
    setScheduleOverrides(ovs)
  }, [hiddenMonthsKey])
  const filteredEvents = selectedPerson === "all"
    ? events
    : events.filter(
        (e) =>
          e.person === selectedPerson ||
          String(e.person ?? "").trim() === ""
      )

  // 今週の7マスに出ていない週間予定だけ（単発の別週・毎週の「この日非表示」など）
  const supplementarySchedules = useMemo(
    () =>
      filteredSchedules.filter(
        (s) =>
          !isScheduleEntryInWeek(
            s,
            weekDates,
            filteredScheduleHiddens,
            filteredScheduleOverrides
          )
      ),
    [filteredSchedules, weekDates, filteredScheduleHiddens]
  )
  const supplementaryWeekly = useMemo(
    () => supplementarySchedules.filter((s) => s.repeatType === "毎週"),
    [supplementarySchedules]
  )
  const supplementaryOnce = useMemo(
    () => supplementarySchedules.filter((s) => s.repeatType === "単発"),
    [supplementarySchedules]
  )
  // 今週の7マスに出ていない月の行事（別週の日付など）
  const supplementaryEvents = useMemo(
    () => filteredEvents.filter((ev) => !isEventEntryInWeek(ev, weekDates)),
    [filteredEvents, weekDates]
  )
  const supplementaryTotalCount = supplementarySchedules.length + supplementaryEvents.length
  const supplementaryEventsSorted = useMemo(
    () =>
      [...supplementaryEvents].sort((a, b) => {
        const da = toCalendarYmd(a.date)
        const db = toCalendarYmd(b.date)
        if (da !== db) return da.localeCompare(db)
        return (a.startTime || "").localeCompare(b.startTime || "")
      }),
    [supplementaryEvents]
  )

  const memberById = (id: string): Member | undefined =>
    members.find((m) => m.id === id)

  const scrollFormIntoView = useCallback(() => {
    requestAnimationFrame(() => {
      document.getElementById("schedule-form")?.scrollIntoView({ behavior: "smooth", block: "nearest" })
    })
  }, [])

  // 登録または更新
  const handleSubmit = async () => {
    if (!form.taskName.trim()) return
    const isUpdate = Boolean(editingId)
    try {
      const res = isUpdate
        ? await postSchedule({ action: "updateSchedule", id: editingId, ...form })
        : await postSchedule({ action: "addSchedule", ...form })
      if (!res.ok) {
        showToast(
          await parseApiErrorMessage(
            res,
            isUpdate ? TOAST.updateFailed : TOAST.registerFailed
          ),
          "error"
        )
        return
      }
      setSchedules(await fetchSchedules())
      setEvents(await fetchEventsMergedForWeek(weekDates))
      await reloadScheduleExtras()
      setEditingId(null)
      setScheduleClickYmd("")
      setForm(emptyForm)
      setMobilePanel("week")
      showToast(isUpdate ? TOAST.scheduleUpdated : TOAST.scheduleRegistered)
    } catch {
      showToast(isUpdate ? TOAST.updateFailed : TOAST.registerFailed, "error")
    }
  }

  // 削除
  const handleDelete = async (id: string) => {
    try {
      const res = await deleteSchedule(id)
      if (!res.ok) {
        showToast(await parseApiErrorMessage(res, TOAST.deleteFailed), "error")
        return
      }
      setSchedules(await fetchSchedules())
      await reloadScheduleExtras()
      showToast(TOAST.scheduleDeleted)
    } catch {
      showToast(TOAST.deleteFailed, "error")
    }
  }

  // 月の行事を削除（週間画面の補助一覧から）
  const handleDeleteEvent = async (id: string) => {
    try {
      const res = await deleteEvent(id)
      if (!res.ok) {
        showToast(await parseApiErrorMessage(res, TOAST.deleteFailed), "error")
        return
      }
      setEvents(await fetchEventsMergedForWeek(weekDates))
      showToast(TOAST.eventDeleted)
    } catch {
      showToast(TOAST.deleteFailed, "error")
    }
  }

  // 編集開始
  const handleEdit = (entry: ScheduleEntry, cellYmd?: string) => {
    setEditingId(entry.id)
    setScheduleClickYmd(
      entry.repeatType === "毎週" && cellYmd ? cellYmd : ""
    )
    setForm({
      repeatType: entry.repeatType,
      dayOfWeek:  entry.dayOfWeek,
      date:       entry.date,
      taskName:   entry.taskName,
      startTime:  entry.startTime,
      endTime:    entry.endTime,
      memo:       entry.memo,
      person:     entry.person,
    })
    setMobilePanel("form")
    scrollFormIntoView()
  }

  const mobilePanelTabs: { id: MobilePanel; label: string; icon: ReactNode }[] = [
    { id: "week", label: "今週", icon: <LayoutGrid className="h-4 w-4 shrink-0" aria-hidden /> },
    { id: "form", label: "登録", icon: <FileEdit className="h-4 w-4 shrink-0" aria-hidden /> },
    { id: "supplementary", label: "今後の予定・行事", icon: <List className="h-4 w-4 shrink-0" aria-hidden /> },
  ]

  return (
    <div className="relative flex h-[100dvh] max-h-[100dvh] overflow-hidden">
      <div className="hidden shrink-0 lg:block">
        <Sidebar />
      </div>

      <div className="flex min-w-0 flex-1 flex-col overflow-hidden bg-gray-50">
        <PageHeader title="週間予定" subtitle="スケジュール管理" />

        <main className="flex min-h-0 flex-1 flex-col overflow-hidden px-4 py-4 sm:px-6 sm:py-5">
          <div className="mx-auto flex w-full max-w-7xl min-h-0 flex-1 flex-col">
          {/* メンバーフィルタ */}
          <div className="flex shrink-0 gap-2 overflow-x-auto pb-2 mb-3 sm:mb-4">
            <button
              type="button"
              onClick={() => setSelectedPerson("all")}
              className={`shrink-0 rounded-full px-4 py-1.5 text-sm font-medium transition-colors ${
                selectedPerson === "all"
                  ? "bg-indigo-600 text-white"
                  : "bg-white border border-gray-200 text-gray-600"
              }`}
            >
              すべて
            </button>
            {members.map((m) => (
              <button
                type="button"
                key={m.id}
                onClick={() => setSelectedPerson(m.id)}
                className={`shrink-0 flex items-center gap-1.5 rounded-full px-4 py-1.5 text-sm font-medium transition-colors ${
                  selectedPerson === m.id
                    ? `${MEMBER_CHIP_600[m.color] ?? "bg-indigo-500"} text-white`
                    : "bg-white border border-gray-200 text-gray-600"
                }`}
              >
                <span className={`w-4 h-4 rounded-full ${MEMBER_CHIP_400[m.color] ?? "bg-indigo-400"}`} />
                {m.name}
              </button>
            ))}
          </div>

          {/* 小〜中画面：表示パネルを1タップで切替（lg以上は常時2カラム） */}
          <div
            className="mb-3 flex shrink-0 gap-1.5 rounded-2xl border border-gray-100 bg-white/90 p-1 shadow-sm backdrop-blur-sm lg:hidden"
            role="tablist"
            aria-label="週間予定の表示切替"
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

          {loading ? (
            <div className="flex flex-1 items-center justify-center">
              <Loader2 className="h-8 w-8 animate-spin text-indigo-400" />
            </div>
          ) : (
            <div className="flex min-h-0 flex-1 flex-col gap-4 lg:flex-row lg:items-stretch lg:gap-6">
              {/* 左：今週＋一覧（lgで縦積み・一覧は内部スクロール） */}
              <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-4 lg:overflow-hidden">
              {/* 今週カレンダー */}
              <div
                className={`shrink-0 overflow-x-auto ${mobilePanel !== "week" ? "hidden lg:block" : ""}`}
              >
                <div className="grid min-w-[min(100%,640px)] grid-cols-7 gap-1.5 sm:gap-2 md:min-w-0">
                  {weekDates.map((date, i) => {
                    const label     = DAY_LABELS[i]
                    const ymd       = formatYmdJapan(date)
                    const isToday   = ymd === todayYmd
                    const isPastDay = ymd < todayYmd
                    const isSat     = i === 5
                    const isSun     = i === 6
                    const items     = getEventsForDate(
                      date,
                      filteredSchedules,
                      filteredEvents,
                      filteredScheduleHiddens,
                      filteredScheduleOverrides
                    )
                    const pastCardCls = isPastDay ? "opacity-55 grayscale" : ""

                    return (
                      <div key={label} className="flex flex-col">
                        {/* 曜日ヘッダー */}
                        <div className="flex flex-col items-center mb-2">
                          <span className={`text-xs font-bold mb-1 ${isSat ? "text-sky-500" : isSun ? "text-rose-500" : "text-gray-500"}`}>
                            {label}
                          </span>
                          <span className={`text-lg font-bold w-8 h-8 flex items-center justify-center rounded-full ${
                            isToday ? "bg-indigo-600 text-white" : isSat ? "text-sky-500" : isSun ? "text-rose-500" : "text-gray-800"
                          }`}>
                            {date.getDate()}
                          </span>
                        </div>

                        {/* 統合カード */}
                        {items.map((item: UnifiedEvent) => {
                          if (item.source === "schedule") {
                            // 週間予定：クリックで編集
                            const entry = schedules.find(s => s.id === item.id)
                            const m = memberById(item.person)
                            const barColor  = m ? (MEMBER_CHIP_400[m.color] ?? "bg-indigo-400") : "bg-gray-300"
                            const nameColor = m ? (MEMBER_TEXT_500[m.color] ?? "text-indigo-500") : ""
                            const timeLabel = item.time ? `${item.time}〜` : ""
                            return (
                              <div
                                key={item.id}
                                onClick={() =>
                                  entry && handleEdit(entry, formatYmdJapan(date))
                                }
                                className={`bg-white rounded-xl p-2 text-xs mb-1 shadow-sm cursor-pointer hover:shadow-md transition-shadow ${pastCardCls}`}
                              >
                                <div className={`${barColor} h-1 rounded-full mb-1`} />
                                <p className="font-medium text-gray-800 leading-tight">{item.title}</p>
                                {timeLabel && <p className="text-gray-400">{timeLabel}</p>}
                                {m && <p className={nameColor}>{m.name}</p>}
                              </div>
                            )
                          } else {
                            // 月の行事：メンバー指定時は帯をメンバーカラーに（行事種別はバッジで表示）
                            const m = item.person ? memberById(item.person) : undefined
                            const colorKey = m && MEMBER_CHIP_600[m.color] ? m.color : "indigo"
                            const barColor = m
                              ? (MEMBER_CHIP_600[colorKey] ?? "bg-indigo-600")
                              : (EVENT_TYPE_BAR[item.eventType] ?? "bg-gray-300")
                            const nameColor = m ? (MEMBER_TEXT_500[colorKey] ?? "text-indigo-600") : "text-gray-500"
                            return (
                              <div
                                key={item.id}
                                className={`bg-white rounded-xl p-2 text-xs mb-1 shadow-sm opacity-80 ${pastCardCls}`}
                              >
                                <div className={`${barColor} h-1.5 rounded-full mb-1`} />
                                <p className="font-medium text-gray-700 leading-tight">{item.title}</p>
                                {item.time ? (
                                  <p className="text-gray-400">{item.time}</p>
                                ) : null}
                                {m ? (
                                  <p className={`text-xs mt-0.5 font-medium ${nameColor}`}>{m.name}</p>
                                ) : null}
                                <p className={`text-xs mt-0.5 rounded px-1 inline-block ${EVENT_TYPE_COLOR[item.eventType] ?? EVENT_TYPE_COLOR["その他"]}`}>
                                  {item.eventType}
                                </p>
                              </div>
                            )
                          }
                        })}
                      </div>
                    )
                  })}
                </div>
              </div>

              <div
                className={`shrink-0 ${mobilePanel !== "week" ? "hidden lg:block" : ""}`}
              >
                <WeekMemoArea weekKey={weekKey} memoDate={WEEK_MEMO_DATE} />
              </div>

              {/* 今週グリッド外の週間予定・行事（補助・開閉でスクロール削減） */}
              <div
                className={`flex shrink-0 flex-col ${mobilePanel !== "supplementary" ? "hidden lg:flex" : ""}`}
              >
                <details className="rounded-xl border border-gray-100 bg-white shadow-sm">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-left marker:content-none [&::-webkit-details-marker]:hidden sm:px-4 sm:py-3">
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold tracking-wide text-slate-800">今後の予定・行事</span>
                      <span className="sr-only">
                        今週の7日のマスに表示されていない週間予定と月の行事。別週の単発・毎週の一時非表示・行事の別日など。
                      </span>
                    </span>
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-bold tabular-nums ${
                        supplementaryTotalCount > 0
                          ? "bg-slate-200/90 text-slate-700"
                          : "bg-slate-100 text-slate-400"
                      }`}
                    >
                      {supplementaryTotalCount}
                    </span>
                  </summary>
                  <div className="max-h-[min(42dvh,340px)] overflow-y-auto border-t border-gray-100 px-2 pb-3 pt-2 sm:px-3 lg:max-h-[min(36dvh,380px)]">
                    {supplementaryTotalCount === 0 ? (
                      <p className="px-1 py-4 text-center text-sm text-slate-400">
                        いまは空です
                      </p>
                    ) : (
                      <div className="space-y-4">
                        {supplementaryWeekly.length > 0 && (
                          <section aria-labelledby="sup-weekly-heading">
                            <h3 id="sup-weekly-heading" className="mb-1.5 px-1 text-[11px] font-medium tracking-wider text-slate-400">
                              毎週
                            </h3>
                            <ul className="space-y-1.5">
                              {supplementaryWeekly.map((entry) => {
                                const m = memberById(entry.person)
                                const timeLabel = entry.startTime
                                  ? `${entry.startTime}〜${entry.endTime || ""}`
                                  : ""
                                return (
                                  <li key={entry.id}>
                                    <div className="flex items-stretch gap-1 rounded-xl border border-gray-100 bg-gray-50/80 p-1 sm:gap-1.5">
                                      <button
                                        type="button"
                                        onClick={() => handleEdit(entry)}
                                        className="flex min-h-[48px] min-w-0 flex-1 items-center gap-2 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-white sm:gap-3 sm:px-3"
                                      >
                                        <CalendarClock size={17} className="shrink-0 text-indigo-400" aria-hidden />
                                        <div className="min-w-0 flex-1">
                                          <p className="truncate text-sm font-medium text-gray-800">{entry.taskName}</p>
                                          <p className="truncate text-xs text-gray-500">
                                            {entry.dayOfWeek}曜日
                                            {timeLabel ? ` · ${timeLabel}` : ""}
                                            {m ? ` · ${m.name}` : ""}
                                          </p>
                                        </div>
                                      </button>
                                      <div className="flex shrink-0 items-center gap-1 px-1">
                                        <AttachmentButton
                                          targetType="schedule"
                                          targetId={entry.id}
                                          attachmentId={entry.attachmentId}
                                          attachmentName={entry.attachmentName}
                                          onUpdate={(fileId, fileName) => {
                                            setSchedules((prev) =>
                                              prev.map((s) =>
                                                s.id === entry.id
                                                  ? {
                                                      ...s,
                                                      attachmentId: fileId,
                                                      attachmentName: fileName,
                                                    }
                                                  : s
                                              )
                                            )
                                          }}
                                          onDelete={() => {
                                            setSchedules((prev) =>
                                              prev.map((s) =>
                                                s.id === entry.id
                                                  ? {
                                                      ...s,
                                                      attachmentId: "",
                                                      attachmentName: "",
                                                    }
                                                  : s
                                              )
                                            )
                                          }}
                                        />
                                        <button
                                          type="button"
                                          onClick={() =>
                                            setMemoTarget({
                                              open: true,
                                              id: entry.id,
                                              date: getScheduleMemoDate(entry),
                                            })
                                          }
                                          className="text-gray-400 transition-colors hover:text-indigo-500"
                                          aria-label="メモ"
                                        >
                                          <StickyNote size={14} />
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => void handleDelete(entry.id)}
                                          className="flex items-center justify-center rounded-lg px-1 text-gray-400 transition-colors hover:bg-red-50 hover:text-red-500"
                                          aria-label="削除"
                                        >
                                          <Trash2 size={16} />
                                        </button>
                                      </div>
                                    </div>
                                  </li>
                                )
                              })}
                            </ul>
                          </section>
                        )}
                        {supplementaryOnce.length > 0 && (
                          <section aria-labelledby="sup-once-heading">
                            <h3 id="sup-once-heading" className="mb-1.5 px-1 text-[11px] font-medium tracking-wider text-slate-400">
                              単発
                            </h3>
                            <ul className="space-y-1.5">
                              {supplementaryOnce.map((entry) => {
                                const m = memberById(entry.person)
                                const timeLabel = entry.startTime
                                  ? `${entry.startTime}〜${entry.endTime || ""}`
                                  : ""
                                return (
                                  <li key={entry.id}>
                                    <div className="flex items-stretch gap-1 rounded-xl border border-gray-100 bg-gray-50/80 p-1 sm:gap-1.5">
                                      <button
                                        type="button"
                                        onClick={() => handleEdit(entry)}
                                        className="flex min-h-[48px] min-w-0 flex-1 items-center gap-2 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-white sm:gap-3 sm:px-3"
                                      >
                                        <CalendarClock size={17} className="shrink-0 text-indigo-400" aria-hidden />
                                        <div className="min-w-0 flex-1">
                                          <p className="truncate text-sm font-medium text-gray-800">{entry.taskName}</p>
                                          <p className="truncate text-xs text-gray-500">
                                            {entry.date}
                                            {timeLabel ? ` · ${timeLabel}` : ""}
                                            {m ? ` · ${m.name}` : ""}
                                          </p>
                                        </div>
                                      </button>
                                      <div className="flex shrink-0 items-center gap-1 px-1">
                                        <AttachmentButton
                                          targetType="schedule"
                                          targetId={entry.id}
                                          attachmentId={entry.attachmentId}
                                          attachmentName={entry.attachmentName}
                                          onUpdate={(fileId, fileName) => {
                                            setSchedules((prev) =>
                                              prev.map((s) =>
                                                s.id === entry.id
                                                  ? {
                                                      ...s,
                                                      attachmentId: fileId,
                                                      attachmentName: fileName,
                                                    }
                                                  : s
                                              )
                                            )
                                          }}
                                          onDelete={() => {
                                            setSchedules((prev) =>
                                              prev.map((s) =>
                                                s.id === entry.id
                                                  ? {
                                                      ...s,
                                                      attachmentId: "",
                                                      attachmentName: "",
                                                    }
                                                  : s
                                              )
                                            )
                                          }}
                                        />
                                        <button
                                          type="button"
                                          onClick={() =>
                                            setMemoTarget({
                                              open: true,
                                              id: entry.id,
                                              date: getScheduleMemoDate(entry),
                                            })
                                          }
                                          className="text-gray-400 transition-colors hover:text-indigo-500"
                                          aria-label="メモ"
                                        >
                                          <StickyNote size={14} />
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => void handleDelete(entry.id)}
                                          className="flex items-center justify-center rounded-lg px-1 text-gray-400 transition-colors hover:bg-red-50 hover:text-red-500"
                                          aria-label="削除"
                                        >
                                          <Trash2 size={16} />
                                        </button>
                                      </div>
                                    </div>
                                  </li>
                                )
                              })}
                            </ul>
                          </section>
                        )}
                        {supplementaryEventsSorted.length > 0 && (
                          <section aria-labelledby="sup-events-heading">
                            <h3 id="sup-events-heading" className="mb-1.5 px-1 text-[11px] font-medium tracking-wider text-slate-400">
                              月の行事
                            </h3>
                            <ul className="space-y-1.5">
                              {supplementaryEventsSorted.map((ev) => {
                                const m = memberById(ev.person)
                                const timeLabel = ev.startTime ? `${ev.startTime}〜` : ""
                                const ymd = toCalendarYmd(ev.date)
                                const monthHref =
                                  ymd.length >= 7 ? ymd.slice(0, 7) : formatYmJapan(weekDates[0])
                                return (
                                  <li key={ev.id}>
                                    <div className="flex items-stretch gap-1 rounded-xl border border-gray-100 bg-gray-50/80 p-1 sm:gap-1.5">
                                      <Link
                                        href={`/events?month=${encodeURIComponent(monthHref)}`}
                                        className="flex min-h-[48px] min-w-0 flex-1 items-center gap-2 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-white sm:gap-3 sm:px-3"
                                      >
                                        <CalendarClock size={17} className="shrink-0 text-violet-500" aria-hidden />
                                        <div className="min-w-0 flex-1">
                                          <p className="truncate text-sm font-medium text-gray-800">{ev.title}</p>
                                          <p className="truncate text-xs text-gray-500">
                                            {ymd}
                                            {timeLabel ? ` · ${timeLabel}` : ""}
                                            {m ? ` · ${m.name}` : ""}
                                            <span
                                              className={`ml-1 inline-block rounded px-1 text-[10px] ${EVENT_TYPE_COLOR[ev.type] ?? EVENT_TYPE_COLOR["その他"]}`}
                                            >
                                              {ev.type}
                                            </span>
                                          </p>
                                        </div>
                                      </Link>
                                      <button
                                        type="button"
                                        onClick={() => void handleDeleteEvent(ev.id)}
                                        className="flex shrink-0 items-center justify-center rounded-lg px-2 text-gray-400 transition-colors hover:bg-red-50 hover:text-red-500"
                                        aria-label="行事を削除"
                                      >
                                        <Trash2 size={16} />
                                      </button>
                                    </div>
                                  </li>
                                )
                              })}
                            </ul>
                          </section>
                        )}
                      </div>
                    )}
                  </div>
                </details>
              </div>
              </div>

              {/* 右：登録フォーム（lg以上で固定幅・左と同時表示） */}
              <div
                id="schedule-form"
                className={`shrink-0 overflow-y-auto rounded-2xl border border-gray-100 bg-white p-4 shadow-sm sm:p-5 max-h-[calc(100dvh-12.5rem)] lg:max-h-[calc(100dvh-7.5rem)] lg:w-[min(100%,380px)] lg:shrink-0 lg:self-start xl:w-[400px] ${mobilePanel !== "form" ? "hidden lg:block" : ""}`}
              >
                <h2 className="mb-3 text-sm font-semibold text-gray-800">
                  {editingId ? "予定を編集" : "新しい予定を登録"}
                </h2>
                {editingId && (
                  <EntryExtrasSection
                    targetType="schedule"
                    targetId={editingId}
                    memoDate={scheduleMemoDate}
                    attachmentId={
                      schedules.find((s) => s.id === editingId)?.attachmentId
                    }
                    attachmentName={
                      schedules.find((s) => s.id === editingId)?.attachmentName
                    }
                    sheetMemo={form.memo}
                    editable
                    onAttachmentUpdate={(fileId, fileName) => {
                      setSchedules((prev) =>
                        prev.map((s) =>
                          s.id === editingId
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
                          s.id === editingId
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
                        id: editingId,
                        date: scheduleMemoDate,
                      })
                    }
                  />
                )}
                {editingId &&
                  form.repeatType === "毎週" &&
                  scheduleClickYmd &&
                  editingSchedule && (
                    <ScheduleDayOverridePanel
                      schedule={editingSchedule}
                      dateYmd={scheduleClickYmd}
                      overrides={filteredScheduleOverrides}
                      onSaved={() => void reloadScheduleExtras()}
                    />
                  )}
                <div className="flex flex-col gap-3">
                  {/* 種別トグル */}
                  <div className="flex gap-2">
                    {(["毎週", "単発"] as const).map((type) => (
                      <button
                        key={type}
                        type="button"
                        onClick={() => setForm({ ...form, repeatType: type })}
                        className={`min-h-[44px] flex-1 rounded-xl px-3 text-sm font-medium transition-colors sm:min-h-0 sm:flex-none sm:px-4 ${
                          form.repeatType === type
                            ? "bg-indigo-600 text-white"
                            : "bg-gray-100 text-gray-600"
                        }`}
                      >
                        {type}
                      </button>
                    ))}
                  </div>

                  {/* 曜日 or 日付 */}
                  {form.repeatType === "毎週" ? (
                    <select
                      value={form.dayOfWeek}
                      onChange={(e) => setForm({ ...form, dayOfWeek: e.target.value })}
                      className="min-h-[44px] w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm text-gray-700 sm:min-h-0 sm:w-28"
                    >
                      {DAY_LABELS.map((d) => (
                        <option key={d} value={d}>{d}曜日</option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type="date"
                      value={form.date}
                      onChange={(e) => setForm({ ...form, date: e.target.value })}
                      className="min-h-[44px] w-full max-w-[12rem] rounded-xl border border-gray-200 px-3 py-2 text-sm text-gray-700 sm:min-h-0"
                    />
                  )}

                  {/* 担当者セレクト */}
                  <select
                    value={form.person}
                    onChange={(e) => setForm({ ...form, person: e.target.value })}
                    className="min-h-[44px] w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm text-gray-700 sm:min-h-0"
                  >
                    <option value="">全員</option>
                    {members.map((m) => (
                      <option key={m.id} value={m.id}>{m.name}</option>
                    ))}
                  </select>

                  {/* タスク名 */}
                  <input
                    type="text"
                    placeholder="例: 水泳教室"
                    value={form.taskName}
                    onChange={(e) => setForm({ ...form, taskName: e.target.value })}
                    className="min-h-[44px] w-full rounded-xl border border-gray-200 px-3 py-2 text-sm text-gray-700 sm:min-h-0"
                  />

                  {/* 時間 */}
                  <div className="flex flex-wrap gap-3">
                    <div className="flex min-w-[7rem] flex-1 flex-col gap-1 sm:flex-none">
                      <span className="text-xs text-gray-400">開始</span>
                      <input
                        type="time"
                        value={form.startTime}
                        onChange={(e) => setForm({ ...form, startTime: e.target.value })}
                        className="min-h-[44px] w-full rounded-xl border border-gray-200 px-3 py-2 text-sm text-gray-700 sm:min-h-0 sm:w-32"
                      />
                    </div>
                    <div className="flex min-w-[7rem] flex-1 flex-col gap-1 sm:flex-none">
                      <span className="text-xs text-gray-400">終了（任意）</span>
                      <input
                        type="time"
                        value={form.endTime}
                        onChange={(e) => setForm({ ...form, endTime: e.target.value })}
                        className="min-h-[44px] w-full rounded-xl border border-gray-200 px-3 py-2 text-sm text-gray-700 sm:min-h-0 sm:w-32"
                      />
                    </div>
                  </div>

                  {/* メモ（シート列・短文） */}
                  <input
                    type="text"
                    placeholder="メモ（任意）"
                    value={form.memo}
                    onChange={(e) => setForm({ ...form, memo: e.target.value })}
                    className="min-h-[44px] w-full rounded-xl border border-gray-200 px-3 py-2 text-sm text-gray-700 sm:min-h-0"
                  />


                  {/* ボタン */}
                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      type="button"
                      onClick={handleSubmit}
                      className="min-h-[44px] flex-1 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-indigo-700 sm:min-h-0 sm:flex-none"
                    >
                      {editingId ? "更新する" : "登録する"}
                    </button>
                    {editingId && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(null)
                          setScheduleClickYmd("")
                          setForm(emptyForm)
                        }}
                        className="min-h-[44px] rounded-xl bg-gray-100 px-4 py-2 text-sm font-medium text-gray-600 transition-colors hover:bg-gray-200 sm:min-h-0"
                      >
                        キャンセル
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}
          </div>
        </main>
      </div>

      {memoTarget && (
        <MemoPanel
          targetType="schedule"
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
