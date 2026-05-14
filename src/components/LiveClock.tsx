"use client"

import { useState, useEffect } from "react"

export default function LiveClock() {
  const [time, setTime] = useState("")

  useEffect(() => {
    const update = () => {
      setTime(new Date().toLocaleTimeString("ja-JP", {
        hour: "2-digit", minute: "2-digit", second: "2-digit"
      }))
    }
    update()
    const timer = setInterval(update, 1000)
    return () => clearInterval(timer)
  }, [])

  // スタイルは親要素（PageHeaderのバッジ）から継承する
  return <span className="font-mono tabular-nums">{time}</span>
}
