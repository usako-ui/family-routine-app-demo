import { NextRequest } from "next/server"
import { gasGet, gasPost } from "@/lib/gas"

export async function GET(request: NextRequest) {
  const date     = request.nextUrl.searchParams.get("date")     ?? ""
  const memberId = request.nextUrl.searchParams.get("memberId") ?? ""
  const params: Record<string, string> = { date }
  if (memberId) params.memberId = memberId
  const data = await gasGet("getHistory", params)
  return Response.json(data)
}

export async function POST(request: NextRequest) {
  const body = await request.json()
  const data = await gasPost({ action: "saveHistory", ...body })
  return Response.json(data)
}
