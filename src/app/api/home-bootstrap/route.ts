import { NextRequest } from "next/server"
import { gasGet } from "@/lib/gas"
import { formatYmdJapan } from "@/lib/jstFormat"
import type {
  HistoryEntry,
  Member,
  MemberTime,
  Routine,
} from "@/types/routine"

// 初回ホーム用: GAS を1回だけ呼び、ルーティン・メンバー・履歴・個別時間をまとめて返す

function normalizeMembers(raw: unknown): Member[] {
  if (!Array.isArray(raw)) return []
  return raw.map((row) => {
    const m = row as Record<string, unknown>
    return {
      id:    String(m.id ?? ""),
      name:  String(m.name ?? ""),
      color: String(m.color ?? "indigo"),
      order: Number(m.order ?? 0),
      role:  m.role === "adult" ? ("adult" as const) : ("child" as const),
    }
  })
}

type HomeBootstrapGas = {
  routines?: Routine[]
  members?: unknown
  history?: HistoryEntry[]
  defaultMemberId?: string
  memberTimes?: MemberTime[]
}

export async function GET(request: NextRequest) {
  const date = request.nextUrl.searchParams.get("date")?.trim() || formatYmdJapan()

  const raw = (await gasGet("getHomeBootstrap", { date })) as HomeBootstrapGas

  const routines = Array.isArray(raw.routines) ? raw.routines : []
  const members = normalizeMembers(raw.members).sort((a, b) => a.order - b.order)
  const history = Array.isArray(raw.history) ? raw.history : []
  const defaultMemberId = String(raw.defaultMemberId ?? "")
  const memberTimes = Array.isArray(raw.memberTimes) ? raw.memberTimes : []

  return Response.json({
    routines,
    members,
    history,
    defaultMemberId,
    memberTimes,
  })
}
