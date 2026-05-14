"use client"

import { Category } from "@/types/routine"

type Props = {
  active: Category
  onChange: (category: Category) => void
}

const tabs: { label: string; value: Category }[] = [
  { label: "朝", value: "朝" },
  { label: "帰宅後", value: "帰宅後" },
  { label: "その他", value: "その他" },
]

export function CategoryTabs({ active, onChange }: Props) {
  return (
    <div className="bg-white border-b border-gray-100">
      <div className="max-w-lg mx-auto flex">
        {tabs.map((tab) => (
          <button
            key={tab.value}
            onClick={() => onChange(tab.value)}
            className={`flex-1 h-14 text-base transition-colors ${
              active === tab.value
                ? "text-indigo-600 border-b-2 border-indigo-600 font-bold"
                : "text-gray-400 font-medium"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>
    </div>
  )
}
