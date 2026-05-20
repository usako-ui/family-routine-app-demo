import { NextRequest } from "next/server"
import { gasGet, gasPost } from "@/lib/gas"

export async function GET(request: NextRequest) {
  const p = request.nextUrl.searchParams
  const params: Record<string, string> = {}
  if (p.get("targetType")) params.targetType = p.get("targetType")!
  if (p.get("targetId"))   params.targetId   = p.get("targetId")!
  if (p.get("date"))       params.date       = p.get("date")!
  const data = await gasGet("getMemos", params)
  return Response.json(data)
}

export async function POST(request: NextRequest) {
  const body = await request.json()
  const data = await gasPost({ action: "saveMemo", ...body })
  return Response.json(data)
}
