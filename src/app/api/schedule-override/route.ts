import { NextRequest } from "next/server"
import { gasGet, gasPost } from "@/lib/gas"

export async function GET(request: NextRequest) {
  const month = request.nextUrl.searchParams.get("month") ?? ""
  const data = await gasGet("getScheduleOverrides", { month })
  return Response.json(data)
}

export async function POST(request: NextRequest) {
  const body = await request.json()
  const data = await gasPost({ action: "upsertScheduleOverride", ...body })
  return Response.json(data)
}

export async function DELETE(request: NextRequest) {
  const { id } = await request.json()
  const data = await gasPost({ action: "deleteScheduleOverride", id })
  return Response.json(data)
}
