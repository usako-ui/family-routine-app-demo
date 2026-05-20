import { NextRequest } from "next/server"
import { gasGet, gasPost } from "@/lib/gas"

type UploadAttachmentResult = {
  success: boolean
  fileId?: string
  url?: string
  error?: string
}

type AttachmentUploadBody = {
  base64: string
  mimeType: string
  fileName: string
  targetType: "event" | "schedule" | "memo"
  targetId: string
  memoTargetType?: "schedule" | "event"
  memoDate?: string
}

type AttachmentDeleteBody = {
  fileId: string
  targetType: "event" | "schedule" | "memo"
  targetId: string
  memoTargetType?: "schedule" | "event"
  memoDate?: string
}

function isUploadSuccess(
  res: UploadAttachmentResult
): res is UploadAttachmentResult & { success: true; fileId: string; url: string } {
  return res.success === true && typeof res.fileId === "string"
}

// ファイルURL取得
export async function GET(request: NextRequest) {
  const fileId = request.nextUrl.searchParams.get("fileId") ?? ""
  const data = await gasGet("getAttachmentUrl", { fileId })
  return Response.json(data)
}

// ファイルアップロード
// body: { base64, mimeType, fileName, targetType, targetId [, memoTargetType, memoDate] }
export async function POST(request: NextRequest) {
  const body = (await request.json()) as AttachmentUploadBody

  // 1. Driveにアップロード
  const uploadRes = (await gasPost({
    action:   "uploadAttachment",
    base64:   body.base64,
    mimeType: body.mimeType,
    fileName: body.fileName
  })) as UploadAttachmentResult

  if (!isUploadSuccess(uploadRes)) {
    return Response.json({ error: "upload failed" }, { status: 500 })
  }

  // 2. 対象レコードにfileIdを紐付け
  if (body.targetType === "event") {
    await gasPost({
      action:         "updateEventAttachment",
      id:             body.targetId,
      attachmentId:   uploadRes.fileId,
      attachmentName: body.fileName
    })
  } else if (body.targetType === "schedule") {
    await gasPost({
      action:         "updateScheduleAttachment",
      id:             body.targetId,
      attachmentId:   uploadRes.fileId,
      attachmentName: body.fileName
    })
  } else if (body.targetType === "memo") {
    if (!body.memoTargetType || !body.memoDate) {
      return Response.json({ error: "memo params missing" }, { status: 400 })
    }
    await gasPost({
      action:         "updateMemoAttachment",
      memoTargetType: body.memoTargetType,
      targetId:       body.targetId,
      date:           body.memoDate,
      attachmentId:   uploadRes.fileId,
      attachmentName: body.fileName
    })
  }

  return Response.json({
    success:  true,
    fileId:   uploadRes.fileId,
    url:      uploadRes.url,
    fileName: body.fileName
  })
}

// ファイル削除
export async function DELETE(request: NextRequest) {
  const { fileId, targetType, targetId, memoTargetType, memoDate } =
    (await request.json()) as AttachmentDeleteBody

  // 1. Driveから削除
  await gasPost({ action: "deleteAttachment", fileId })

  // 2. レコードの添付情報をクリア
  if (targetType === "event") {
    await gasPost({
      action:         "updateEventAttachment",
      id:             targetId,
      attachmentId:   "",
      attachmentName: ""
    })
  } else if (targetType === "schedule") {
    await gasPost({
      action:         "updateScheduleAttachment",
      id:             targetId,
      attachmentId:   "",
      attachmentName: ""
    })
  } else if (targetType === "memo") {
    if (!memoTargetType || !memoDate) {
      return Response.json({ error: "memo params missing" }, { status: 400 })
    }
    await gasPost({
      action:         "updateMemoAttachment",
      memoTargetType,
      targetId,
      date:           memoDate,
      attachmentId:   "",
      attachmentName: ""
    })
  }

  return Response.json({ success: true })
}
