type Props = {
  completed: number
  total: number
}

export function CircleProgress({ completed, total }: Props) {
  const r = 26
  const circumference = 2 * Math.PI * r
  const progress = total > 0 ? completed / total : 0
  const offset = circumference * (1 - progress)

  return (
    <div className="relative w-16 h-16 flex items-center justify-center">
      <svg width="64" height="64" viewBox="0 0 64 64" className="-rotate-90">
        {/* トラック */}
        <circle cx="32" cy="32" r={r} fill="none" stroke="#E5E7EB" strokeWidth="4" />
        {/* 進捗（ピンク） */}
        <circle
          cx="32" cy="32" r={r}
          fill="none"
          stroke="#F472B6"
          strokeWidth="4"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className="transition-all duration-500"
        />
      </svg>
      {/* 中央テキスト */}
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-base font-bold text-[#1F2A44] leading-none">{completed}</span>
        <span className="text-[10px] text-gray-400 leading-none mt-0.5">/{total}</span>
      </div>
    </div>
  )
}
