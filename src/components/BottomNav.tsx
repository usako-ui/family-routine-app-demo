"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { Home, Calendar, CalendarDays, User, Settings } from "lucide-react"

type NavItem = {
  href: string
  label: string
  icon: React.ReactNode
}

const navItems: NavItem[] = [
  { href: "/",        label: "今日",  icon: <Home size={20} /> },
  { href: "/weekly",  label: "週間",  icon: <Calendar size={20} /> },
  { href: "/events",  label: "月",    icon: <CalendarDays size={20} /> },
  { href: "/adult",   label: "大人",  icon: <User size={20} /> },
  { href: "/settings",label: "設定",  icon: <Settings size={20} /> },
]

// スマホ・タブレット専用のボトムナビゲーション
export function BottomNav() {
  const pathname = usePathname()

  return (
    <nav className="fixed bottom-0 left-0 right-0 lg:hidden bg-[#1F2A44] border-t border-white/10 flex items-center justify-around h-16 px-2 z-50 pb-safe">
      {navItems.map((item) => {
        const isActive = pathname === item.href
        return (
          <Link key={item.href} href={item.href}>
            <div className={`
              flex flex-col items-center gap-0.5
              px-3 py-1.5 rounded-xl
              transition-all
              ${isActive ? "text-white" : "text-white/40"}
            `}>
              {item.icon}
              <span className="text-[10px] font-medium">{item.label}</span>
            </div>
          </Link>
        )
      })}
    </nav>
  )
}
