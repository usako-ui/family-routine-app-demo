"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { Heart, Home, Calendar, CalendarDays, User, Settings, Users2, ChevronRight } from "lucide-react"
import type { ReactNode } from "react"

type MenuItem = {
  icon: ReactNode
  label: string
  href: string
}

const menuItems: MenuItem[] = [
  { icon: <Home className="w-4 h-4" />,         label: "今日のルーティン", href: "/" },
  { icon: <Calendar className="w-4 h-4" />,     label: "週間予定",         href: "/weekly" },
  { icon: <CalendarDays className="w-4 h-4" />, label: "月の行事",         href: "/events" },
  { icon: <User className="w-4 h-4" />,         label: "大人のタスク",     href: "/adult" },
  { icon: <Settings className="w-4 h-4" />,     label: "設定",             href: "/settings" },
]

export function Sidebar() {
  const pathname = usePathname()

  return (
    <aside className="w-56 h-screen bg-[#1F2A44] flex flex-col">
      {/* ロゴエリア */}
      <div className="px-5 pt-8 pb-6">
        <div className="flex items-center gap-2">
          <Heart className="w-5 h-5 text-pink-300" />
          <span className="text-white font-medium text-base">Family Routine</span>
        </div>
        <p className="text-white/40 text-xs mt-1">家族の毎日をもっと心地よく</p>
      </div>

      {/* ナビメニュー */}
      <nav className="px-2 mt-2">
        {menuItems.map((item) => {
          const active = pathname === item.href
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm mb-1 transition-colors ${
                active
                  ? "bg-white/10 text-white font-medium"
                  : "text-white/50 hover:bg-white/5 hover:text-white/80"
              }`}
            >
              {item.icon}
              {item.label}
            </Link>
          )
        })}
      </nav>

      {/* 下部バナー */}
      <div className="mt-auto mx-3 mb-6">
        <div className="bg-white/5 rounded-2xl p-4 flex items-center gap-3">
          <Users2 className="w-4 h-4 text-white/40 shrink-0" />
          <div className="flex-1">
            <p className="text-white/70 text-sm font-medium">家族モード</p>
            <p className="text-white/40 text-xs">家族で共有中</p>
          </div>
          <ChevronRight className="w-4 h-4 text-white/30 shrink-0" />
        </div>
      </div>
    </aside>
  )
}
