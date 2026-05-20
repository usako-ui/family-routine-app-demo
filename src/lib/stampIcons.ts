import {
  Star,
  Trophy,
  Crown,
  Heart,
  Zap,
  Flame,
  Sparkles,
  Sun,
  ThumbsUp,
  Award,
  Medal,
  Rocket,
  Smile,
  Gem,
  Rainbow,
} from "lucide-react"
import type { LucideIcon } from "lucide-react"

export const STAMP_ICON_MAP: Record<string, LucideIcon> = {
  Star,
  Trophy,
  Crown,
  Heart,
  Zap,
  Flame,
  Sparkles,
  Sun,
  ThumbsUp,
  Award,
  Medal,
  Rocket,
  Smile,
  Gem,
  Rainbow,
}

export const STAMP_ICONS: { name: string; component: LucideIcon }[] = [
  { name: "Star", component: Star },
  { name: "Trophy", component: Trophy },
  { name: "Crown", component: Crown },
  { name: "Heart", component: Heart },
  { name: "Zap", component: Zap },
  { name: "Flame", component: Flame },
  { name: "Sparkles", component: Sparkles },
  { name: "Sun", component: Sun },
  { name: "ThumbsUp", component: ThumbsUp },
  { name: "Award", component: Award },
  { name: "Medal", component: Medal },
  { name: "Rocket", component: Rocket },
  { name: "Smile", component: Smile },
  { name: "Gem", component: Gem },
  { name: "Rainbow", component: Rainbow },
]

export function getStampIcon(name: string): LucideIcon {
  return STAMP_ICON_MAP[name] ?? Star
}
