"use client"

import { useEffect, useState } from "react"
import { Loader2 } from "lucide-react"
import { AppToast } from "@/components/AppToast"
import { useAppToast } from "@/hooks/useAppToast"
import { TOAST } from "@/lib/toastMessages"
import { findScheduleOverride } from "@/lib/scheduleOverride"
import {
  deleteScheduleOverride,
  upsertScheduleOverride,
} from "@/lib/apiClient"
import type { ScheduleEntry, ScheduleOverrideEntry } from "@/types/routine"

type Props = {
  schedule: ScheduleEntry
  dateYmd: string
  overrides: ScheduleOverrideEntry[]
  onSaved: () => void
}

export function ScheduleDayOverridePanel({
  schedule,
  dateYmd,
  overrides,
  onSaved,
}: Props) {
  const existing = findScheduleOverride(overrides, schedule.id, dateYmd)
  const [cancelled, setCancelled] = useState(existing?.cancelled ?? false)
  const [startTime, setStartTime] = useState(existing?.startTime ?? "")
  const [endTime, setEndTime] = useState(existing?.endTime ?? "")
  const [saving, setSaving] = useState(false)
  const { toast, showToast, dismissToast } = useAppToast()

  useEffect(() => {
    const ov = findScheduleOverride(overrides, schedule.id, dateYmd)
    setCancelled(ov?.cancelled ?? false)
    setStartTime(ov?.startTime ?? "")
    setEndTime(ov?.endTime ?? "")
  }, [overrides, schedule.id, dateYmd])

  const handleSave = async () => {
    setSaving(true)
    try {
      const res = await upsertScheduleOverride({
        date: dateYmd,
        scheduleId: schedule.id,
        cancelled,
        startTime,
        endTime,
      })
      const data = (await res.json().catch(() => ({}))) as {
        error?: string
        cleared?: boolean
      }
      if (!res.ok) {
        showToast(TOAST.saveFailed, "error")
        return
      }
      showToast(
        data.cleared
          ? TOAST.dayChangeCleared
          : cancelled
            ? TOAST.dayOff
            : TOAST.saved
      )
      onSaved()
    } catch {
      showToast(TOAST.saveFailed, "error")
    } finally {
      setSaving(false)
    }
  }

  const handleClear = async () => {
    if (!existing) {
      setCancelled(false)
      setStartTime("")
      setEndTime("")
      return
    }
    setSaving(true)
    try {
      const res = await deleteScheduleOverride(existing.id)
      if (!res.ok) {
        showToast(TOAST.clearFailed, "error")
        return
      }
      setCancelled(false)
      setStartTime("")
      setEndTime("")
      showToast(TOAST.dayChangeCleared)
      onSaved()
    } catch {
      showToast(TOAST.clearFailed, "error")
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="rounded-xl border border-amber-100 bg-amber-50/60 p-4">
      <p className="mb-1 text-xs font-semibold text-amber-900">
        この日だけの変更（{dateYmd}）
      </p>
      <p className="mb-3 text-[11px] leading-relaxed text-amber-800/90">
        通常は毎週 {schedule.dayOfWeek}曜 {schedule.startTime || "—"}
        {schedule.endTime ? `〜${schedule.endTime}` : ""}。ここで変えた内容はこの日だけ有効です。
      </p>

      <label className="mb-3 flex cursor-pointer items-center gap-2 text-sm text-gray-700">
        <input
          type="checkbox"
          checked={cancelled}
          onChange={(e) => setCancelled(e.target.checked)}
          className="rounded border-gray-300"
        />
        この日は休み・キャンセル（カレンダーに表示しない）
      </label>

      {!cancelled && (
        <div className="mb-3 flex flex-wrap gap-3">
          <div className="flex min-w-[7rem] flex-1 flex-col gap-1">
            <span className="text-xs text-gray-500">開始（空欄＝いつも通り）</span>
            <input
              type="time"
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm sm:min-h-0"
            />
          </div>
          <div className="flex min-w-[7rem] flex-1 flex-col gap-1">
            <span className="text-xs text-gray-500">終了（空欄＝いつも通り）</span>
            <input
              type="time"
              value={endTime}
              onChange={(e) => setEndTime(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm sm:min-h-0"
            />
          </div>
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={saving}
          onClick={() => void handleSave()}
          className="min-h-[40px] flex-1 rounded-xl bg-amber-700 px-3 py-2 text-sm font-medium text-white hover:bg-amber-800 disabled:opacity-50 sm:flex-none"
        >
          {saving ? (
            <span className="flex items-center justify-center gap-2">
              <Loader2 size={14} className="animate-spin" />
              保存中…
            </span>
          ) : (
            "この日の変更を保存"
          )}
        </button>
        {(existing || cancelled || startTime || endTime) && (
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleClear()}
            className="min-h-[40px] rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm text-gray-600 hover:bg-gray-50 disabled:opacity-50"
          >
            変更を解除
          </button>
        )}
      </div>

      <AppToast
        message={toast?.message ?? null}
        variant={toast?.variant ?? "success"}
        onClose={dismissToast}
      />
    </div>
  )
}
