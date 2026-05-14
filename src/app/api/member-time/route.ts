import { NextRequest } from "next/server"
import { gasGet, gasPost } from "@/lib/gas"

export async function GET(request: NextRequest) {
  const memberId = request.nextUrl.searchParams.get("memberId") ?? ""
  const data = await gasGet("getMemberTimes", memberId ? { memberId } : {})
  return Response.json(data)
}

export async function POST(request: NextRequest) {
  const body = await request.json()
  const data = await gasPost({ action: "setMemberTime", ...body })
  return Response.json(data)
}

export async function DELETE(request: NextRequest) {
  const body = await request.json()
  const data = await gasPost({ action: "deleteMemberTime", ...body })
  return Response.json(data)
}
