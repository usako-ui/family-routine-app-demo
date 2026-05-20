"use client"

import { AttachmentButton } from "@/components/AttachmentButton"
import { AttachmentPreview } from "@/components/AttachmentPreview"

type Props = {
  content: string
  onContentChange: (value: string) => void
  loading: boolean
  saved: boolean
  onSave: () => void
  placeholder: string
  footerLabel: string
  targetId: string
  memoTargetType: "schedule" | "event"
  memoDate: string
  attachmentId: string
  attachmentName: string
  onAttachmentUpdate: (fileId: string, fileName: string) => void
  onAttachmentDelete: () => void
  /** 週間画面はカレンダー上、月画面は月ナビ下など高さの基準が異なる */
  layout?: "weekly" | "monthly"
}

export function BucketMemoExpandedPanel({
  content,
  onContentChange,
  loading,
  saved,
  onSave,
  placeholder,
  footerLabel,
  targetId,
  memoTargetType,
  memoDate,
  attachmentId,
  attachmentName,
  onAttachmentUpdate,
  onAttachmentDelete,
  layout = "weekly",
}: Props) {
  const hasAttachment = Boolean(attachmentId)

  const scrollAreaClass =
    layout === "monthly"
      ? `
          max-h-[min(56dvh,calc(100dvh-19rem))]
          overflow-y-auto overscroll-contain
          px-3 py-3 sm:px-4
          md:max-h-[min(52dvh,calc(100dvh-18rem))]
          lg:max-h-[min(40dvh,360px)] lg:overflow-hidden lg:py-3
        `
      : `
          max-h-[min(68dvh,calc(100dvh-16.5rem))]
          overflow-y-auto overscroll-contain
          px-3 py-3 sm:px-4
          md:max-h-[min(64dvh,calc(100dvh-15rem))]
          lg:max-h-[min(46dvh,400px)] lg:overflow-hidden lg:py-3
        `

  const gridClass = hasAttachment
    ? "flex flex-col gap-3 md:grid md:h-[min(36dvh,320px)] md:max-h-[min(36dvh,320px)] md:grid-cols-2 md:gap-4 lg:h-[min(42dvh,360px)] lg:max-h-[min(42dvh,360px)]"
    : "flex flex-col gap-3"

  return (
    <div className="border-t border-gray-50">
      <div className={scrollAreaClass}>
        <div className={gridClass}>
          <div className="flex min-h-0 min-w-0 flex-col gap-1.5 lg:overflow-hidden">
            <span className="text-[10px] font-medium text-gray-400">メモ</span>
            <textarea
              className="
                w-full resize-none rounded-xl border border-gray-200 p-3 text-sm
                focus:outline-none focus:ring-2 focus:ring-amber-200
                min-h-[4.5rem] max-h-[min(20dvh,7.5rem)]
                sm:min-h-[5rem] sm:max-h-[min(22dvh,8.5rem)]
                lg:min-h-0 lg:max-h-none lg:h-full lg:flex-1
                md:max-h-none
              "
              placeholder={placeholder}
              value={content}
              disabled={loading}
              onChange={(e) => onContentChange(e.target.value)}
            />
          </div>

          <div
            className={
              hasAttachment
                ? "flex min-h-0 min-w-0 flex-col gap-1.5 lg:overflow-hidden"
                : "flex min-w-0 flex-col gap-1.5"
            }
          >
            <span className="text-[10px] font-medium text-gray-400">
              添付ファイル（PDF・画像）
            </span>
            <div
              className={
                hasAttachment
                  ? "min-h-0 flex-1 md:overflow-y-auto md:overscroll-contain lg:overflow-y-auto lg:overscroll-contain"
                  : undefined
              }
            >
              {hasAttachment ? (
                <AttachmentPreview
                  variant="embedded"
                  fileId={attachmentId}
                  fileName={attachmentName}
                />
              ) : (
                <p className="rounded-xl border border-dashed border-gray-200 bg-gray-50/60 px-3 py-2.5 text-xs text-gray-400">
                  添付はありません
                </p>
              )}
            </div>
            <AttachmentButton
              targetType="memo"
              targetId={targetId}
              memoTargetType={memoTargetType}
              memoDate={memoDate}
              attachmentId={attachmentId}
              attachmentName={attachmentName}
              onUpdate={onAttachmentUpdate}
              onDelete={onAttachmentDelete}
            />
          </div>
        </div>
      </div>

      <div className="flex shrink-0 items-center justify-between border-t border-gray-50 bg-white/95 px-3 py-2.5 sm:px-4">
        <span className="text-xs text-gray-300">{footerLabel}</span>
        <button
          type="button"
          onClick={() => void onSave()}
          disabled={loading}
          className={`shrink-0 rounded-lg px-4 py-1.5 text-xs font-medium text-white transition-colors ${
            saved ? "bg-emerald-500" : "bg-amber-400 hover:bg-amber-500"
          }`}
        >
          {saved ? "保存しました ✓" : "保存"}
        </button>
      </div>
    </div>
  )
}
