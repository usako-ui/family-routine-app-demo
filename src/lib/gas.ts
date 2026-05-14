// GASへのGETリクエスト共通関数
export async function gasGet(action: string, params?: Record<string, string>) {
  const url = new URL(process.env.GAS_API_URL!)
  url.searchParams.set("secret", process.env.GAS_SECRET!)
  url.searchParams.set("action", action)
  if (params) {
    Object.entries(params).forEach(([k, v]) => url.searchParams.set(k, v))
  }
  const res = await fetch(url.toString(), { cache: "no-store" })
  return res.json()
}

// GASへのPOSTリクエスト共通関数
export async function gasPost(body: Record<string, unknown>) {
  const res = await fetch(process.env.GAS_API_URL!, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...body, secret: process.env.GAS_SECRET }),
  })
  return res.json()
}
