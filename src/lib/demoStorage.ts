"use client"

// デモ用初期データ（localStorage 未使用時の既定値）
import type {
  Routine,
  HistoryEntry,
  Member,
  MemberTime,
  ScheduleEntry,
  EventEntry,
  ScheduleHiddenEntry,
  ScheduleOverrideEntry,
  Category,
  RoutineAudience,
} from "@/types/routine"

export const DEMO_ROUTINES: Routine[] = [
  { id: "Rt-00001", category: "朝", taskName: "着替える", order: 1, estimatedTime: "07:00" },
  { id: "Rt-00002", category: "朝", taskName: "着替えをたたむ", order: 2, estimatedTime: "07:05" },
  { id: "Rt-00003", category: "朝", taskName: "片付ける", order: 3, estimatedTime: "07:10" },
  { id: "Rt-00004", category: "朝", taskName: "ご飯を食べる", order: 4, estimatedTime: "07:20" },
  {
    id: "Rt-00005",
    category: "朝",
    taskName: "歯みがき・顔を洗う・髪を整える",
    order: 5,
    estimatedTime: "07:40",
  },
  { id: "Rt-00006", category: "朝", taskName: "登校準備・忘れ物確認", order: 6, estimatedTime: "07:50" },
  { id: "Rt-00007", category: "朝", taskName: "朝学習", order: 7, estimatedTime: "08:00" },
  { id: "Rt-00008", category: "朝", taskName: "洗濯物を片付ける", order: 8, estimatedTime: "08:15" },
  { id: "Rt-00009", category: "朝", taskName: "机まわりの整理整頓", order: 9, estimatedTime: "08:20" },
  { id: "Rt-00010", category: "帰宅後", taskName: "手洗い・うがい", order: 1, estimatedTime: "16:00" },
  { id: "Rt-00011", category: "帰宅後", taskName: "連絡帳・プリントを出す", order: 2, estimatedTime: "16:10" },
  { id: "Rt-00012", category: "帰宅後", taskName: "時間割を確認する", order: 3, estimatedTime: "16:20" },
  { id: "Rt-00013", category: "帰宅後", taskName: "荷物を棚に納める", order: 4, estimatedTime: "16:30" },
  { id: "Rt-00014", category: "帰宅後", taskName: "宿題", order: 5, estimatedTime: "16:40" },
  { id: "Rt-00015", category: "帰宅後", taskName: "家庭学習", order: 6, estimatedTime: "17:00" },
  { id: "Rt-00016", category: "帰宅後", taskName: "机まわりの整理整頓", order: 7, estimatedTime: "17:30" },
  { id: "Rt-00017", category: "帰宅後", taskName: "お風呂", order: 8, estimatedTime: "18:00" },
  { id: "Rt-00018", category: "帰宅後", taskName: "ご飯を食べる", order: 9, estimatedTime: "19:00" },
  {
    id: "Rt-00019",
    category: "帰宅後",
    taskName: "歯みがき・片付け・翌日の準備・確認",
    order: 10,
    estimatedTime: "20:00",
  },
  { id: "Rt-00020", category: "帰宅後", taskName: "トイレ", order: 11, estimatedTime: "20:30" },
  { id: "Rt-00021", category: "帰宅後", taskName: "就寝", order: 12, estimatedTime: "21:00" },
]

export const DEMO_MEMBERS: Member[] = [
  { id: "Mb-00001", name: "さくら", color: "rose", order: 1, role: "child" },
  { id: "Mb-00002", name: "あお", color: "sky", order: 2, role: "child" },
  { id: "Mb-00003", name: "ママ", color: "violet", order: 3, role: "adult" },
  { id: "Mb-00004", name: "パパ", color: "indigo", order: 4, role: "adult" },
]

export const DEMO_SCHEDULES: ScheduleEntry[] = [
  {
    id: "Sc-00001",
    repeatType: "毎週",
    dayOfWeek: "月",
    date: "",
    taskName: "英語",
    startTime: "16:00",
    endTime: "17:00",
    memo: "",
    person: "Mb-00001",
  },
  {
    id: "Sc-00002",
    repeatType: "毎週",
    dayOfWeek: "水",
    date: "",
    taskName: "スイミング",
    startTime: "17:00",
    endTime: "18:00",
    memo: "",
    person: "Mb-00002",
  },
  {
    id: "Sc-00003",
    repeatType: "毎週",
    dayOfWeek: "金",
    date: "",
    taskName: "ピアノ",
    startTime: "16:00",
    endTime: "17:00",
    memo: "",
    person: "Mb-00001",
  },
]

const KEYS = {
  history: "demo_history",
  schedules: "demo_schedules",
  events: "demo_events",
  memberTimes: "demo_member_times",
  routines: "demo_routines",
  members: "demo_members",
  scheduleHidden: "demo_schedule_hidden",
} as const

function cloneRoutinesSeed(): Routine[] {
  return DEMO_ROUTINES.map((r) => ({ ...r }))
}

function cloneMembersSeed(): Member[] {
  return DEMO_MEMBERS.map((m) => ({ ...m }))
}

function cloneSchedulesSeed(): ScheduleEntry[] {
  return DEMO_SCHEDULES.map((s) => ({ ...s }))
}

function normalizeMemberRole(m: Member): Member {
  return { ...m, role: m.role === "adult" ? "adult" : "child" }
}

/** 固定ルーティン一覧（読み取り用・常にコピーではない参照に注意） */
export function getDemoRoutines(): Routine[] {
  if (typeof window === "undefined") return cloneRoutinesSeed()
  const raw = localStorage.getItem(KEYS.routines)
  if (!raw) return cloneRoutinesSeed()
  const parsed: unknown = JSON.parse(raw)
  return Array.isArray(parsed) ? (parsed as Routine[]) : cloneRoutinesSeed()
}

function persistRoutines(list: Routine[]): void {
  if (typeof window === "undefined") return
  localStorage.setItem(KEYS.routines, JSON.stringify(list))
}

/** メンバー一覧（表示順でソート済み） */
export function getDemoMembers(): Member[] {
  const raw = readMembersRaw()
  return [...raw].map(normalizeMemberRole).sort((a, b) => a.order - b.order)
}

function readMembersRaw(): Member[] {
  if (typeof window === "undefined") return cloneMembersSeed()
  const raw = localStorage.getItem(KEYS.members)
  if (!raw) return cloneMembersSeed()
  const parsed: unknown = JSON.parse(raw)
  return Array.isArray(parsed) ? (parsed as Member[]).map(normalizeMemberRole) : cloneMembersSeed()
}

function writeMembersRaw(list: Member[]): void {
  if (typeof window === "undefined") return
  localStorage.setItem(KEYS.members, JSON.stringify(list.map(normalizeMemberRole)))
}

export function addDemoMember(entry: {
  name: string
  color: string
  order: number
  role: Member["role"]
}): { ok: true; id: string } | { ok: false; error: string } {
  if (typeof window === "undefined") return { ok: false, error: "クライアントのみ" }
  const list = readMembersRaw()
  const id = `Mb-${Date.now().toString(36)}`
  list.push({ id, name: entry.name.trim(), color: entry.color, order: entry.order, role: entry.role })
  writeMembersRaw(list)
  return { ok: true, id }
}

export function updateDemoMember(entry: {
  id: string
  name: string
  color: string
  order: number
  role: Member["role"]
}): { ok: true } | { ok: false; error: string } {
  if (typeof window === "undefined") return { ok: false, error: "クライアントのみ" }
  const list = readMembersRaw()
  const idx = list.findIndex((m) => m.id === entry.id)
  if (idx < 0) return { ok: false, error: "見つかりません" }
  list[idx] = {
    id: entry.id,
    name: entry.name.trim(),
    color: entry.color,
    order: entry.order,
    role: entry.role,
  }
  writeMembersRaw(list)
  return { ok: true }
}

export function deleteDemoMember(id: string): { ok: true } | { ok: false; error: string } {
  if (typeof window === "undefined") return { ok: false, error: "クライアントのみ" }
  const list = readMembersRaw().filter((m) => m.id !== id)
  writeMembersRaw(list)
  const mtRaw = localStorage.getItem(KEYS.memberTimes)
  if (mtRaw) {
    const mt: MemberTime[] = JSON.parse(mtRaw) as MemberTime[]
    localStorage.setItem(KEYS.memberTimes, JSON.stringify(mt.filter((x) => x.memberId !== id)))
  }
  return { ok: true }
}

export function addDemoRoutine(input: {
  category: Category
  taskName: string
  order: number
  estimatedTime?: string
  audience?: RoutineAudience
  assignedMemberIds?: string[]
}): { id: string } {
  const list = getDemoRoutines().map((r) => ({ ...r }))
  const id = `Rt-${Date.now().toString(36)}`
  list.push({
    id,
    category: input.category,
    taskName: input.taskName.trim(),
    order: input.order,
    estimatedTime: input.estimatedTime?.trim() || undefined,
    audience: input.audience,
    assignedMemberIds: input.assignedMemberIds,
  })
  persistRoutines(list)
  return { id }
}

export function updateDemoRoutine(input: {
  id: string
  category: Category
  taskName: string
  order: number
  estimatedTime?: string
  audience?: RoutineAudience
  assignedMemberIds?: string[]
}): { ok: true } | { ok: false; error: string } {
  const list = getDemoRoutines().map((r) => ({ ...r }))
  const idx = list.findIndex((r) => r.id === input.id)
  if (idx < 0) return { ok: false, error: "見つかりません" }
  list[idx] = {
    ...list[idx],
    category: input.category,
    taskName: input.taskName.trim(),
    order: input.order,
    estimatedTime: input.estimatedTime?.trim() || undefined,
    audience: input.audience,
    assignedMemberIds: input.assignedMemberIds,
  }
  persistRoutines(list)
  return { ok: true }
}

// --- メンバー別目安時刻（全件ストア） ---
function readAllMemberTimes(): MemberTime[] {
  if (typeof window === "undefined") return []
  const raw = localStorage.getItem(KEYS.memberTimes)
  return raw ? (JSON.parse(raw) as MemberTime[]) : []
}

function writeAllMemberTimes(list: MemberTime[]): void {
  if (typeof window === "undefined") return
  localStorage.setItem(KEYS.memberTimes, JSON.stringify(list))
}

export function getDemoMemberTimes(memberId: string): MemberTime[] {
  if (!memberId) return []
  return readAllMemberTimes().filter((mt) => mt.memberId === memberId)
}

export function upsertDemoMemberTime(input: {
  memberId: string
  routineId: string
  estimatedTime: string
}): { ok: true } | { ok: false; error: string } {
  if (typeof window === "undefined") return { ok: false, error: "クライアントのみ" }
  const all = readAllMemberTimes()
  const idx = all.findIndex((x) => x.memberId === input.memberId && x.routineId === input.routineId)
  if (idx >= 0) {
    all[idx] = { ...all[idx], estimatedTime: input.estimatedTime }
  } else {
    const id = `Mt-${Date.now().toString(36)}`
    all.push({
      id,
      memberId: input.memberId,
      routineId: input.routineId,
      estimatedTime: input.estimatedTime,
    })
  }
  writeAllMemberTimes(all)
  return { ok: true }
}

export function removeDemoMemberTime(memberId: string, routineId: string): { ok: true } | { ok: false; error: string } {
  if (typeof window === "undefined") return { ok: false, error: "クライアントのみ" }
  writeAllMemberTimes(readAllMemberTimes().filter((x) => !(x.memberId === memberId && x.routineId === routineId)))
  return { ok: true }
}

// --- 週間予定の非表示 ---
function readAllScheduleHidden(): ScheduleHiddenEntry[] {
  if (typeof window === "undefined") return []
  const raw = localStorage.getItem(KEYS.scheduleHidden)
  return raw ? (JSON.parse(raw) as ScheduleHiddenEntry[]) : []
}

function writeAllScheduleHidden(list: ScheduleHiddenEntry[]): void {
  if (typeof window === "undefined") return
  localStorage.setItem(KEYS.scheduleHidden, JSON.stringify(list))
}

export function getDemoScheduleHiddenForMonth(month: string): ScheduleHiddenEntry[] {
  return readAllScheduleHidden().filter((h) => h.date.startsWith(month))
}

export function addDemoScheduleHidden(input: { date: string; scheduleId: string }): { id: string } {
  const all = readAllScheduleHidden()
  const dup = all.find((h) => h.date === input.date && h.scheduleId === input.scheduleId)
  if (dup) return { id: dup.id }
  const id = `Sh-${Date.now().toString(36)}`
  all.push({ id, date: input.date, scheduleId: input.scheduleId })
  writeAllScheduleHidden(all)
  return { id }
}

export function deleteDemoScheduleHiddenById(id: string): void {
  writeAllScheduleHidden(readAllScheduleHidden().filter((h) => h.id !== id))
}

// --- 週間予定の例外（その日だけ） ---
const KEYS_OVERRIDE = "demo_schedule_override" as const

function readAllScheduleOverrides(): ScheduleOverrideEntry[] {
  if (typeof window === "undefined") return []
  const raw = localStorage.getItem(KEYS_OVERRIDE)
  return raw ? (JSON.parse(raw) as ScheduleOverrideEntry[]) : []
}

function writeAllScheduleOverrides(list: ScheduleOverrideEntry[]): void {
  if (typeof window === "undefined") return
  localStorage.setItem(KEYS_OVERRIDE, JSON.stringify(list))
}

export function getDemoScheduleOverridesForMonth(
  month: string
): ScheduleOverrideEntry[] {
  return readAllScheduleOverrides().filter((o) => o.date.startsWith(month))
}

export function upsertDemoScheduleOverride(input: {
  date: string
  scheduleId: string
  cancelled: boolean
  startTime?: string
  endTime?: string
}): { id: string } {
  const all = readAllScheduleOverrides()
  const idx = all.findIndex(
    (o) => o.date === input.date && o.scheduleId === input.scheduleId
  )
  const startTime = input.startTime?.trim() ?? ""
  const endTime = input.endTime?.trim() ?? ""
  if (!input.cancelled && !startTime && !endTime) {
    if (idx >= 0) all.splice(idx, 1)
    writeAllScheduleOverrides(all)
    return { id: "" }
  }
  const row: ScheduleOverrideEntry = {
    id: idx >= 0 ? all[idx].id : `Ov-${Date.now().toString(36)}`,
    date: input.date,
    scheduleId: input.scheduleId,
    cancelled: input.cancelled,
    startTime,
    endTime,
  }
  if (idx >= 0) all[idx] = row
  else all.push(row)
  writeAllScheduleOverrides(all)
  return { id: row.id }
}

export function deleteDemoScheduleOverrideById(id: string): void {
  writeAllScheduleOverrides(readAllScheduleOverrides().filter((o) => o.id !== id))
}

// --- 週間予定 ---
export function getDemoSchedules(): ScheduleEntry[] {
  if (typeof window === "undefined") return cloneSchedulesSeed()
  const raw = localStorage.getItem(KEYS.schedules)
  if (!raw) return cloneSchedulesSeed()
  const parsed: unknown = JSON.parse(raw)
  return Array.isArray(parsed) ? (parsed as ScheduleEntry[]) : cloneSchedulesSeed()
}

export function saveDemoSchedule(entry: ScheduleEntry): void {
  if (typeof window === "undefined") return
  const all = getDemoSchedules().map((s) => ({ ...s }))
  const idx = all.findIndex((s) => s.id === entry.id)
  if (idx >= 0) {
    all[idx] = entry
  } else {
    all.push(entry)
  }
  localStorage.setItem(KEYS.schedules, JSON.stringify(all))
}

export function deleteDemoSchedule(id: string): void {
  if (typeof window === "undefined") return
  const all = getDemoSchedules().filter((s) => s.id !== id)
  localStorage.setItem(KEYS.schedules, JSON.stringify(all))
}

/** 週間予定 API と同様の body（addSchedule / updateSchedule） */
export function applyDemoSchedulePost(body: Record<string, unknown>): void {
  const action = String(body.action ?? "")
  if (action === "addSchedule") {
    const id = `Sc-${Date.now().toString(36)}`
    const entry: ScheduleEntry = {
      id,
      repeatType: body.repeatType === "単発" ? "単発" : "毎週",
      dayOfWeek: String(body.dayOfWeek ?? ""),
      date: String(body.date ?? ""),
      taskName: String(body.taskName ?? "").trim(),
      startTime: String(body.startTime ?? ""),
      endTime: String(body.endTime ?? ""),
      memo: String(body.memo ?? ""),
      person: String(body.person ?? "").trim(),
    }
    saveDemoSchedule(entry)
    return
  }
  if (action === "updateSchedule") {
    const id = String(body.id ?? "")
    const list = getDemoSchedules().map((s) => ({ ...s }))
    const idx = list.findIndex((s) => s.id === id)
    if (idx < 0) return
    list[idx] = {
      id,
      repeatType: body.repeatType === "単発" ? "単発" : "毎週",
      dayOfWeek: String(body.dayOfWeek ?? ""),
      date: String(body.date ?? ""),
      taskName: String(body.taskName ?? "").trim(),
      startTime: String(body.startTime ?? ""),
      endTime: String(body.endTime ?? ""),
      memo: String(body.memo ?? ""),
      person: String(body.person ?? "").trim(),
    }
    localStorage.setItem(KEYS.schedules, JSON.stringify(list))
  }
}

// --- 行事 ---
function readAllEvents(): EventEntry[] {
  if (typeof window === "undefined") return []
  const raw = localStorage.getItem(KEYS.events)
  return raw ? (JSON.parse(raw) as EventEntry[]) : []
}

function writeAllEvents(list: EventEntry[]): void {
  if (typeof window === "undefined") return
  localStorage.setItem(KEYS.events, JSON.stringify(list))
}

export function getDemoEvents(month: string): EventEntry[] {
  return readAllEvents().filter((e) => e.date.startsWith(month))
}

export function saveDemoEvent(entry: EventEntry): void {
  const all = readAllEvents()
  const idx = all.findIndex((e) => e.id === entry.id)
  if (idx >= 0) {
    all[idx] = entry
  } else {
    all.push(entry)
  }
  writeAllEvents(all)
}

export function addDemoEventFromPayload(payload: {
  date: string
  startTime?: string
  type?: string
  title: string
  memo?: string
  person?: string
}): { id: string } {
  const id = `Ev-${Date.now().toString(36)}`
  saveDemoEvent({
    id,
    date: payload.date,
    type: payload.type ?? "その他",
    title: payload.title.trim(),
    memo: payload.memo ?? "",
    person: String(payload.person ?? "").trim(),
    startTime: payload.startTime ?? "",
  })
  return { id }
}

export function updateDemoEventFromPayload(payload: {
  id: string
  date: string
  startTime?: string
  type?: string
  title: string
  memo?: string
  person?: string
}): { ok: true } | { ok: false; error: string } {
  const all = readAllEvents()
  const idx = all.findIndex((e) => e.id === payload.id)
  if (idx < 0) return { ok: false, error: "見つかりません" }
  all[idx] = {
    id: payload.id,
    date: payload.date,
    type: payload.type ?? "その他",
    title: payload.title.trim(),
    memo: payload.memo ?? "",
    person: String(payload.person ?? "").trim(),
    startTime: payload.startTime ?? "",
  }
  writeAllEvents(all)
  return { ok: true }
}

export function deleteDemoEvent(id: string): void {
  writeAllEvents(readAllEvents().filter((e) => e.id !== id))
}

// 履歴取得（完了 true のみ。ホームの完了マップ構築用）
export function getDemoHistory(date: string, memberId: string): HistoryEntry[] {
  if (typeof window === "undefined") return []
  const raw = localStorage.getItem(KEYS.history)
  const all: HistoryEntry[] = raw ? (JSON.parse(raw) as HistoryEntry[]) : []
  return all.filter(
    (h) =>
      h.date === date &&
      (!memberId || h.memberId === memberId) &&
      h.completed === true
  )
}

// 履歴保存
export function saveDemoHistory(entry: HistoryEntry): void {
  if (typeof window === "undefined") return
  const raw = localStorage.getItem(KEYS.history)
  const all: HistoryEntry[] = raw ? (JSON.parse(raw) as HistoryEntry[]) : []
  const idx = all.findIndex(
    (h) => h.date === entry.date && h.routineId === entry.routineId && h.memberId === entry.memberId
  )
  if (idx >= 0) {
    all[idx] = entry
  } else {
    all.push(entry)
  }
  localStorage.setItem(KEYS.history, JSON.stringify(all))
}
