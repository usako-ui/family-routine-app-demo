import { NextRequest } from "next/server"
import { gasGet } from "@/lib/gas"
import { formatYmdJapan } from "@/lib/jstFormat"
import type { HistoryEntry, Member, Routine } from "@/types/routine"

// 初回ホーム用: ルーティン・メンバー・既定メンバーの履歴をサーバー側でまとめて取得（ブラウザ往復を削減）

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

export async function GET(request: NextRequest) {
  const date = request.nextUrl.searchParams.get("date")?.trim() || formatYmdJapan()

  const [routinesRaw, membersRaw] = await Promise.all([
    gasGet("getRoutines") as Promise<unknown>,
    gasGet("getMembers") as Promise<unknown>,
  ])

  const routines = (Array.isArray(routinesRaw) ? routinesRaw : []) as Routine[]
  const members  = normalizeMembers(membersRaw)

  const sorted = [...members].sort((a, b) => a.order - b.order)
  const firstChild = sorted.find((m) => m.role === "child")
  const defaultMemberId = firstChild?.id ?? sorted[0]?.id ?? ""

  let history: HistoryEntry[] = []
  if (defaultMemberId) {
    const h = await gasGet("getHistory", { date, memberId: defaultMemberId })
    history = Array.isArray(h) ? (h as HistoryEntry[]) : []
  }

  return Response.json({
    routines,
    members,
    history,
    defaultMemberId,
  })
}
