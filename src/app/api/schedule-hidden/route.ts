import { NextRequest } from "next/server"
import { gasGet, gasPost } from "@/lib/gas"

// 指定月の「その日だけ週間予定を隠す」一覧を取得
export async function GET(request: NextRequest) {
  const month = request.nextUrl.searchParams.get("month") ?? ""
  const data = await gasGet("getScheduleHidden", { month })
  return Response.json(data)
}

// その日＋予定IDで非表示を登録（重複時は既存 ID を返す）
export async function POST(request: NextRequest) {
  const body = await request.json()
  const data = await gasPost({ action: "addScheduleHidden", ...body })
  return Response.json(data)
}

export async function DELETE(request: NextRequest) {
  const { id } = await request.json()
  const data = await gasPost({ action: "deleteScheduleHidden", id })
  return Response.json(data)
}
