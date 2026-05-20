"use client"

import { StickyNote } from "lucide-react"
import { AttachmentPreview } from "@/components/AttachmentPreview"
import { AttachmentButton } from "@/components/AttachmentButton"
import { MemoPreview } from "@/components/MemoPreview"

type Props = {
  targetType: "schedule" | "event"
  targetId: string
  memoDate: string
  attachmentId?: string
  attachmentName?: string
  /** シートの「メモ」列（短文） */
  sheetMemo?: string
  editable?: boolean
  onAttachmentUpdate?: (fileId: string, fileName: string) => void
  onAttachmentDelete?: () => void
  onMemoEdit?: () => void
}

export function EntryExtrasSection({
  targetType,
  targetId,
  memoDate,
  attachmentId,
  attachmentName,
  sheetMemo,
  editable = false,
  onAttachmentUpdate,
  onAttachmentDelete,
  onMemoEdit,
}: Props) {
  const trimmedSheetMemo = sheetMemo?.trim() ?? ""
  const hasAttachment = Boolean(attachmentId)
  const hasSheetMemo = trimmedSheetMemo.length > 0

  if (!targetId) return null

  return (
    <section
      className="mb-4 space-y-4 rounded-xl border border-indigo-100 bg-indigo-50/40 p-4"
      aria-label="添付とメモ"
    >
      <h3 className="text-xs font-semibold uppercase tracking-wide text-indigo-600">
        添付・メモ
      </h3>

      {hasSheetMemo && (
        <div>
          <p className="mb-1 text-[10px] font-medium text-gray-400">カレンダー表示メモ</p>
          <p className="rounded-lg border border-gray-100 bg-white px-3 py-2 text-sm text-gray-700">
            {trimmedSheetMemo}
          </p>
        </div>
      )}

      <div>
        <p className="mb-2 text-[10px] font-medium text-gray-400">添付ファイル</p>
        {hasAttachment ? (
          <AttachmentPreview fileId={attachmentId} fileName={attachmentName} />
        ) : (
          <p className="rounded-xl border border-dashed border-gray-200 bg-white/60 px-3 py-3 text-xs text-gray-400">
            添付ファイルはありません
          </p>
        )}
        {editable && onAttachmentUpdate && onAttachmentDelete && (
          <div className="mt-2 border-t border-indigo-100/80 pt-2">
            <AttachmentButton
              targetType={targetType}
              targetId={targetId}
              attachmentId={attachmentId}
              attachmentName={attachmentName}
              onUpdate={onAttachmentUpdate}
              onDelete={onAttachmentDelete}
            />
          </div>
        )}
      </div>

      <div>
        <p className="mb-2 text-[10px] font-medium text-gray-400">詳細メモ</p>
        <MemoPreview
          targetType={targetType}
          targetId={targetId}
          date={memoDate}
        />
        {editable && onMemoEdit && (
          <button
            type="button"
            onClick={onMemoEdit}
            className="mt-2 flex items-center gap-1.5 text-xs text-indigo-600 hover:text-indigo-800"
          >
            <StickyNote size={14} />
            メモを編集
          </button>
        )}
      </div>
    </section>
  )
}
