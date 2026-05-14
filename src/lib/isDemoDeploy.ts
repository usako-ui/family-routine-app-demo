/** Vercel のデモ用プロジェクトでは NEXT_PUBLIC_MODE=demo を設定する */
export function isDemoDeploy(): boolean {
  return process.env.NEXT_PUBLIC_MODE === "demo"
}
