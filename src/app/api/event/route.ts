import { NextRequest } from "next/server"
import { gasGet, gasPost } from "@/lib/gas"

export async function GET(request: NextRequest) {
  const month = request.nextUrl.searchParams.get("month") ?? ""
  const data = await gasGet("getEvents", { month })
  return Response.json(data)
}

export async function POST(request: NextRequest) {
  const body = await request.json()
  const data = await gasPost({ action: "addEvent", ...body })
  return Response.json(data)
}

export async function PUT(request: NextRequest) {
  const body = await request.json()
  const data = await gasPost({ action: "updateEvent", ...body })
  return Response.json(data)
}

export async function DELETE(request: NextRequest) {
  const { id } = await request.json()
  const data = await gasPost({ action: "deleteEvent", id })
  return Response.json(data)
}
