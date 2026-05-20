import type {
  ScheduleEntry,
  ScheduleHiddenEntry,
  ScheduleOverrideEntry,
} from "@/types/routine"

export function findScheduleOverride(
  overrides: ScheduleOverrideEntry[],
  scheduleId: string,
  ymd: string
): ScheduleOverrideEntry | undefined {
  return overrides.find((o) => o.scheduleId === scheduleId && o.date === ymd)
}

export function isScheduleHiddenOnDate(
  scheduleId: string,
  ymd: string,
  hiddenInstances: ScheduleHiddenEntry[],
  overrides: ScheduleOverrideEntry[]
): boolean {
  if (hiddenInstances.some((h) => h.scheduleId === scheduleId && h.date === ymd)) {
    return true
  }
  const ov = findScheduleOverride(overrides, scheduleId, ymd)
  return ov?.cancelled === true
}

/** その日の表示用に週間予定へ例外（時間・休み）を反映。非表示なら null */
export function getEffectiveScheduleOnDate(
  schedule: ScheduleEntry,
  ymd: string,
  hiddenInstances: ScheduleHiddenEntry[],
  overrides: ScheduleOverrideEntry[]
): ScheduleEntry | null {
  if (isScheduleHiddenOnDate(schedule.id, ymd, hiddenInstances, overrides)) {
    return null
  }
  const ov = findScheduleOverride(overrides, schedule.id, ymd)
  if (!ov) return schedule
  return {
    ...schedule,
    startTime: ov.startTime.trim() !== "" ? ov.startTime : schedule.startTime,
    endTime: ov.endTime.trim() !== "" ? ov.endTime : schedule.endTime,
  }
}
