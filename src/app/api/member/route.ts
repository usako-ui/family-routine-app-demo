import { NextRequest } from "next/server"
import { gasGet, gasPost } from "@/lib/gas"

export async function GET() {
  const data = await gasGet("getMembers")
  return Response.json(data)
}

export async function POST(request: NextRequest) {
  const body = await request.json()
  const data = await gasPost({ action: "addMember", ...body })
  return Response.json(data)
}

export async function PUT(request: NextRequest) {
  const body = await request.json()
  const data = await gasPost({ action: "updateMember", ...body })
  return Response.json(data)
}

export async function DELETE(request: NextRequest) {
  const { id } = await request.json()
  const data = await gasPost({ action: "deleteMember", id })
  return Response.json(data)
}
