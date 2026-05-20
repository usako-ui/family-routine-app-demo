import type {
  Routine,
  Member,
  HistoryEntry,
  ScheduleEntry,
  EventEntry,
  MemberTime,
  ScheduleHiddenEntry,
  ScheduleOverrideEntry,
} from "@/types/routine"
import { toCalendarYmd } from "@/lib/jstFormat"

const isDemo = process.env.NEXT_PUBLIC_MODE === "demo"

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  })
}

function normalizeEventEntry(e: EventEntry): EventEntry {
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

function normalizeScheduleEntry(s: ScheduleEntry): ScheduleEntry {
  return {
    id: String(s.id ?? ""),
    repeatType: s.repeatType === "単発" ? "単発" : "毎週",
    dayOfWeek: s.dayOfWeek ?? "",
    date: toCalendarYmd(s.date),
    taskName: s.taskName ?? "",
    startTime: s.startTime ?? "",
    endTime: s.endTime ?? "",
    memo: s.memo ?? "",
    person: String(s.person ?? "").trim(),
    attachmentId: s.attachmentId ?? "",
    attachmentName: s.attachmentName ?? "",
  }
}

/** ホーム初回読み込み用（本番は home-bootstrap API と同等の形） */
export type HomeBootstrapPayload = {
  routines: Routine[]
  members: Member[]
  history: HistoryEntry[]
  defaultMemberId: string
  memberTimes?: MemberTime[]
}

export async function fetchHomeBootstrap(
  date: string,
  init?: RequestInit
): Promise<HomeBootstrapPayload> {
  if (isDemo) {
    const { getDemoRoutines, getDemoMembers, getDemoHistory, getDemoMemberTimes } =
      await import("@/lib/demoStorage")
    const members = getDemoMembers()
    const routines = getDemoRoutines()
    const sorted = [...members].sort((a, b) => a.order - b.order)
    const firstChild = sorted.find((m) => m.role === "child")
    const defaultMemberId = firstChild?.id ?? sorted[0]?.id ?? ""
    let history: HistoryEntry[] = []
    if (defaultMemberId) {
      history = getDemoHistory(date, defaultMemberId)
    }
    return {
      routines,
      members,
      history,
      defaultMemberId,
      memberTimes: defaultMemberId ? getDemoMemberTimes(defaultMemberId) : [],
    }
  }
  const res = await fetch(`/api/home-bootstrap?date=${encodeURIComponent(date)}`, init)
  if (!res.ok) throw new Error("bootstrap failed")
  const payload = (await res.json()) as HomeBootstrapPayload
  return payload
}

export async function fetchMemberTimes(memberId: string, init?: RequestInit): Promise<MemberTime[]> {
  if (isDemo) {
    const { getDemoMemberTimes } = await import("@/lib/demoStorage")
    return getDemoMemberTimes(memberId)
  }
  const res = await fetch(`/api/member-time?memberId=${encodeURIComponent(memberId)}`, init)
  if (!res.ok) throw new Error("member-time failed")
  const data: unknown = await res.json()
  return Array.isArray(data) ? (data as MemberTime[]) : []
}

export async function fetchRoutines(): Promise<Routine[]> {
  if (isDemo) {
    const { getDemoRoutines } = await import("@/lib/demoStorage")
    return getDemoRoutines()
  }
  const res = await fetch("/api/routine")
  const data: unknown = await res.json()
  return Array.isArray(data) ? (data as Routine[]) : []
}

export async function fetchMembers(): Promise<Member[]> {
  if (isDemo) {
    const { getDemoMembers } = await import("@/lib/demoStorage")
    return getDemoMembers()
  }
  const res = await fetch("/api/member")
  const data: unknown = await res.json()
  if (!Array.isArray(data)) return []
  return (data as Member[])
    .map((m) => ({
      ...m,
      role: m.role === "adult" ? ("adult" as const) : ("child" as const),
    }))
    .sort((a, b) => a.order - b.order)
}

export async function fetchHistory(date: string, memberId: string): Promise<HistoryEntry[]> {
  if (isDemo) {
    const { getDemoHistory } = await import("@/lib/demoStorage")
    return getDemoHistory(date, memberId)
  }
  const res = await fetch(
    `/api/history?date=${encodeURIComponent(date)}&memberId=${encodeURIComponent(memberId)}`
  )
  const data: unknown = await res.json()
  return Array.isArray(data) ? (data as HistoryEntry[]) : []
}

export async function postHistory(entry: {
  date: string
  routineId: string
  completed: boolean
  memberId: string
}): Promise<void> {
  if (isDemo) {
    const { saveDemoHistory } = await import("@/lib/demoStorage")
    saveDemoHistory({ ...entry })
    return
  }
  await fetch("/api/history", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(entry),
  })
}

export async function fetchSchedules(): Promise<ScheduleEntry[]> {
  if (isDemo) {
    const { getDemoSchedules } = await import("@/lib/demoStorage")
    return getDemoSchedules()
  }
  const res = await fetch("/api/schedule")
  const data: unknown = await res.json()
  return Array.isArray(data) ? (data as ScheduleEntry[]) : []
}

export async function fetchEvents(month: string): Promise<EventEntry[]> {
  if (isDemo) {
    const { getDemoEvents } = await import("@/lib/demoStorage")
    return getDemoEvents(month)
  }
  const res = await fetch(`/api/event?month=${encodeURIComponent(month)}`)
  const data: unknown = await res.json()
  return Array.isArray(data) ? (data as EventEntry[]) : []
}

export async function fetchScheduleOverridesForMonth(
  month: string
): Promise<ScheduleOverrideEntry[]> {
  if (isDemo) {
    const { getDemoScheduleOverridesForMonth } = await import("@/lib/demoStorage")
    return getDemoScheduleOverridesForMonth(month)
  }
  const res = await fetch(
    `/api/schedule-override?month=${encodeURIComponent(month)}`
  )
  const data: unknown = await res.json()
  return Array.isArray(data) ? (data as ScheduleOverrideEntry[]) : []
}

export async function fetchScheduleHiddensForMonth(month: string): Promise<ScheduleHiddenEntry[]> {
  if (isDemo) {
    const { getDemoScheduleHiddenForMonth } = await import("@/lib/demoStorage")
    return getDemoScheduleHiddenForMonth(month)
  }
  const res = await fetch(`/api/schedule-hidden?month=${encodeURIComponent(month)}`)
  const data: unknown = await res.json()
  return Array.isArray(data) ? (data as ScheduleHiddenEntry[]) : []
}

/** 月の行事ページ用：行事・週間予定・メンバー・非表示をまとめて取得 */
export async function fetchEventsPageData(month: string): Promise<{
  evData: EventEntry[]
  scData: ScheduleEntry[]
  mbData: Member[]
  hidData: ScheduleHiddenEntry[]
  ovrData: ScheduleOverrideEntry[]
}> {
  if (isDemo) {
    const {
      getDemoEvents,
      getDemoSchedules,
      getDemoMembers,
      getDemoScheduleHiddenForMonth,
      getDemoScheduleOverridesForMonth,
    } = await import("@/lib/demoStorage")
    const evData = getDemoEvents(month).map(normalizeEventEntry)
    const scData = getDemoSchedules().map(normalizeScheduleEntry)
    const mbData = getDemoMembers()
    const hidData = getDemoScheduleHiddenForMonth(month)
    const ovrData = getDemoScheduleOverridesForMonth(month)
    return { evData, scData, mbData, hidData, ovrData }
  }
  const [evRes, scRes, mbRes, hidRes, ovrRes] = await Promise.all([
    fetch(`/api/event?month=${encodeURIComponent(month)}`),
    fetch("/api/schedule"),
    fetch("/api/member"),
    fetch(`/api/schedule-hidden?month=${encodeURIComponent(month)}`),
    fetch(`/api/schedule-override?month=${encodeURIComponent(month)}`),
  ])
  const evJson: unknown = await evRes.json()
  const evData: EventEntry[] = Array.isArray(evJson)
    ? (evJson as EventEntry[]).map(normalizeEventEntry)
    : []
  const scJson: unknown = await scRes.json()
  const scData: ScheduleEntry[] = Array.isArray(scJson)
    ? (scJson as ScheduleEntry[]).map(normalizeScheduleEntry)
    : []
  const mbJson: unknown = await mbRes.json()
  const mbData: Member[] = (Array.isArray(mbJson) ? (mbJson as Member[]) : [])
    .map((m) => ({
      ...m,
      role: m.role === "adult" ? ("adult" as const) : ("child" as const),
    }))
    .sort((a, b) => a.order - b.order)
  const hidRaw: unknown = await hidRes.json()
  const hidData: ScheduleHiddenEntry[] = Array.isArray(hidRaw) ? hidRaw : []
  const ovrRaw: unknown = await ovrRes.json()
  const ovrData: ScheduleOverrideEntry[] = Array.isArray(ovrRaw) ? ovrRaw : []
  return { evData, scData, mbData, hidData, ovrData }
}

// --- メンバー API ---

export async function postMember(body: {
  name: string
  color: string
  order: number
  role: string
}): Promise<Response> {
  if (isDemo) {
    const { addDemoMember } = await import("@/lib/demoStorage")
    const role = body.role === "adult" ? ("adult" as const) : ("child" as const)
    const r = addDemoMember({
      name: body.name,
      color: body.color,
      order: body.order,
      role,
    })
    if (!r.ok) return jsonResponse({ error: r.error }, 400)
    return jsonResponse({ success: true })
  }
  return fetch("/api/member", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  })
}

export async function putMember(body: {
  id: string
  name: string
  color: string
  order: number
  role: string
}): Promise<Response> {
  if (isDemo) {
    const { updateDemoMember } = await import("@/lib/demoStorage")
    const role = body.role === "adult" ? ("adult" as const) : ("child" as const)
    const r = updateDemoMember({
      id: body.id,
      name: body.name,
      color: body.color,
      order: body.order,
      role,
    })
    if (!r.ok) return jsonResponse({ error: r.error }, 400)
    return jsonResponse({ success: true })
  }
  return fetch("/api/member", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  })
}

export async function deleteMember(id: string): Promise<Response> {
  if (isDemo) {
    const { deleteDemoMember } = await import("@/lib/demoStorage")
    const r = deleteDemoMember(id)
    if (!r.ok) return jsonResponse({ error: r.error }, 400)
    return jsonResponse({ success: true })
  }
  return fetch("/api/member", {
    method: "DELETE",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ id }),
  })
}

// --- ルーティン API ---

export async function postRoutine(body: Record<string, unknown>): Promise<Response> {
  if (isDemo) {
    const { addDemoRoutine } = await import("@/lib/demoStorage")
    const category = body.category as Routine["category"]
    const taskName = String(body.taskName ?? "")
    const order = Number(body.order ?? 0)
    const estimatedTime = String(body.estimatedTime ?? "")
    const audience = body.audience as Routine["audience"] | undefined
    const assigned = body.assignedMemberIds
    const assignedMemberIds = Array.isArray(assigned)
      ? (assigned as unknown[]).map((x) => String(x))
      : undefined
    const { id } = addDemoRoutine({
      category,
      taskName,
      order,
      estimatedTime,
      audience,
      assignedMemberIds,
    })
    return jsonResponse({ success: true, id })
  }
  return fetch("/api/routine", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  })
}

export async function putRoutine(body: Record<string, unknown>): Promise<Response> {
  if (isDemo) {
    const { updateDemoRoutine } = await import("@/lib/demoStorage")
    const id = String(body.id ?? "")
    const category = body.category as Routine["category"]
    const taskName = String(body.taskName ?? "")
    const order = Number(body.order ?? 0)
    const estimatedTime = String(body.estimatedTime ?? "")
    const audience = body.audience as Routine["audience"] | undefined
    const assigned = body.assignedMemberIds
    const assignedMemberIds = Array.isArray(assigned)
      ? (assigned as unknown[]).map((x) => String(x))
      : undefined
    const r = updateDemoRoutine({
      id,
      category,
      taskName,
      order,
      estimatedTime,
      audience,
      assignedMemberIds,
    })
    if (!r.ok) return jsonResponse({ error: r.error }, 400)
    return jsonResponse({ success: true })
  }
  return fetch("/api/routine", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  })
}

// --- メンバー別目安時刻 API ---

export async function postMemberTime(body: {
  memberId: string
  routineId: string
  estimatedTime: string
}): Promise<Response> {
  if (isDemo) {
    const { upsertDemoMemberTime } = await import("@/lib/demoStorage")
    const r = upsertDemoMemberTime(body)
    if (!r.ok) return jsonResponse({ error: r.error }, 400)
    return jsonResponse({ success: true })
  }
  return fetch("/api/member-time", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  })
}

export async function deleteMemberTime(body: { memberId: string; routineId: string }): Promise<Response> {
  if (isDemo) {
    const { removeDemoMemberTime } = await import("@/lib/demoStorage")
    const r = removeDemoMemberTime(body.memberId, body.routineId)
    if (!r.ok) return jsonResponse({ error: r.error }, 400)
    return jsonResponse({ success: true })
  }
  return fetch("/api/member-time", {
    method: "DELETE",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  })
}

// --- 週間予定 API ---

export async function postSchedule(body: Record<string, unknown>): Promise<Response> {
  if (isDemo) {
    const { applyDemoSchedulePost } = await import("@/lib/demoStorage")
    applyDemoSchedulePost(body)
    return jsonResponse({ success: true })
  }
  return fetch("/api/schedule", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  })
}

export async function deleteSchedule(id: string): Promise<Response> {
  if (isDemo) {
    const { deleteDemoSchedule } = await import("@/lib/demoStorage")
    deleteDemoSchedule(id)
    return jsonResponse({ success: true })
  }
  return fetch("/api/schedule", {
    method: "DELETE",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ id }),
  })
}

// --- 行事 API ---

export async function postEvent(body: Record<string, unknown>): Promise<Response> {
  if (isDemo) {
    const { addDemoEventFromPayload } = await import("@/lib/demoStorage")
    addDemoEventFromPayload({
      date: String(body.date ?? ""),
      startTime: String(body.startTime ?? ""),
      type: String(body.type ?? "学校行事"),
      title: String(body.title ?? ""),
      memo: String(body.memo ?? ""),
      person: String(body.person ?? ""),
    })
    return jsonResponse({ success: true })
  }
  return fetch("/api/event", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  })
}

export async function putEvent(body: Record<string, unknown>): Promise<Response> {
  if (isDemo) {
    const { updateDemoEventFromPayload } = await import("@/lib/demoStorage")
    const r = updateDemoEventFromPayload({
      id: String(body.id ?? ""),
      date: String(body.date ?? ""),
      startTime: String(body.startTime ?? ""),
      type: String(body.type ?? "学校行事"),
      title: String(body.title ?? ""),
      memo: String(body.memo ?? ""),
      person: String(body.person ?? ""),
    })
    if (!r.ok) return jsonResponse({ error: r.error }, 400)
    return jsonResponse({ success: true })
  }
  return fetch("/api/event", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  })
}

export async function deleteEvent(id: string): Promise<Response> {
  if (isDemo) {
    const { deleteDemoEvent } = await import("@/lib/demoStorage")
    deleteDemoEvent(id)
    return jsonResponse({ success: true })
  }
  return fetch("/api/event", {
    method: "DELETE",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ id }),
  })
}

// --- 週間予定の非表示 API ---

export async function postScheduleHidden(body: { date: string; scheduleId: string }): Promise<Response> {
  if (isDemo) {
    const { addDemoScheduleHidden } = await import("@/lib/demoStorage")
    addDemoScheduleHidden(body)
    return jsonResponse({ success: true })
  }
  return fetch("/api/schedule-hidden", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  })
}

export async function deleteScheduleHidden(id: string): Promise<Response> {
  if (isDemo) {
    const { deleteDemoScheduleHiddenById } = await import("@/lib/demoStorage")
    deleteDemoScheduleHiddenById(id)
    return jsonResponse({ success: true })
  }
  return fetch("/api/schedule-hidden", {
    method: "DELETE",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ id }),
  })
}

export async function upsertScheduleOverride(body: {
  date: string
  scheduleId: string
  cancelled: boolean
  startTime?: string
  endTime?: string
}): Promise<Response> {
  if (isDemo) {
    const { upsertDemoScheduleOverride } = await import("@/lib/demoStorage")
    upsertDemoScheduleOverride(body)
    return jsonResponse({ success: true })
  }
  return fetch("/api/schedule-override", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  })
}

export async function deleteScheduleOverride(id: string): Promise<Response> {
  if (isDemo) {
    const { deleteDemoScheduleOverrideById } = await import("@/lib/demoStorage")
    deleteDemoScheduleOverrideById(id)
    return jsonResponse({ success: true })
  }
  return fetch("/api/schedule-override", {
    method: "DELETE",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ id }),
  })
}
