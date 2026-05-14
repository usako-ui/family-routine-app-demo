"use client"

import { Circle, CheckCircle2 } from "lucide-react"
import { Routine } from "@/types/routine"
import { getTaskIcon } from "@/lib/taskIcons"
import { getMemberIconSoftClasses } from "@/lib/memberColors"

type Props = {
  routine: Routine
  completed: boolean
  onToggle: (id: string) => void
  /** 大人のタスク画面など。未指定時はタスク名に応じた線アイコン＋背景色（getTaskIcon） */
  viewerColor?: string
}

export function RoutineCard({ routine, completed, onToggle, viewerColor }: Props) {
  const taskStyle = getTaskIcon(routine.taskName)
  const memberSoft =
    viewerColor !== undefined && String(viewerColor).trim() !== ""
      ? getMemberIconSoftClasses(viewerColor)
      : null
  const bg = memberSoft?.bg ?? taskStyle.bg
  const color = memberSoft?.fg ?? taskStyle.color
  const TaskIcon = taskStyle.icon

  if (completed) {
    return (
      <button
        onClick={() => onToggle(routine.id)}
        className="w-full bg-gray-50/80 rounded-2xl border border-gray-100 h-16 px-4 flex items-center gap-4 cursor-pointer transition-all duration-150 mb-2 opacity-60"
      >
        {/* 完了アイコンエリア（opacity-40で色を薄く） */}
        <div className={`w-9 h-9 rounded-xl ${bg} opacity-40 flex items-center justify-center shrink-0`}>
          <TaskIcon className={`w-4 h-4 ${color}`} />
        </div>

        {/* テキスト */}
        <div className="flex-1 text-left min-w-0">
          <p className="text-base line-through text-gray-400 leading-snug">{routine.taskName}</p>
          {routine.estimatedTime && (
            <p className="text-xs text-gray-300 mt-0.5">{routine.estimatedTime}</p>
          )}
        </div>

        {/* チェックアイコン */}
        <CheckCircle2 className="w-5 h-5 text-[#1F2A44] shrink-0" />
      </button>
    )
  }

  return (
    <button
      onClick={() => onToggle(routine.id)}
      className="w-full bg-white rounded-2xl border border-gray-100 shadow-sm h-16 px-4 flex items-center gap-4 cursor-pointer transition-all duration-150 active:scale-[0.99] hover:shadow-md mb-2"
    >
      {/* 未完了アイコンエリア（色付き背景） */}
      <div className={`w-9 h-9 rounded-xl ${bg} flex items-center justify-center shrink-0`}>
        <TaskIcon className={`w-4 h-4 ${color}`} />
      </div>

      {/* テキスト */}
      <div className="flex-1 text-left min-w-0">
        <p className="text-base font-medium text-[#1F2A44] leading-snug">{routine.taskName}</p>
        {routine.estimatedTime && (
          <p className="text-xs text-gray-400 mt-0.5">{routine.estimatedTime}</p>
        )}
      </div>

      {/* 未チェックアイコン */}
      <Circle className="w-5 h-5 text-gray-200 shrink-0" />
    </button>
  )
}
