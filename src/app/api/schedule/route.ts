import { NextRequest } from "next/server"
import { gasGet, gasPost } from "@/lib/gas"

export async function GET() {
  const data = await gasGet("getSchedule")
  return Response.json(data)
}

export async function POST(request: NextRequest) {
  const body = await request.json()
  const data = await gasPost({ action: "addSchedule", ...body })
  return Response.json(data)
}

export async function DELETE(request: NextRequest) {
  const { id } = await request.json()
  const data = await gasPost({ action: "deleteSchedule", id })
  return Response.json(data)
}
