import { NextRequest } from "next/server"
import { gasGet, gasPost } from "@/lib/gas"

export async function GET() {
  const data = await gasGet("getRoutines")
  return Response.json(data)
}

export async function POST(request: NextRequest) {
  const body = await request.json()
  const data = await gasPost({ action: "addRoutine", ...body })
  return Response.json(data)
}

export async function PUT(request: NextRequest) {
  const body = await request.json()
  const data = await gasPost({ action: "updateRoutine", ...body })
  return Response.json(data)
}
