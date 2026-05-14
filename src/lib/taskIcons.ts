import {
  Shirt, BookOpen, UtensilsCrossed, Sparkles, Backpack,
  Pencil, WashingMachine, LayoutGrid, Droplets, FolderOpen,
  CalendarCheck, Package, Bath, Moon, Footprints, Star,
} from "lucide-react"
import type { LucideIcon } from "lucide-react"

export type TaskIconConfig = {
  icon: LucideIcon
  bg: string    // Tailwindクラス 例: "bg-rose-100"
  color: string // Tailwindクラス 例: "text-rose-500"
}

// タスク名 → アイコン・背景色・テキスト色のマッピング
const iconMap: Record<string, TaskIconConfig> = {
  "着替える":
    { icon: Shirt,           bg: "bg-sky-100",     color: "text-sky-500"     },
  "着替えをたたむ":
    { icon: Shirt,           bg: "bg-sky-100",     color: "text-sky-500"     },
  "片付ける":
    { icon: LayoutGrid,      bg: "bg-violet-100",  color: "text-violet-500"  },
  "ご飯を食べる":
    { icon: UtensilsCrossed, bg: "bg-amber-100",   color: "text-amber-500"   },
  "歯みがき・顔を洗う・髪を整える":
    { icon: Sparkles,        bg: "bg-cyan-100",    color: "text-cyan-500"    },
  "登校準備・忘れ物確認":
    { icon: Backpack,        bg: "bg-indigo-100",  color: "text-indigo-500"  },
  "朝学習":
    { icon: BookOpen,        bg: "bg-blue-100",    color: "text-blue-500"    },
  "洗濯物を片付ける":
    { icon: WashingMachine,  bg: "bg-teal-100",    color: "text-teal-500"    },
  "机まわりの整理整頓":
    { icon: LayoutGrid,      bg: "bg-violet-100",  color: "text-violet-500"  },
  "手洗い・うがい":
    { icon: Droplets,        bg: "bg-blue-100",    color: "text-blue-500"    },
  "連絡帳・プリントを出す":
    { icon: FolderOpen,      bg: "bg-orange-100",  color: "text-orange-500"  },
  "時間割を確認する":
    { icon: CalendarCheck,   bg: "bg-green-100",   color: "text-green-500"   },
  "荷物を棚に納める":
    { icon: Package,         bg: "bg-stone-100",   color: "text-stone-500"   },
  "宿題":
    { icon: Pencil,          bg: "bg-yellow-100",  color: "text-yellow-600"  },
  "家庭学習":
    { icon: BookOpen,        bg: "bg-blue-100",    color: "text-blue-500"    },
  "お風呂":
    { icon: Bath,            bg: "bg-cyan-100",    color: "text-cyan-500"    },
  "歯みがき・片付け・翌日の準備・確認":
    { icon: Sparkles,        bg: "bg-pink-100",    color: "text-pink-500"    },
  "歯磨き":
    { icon: Sparkles,        bg: "bg-pink-100",    color: "text-pink-500"    },
  "片付け":
    { icon: LayoutGrid,      bg: "bg-violet-100",  color: "text-violet-500"  },
  "翌日の準備・確認":
    { icon: Backpack,        bg: "bg-indigo-100",  color: "text-indigo-500"  },
  "トイレ":
    { icon: Footprints,      bg: "bg-lime-100",    color: "text-lime-600"    },
  "就寝":
    { icon: Moon,            bg: "bg-indigo-100",  color: "text-indigo-400"  },
}

export function getTaskIcon(taskName: string): TaskIconConfig {
  return iconMap[taskName] ?? {
    icon: Star,
    bg:   "bg-gray-100",
    color: "text-gray-400",
  }
}
