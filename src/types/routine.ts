export type Category = "朝" | "帰宅後" | "その他"

/** スプレッドシート「表示区分」列と同一の日本語値 */
export type RoutineAudience = "家族全員" | "子ども共通" | "大人共通" | "個別"

export type Routine = {
  id: string
  category: Category
  taskName: string
  order: number
  estimatedTime?: string // 例: "7:00"
  /**
   * 誰向けのタスクか。未設定は「家族全員」扱い。
   * 「個別」以外でも、対象メンバーIDを指定するとその範囲内だけに表示できます。
   */
  audience?: RoutineAudience
  /** 表示を限定するメンバーID。空＝その区分内の全員（例: 子ども共通＋空＝子ども全員） */
  assignedMemberIds?: string[]
}

export type HistoryEntry = {
  date: string // "YYYY-MM-DD"
  routineId: string
  completed: boolean
  memberId: string
}

export type Member = {
  id: string
  name: string
  color: string // "indigo" | "rose" | "emerald" | "amber" | "violet" | "sky"
  order: number
  role: "child" | "adult"
}

/** 「メンバー別目安時刻」シート1行分（共通ルーティンの estimatedTime を上書き） */
export type MemberTime = {
  id: string
  memberId: string
  routineId: string
  estimatedTime: string
}

export type MemoEntry = {
  id: string
  targetType: "today" | "schedule" | "event"
  targetId: string
  date: string      // "YYYY-MM-DD"
  content: string
  attachmentId?: string
  attachmentName?: string
}

export type StampEntry = {
  date: string
  memberId: string
  category: Category
  iconName: string
  color: string
}

export type AttachmentInfo = {
  fileId: string
  url: string
  name: string
  mimeType: string
}

export type EventEntry = {
  id: string
  date: string   // "YYYY-MM-DD"
  type: string   // "学校行事" | "習い事" | "家族行事" | "その他"
  title: string
  memo: string
  person: string // member.id または ""
  /** 開始時刻（任意）例 "09:00"・未設定は "" */
  startTime?: string
  attachmentId?: string
  attachmentName?: string
}

export type ScheduleEntry = {
  id: string
  repeatType: "毎週" | "単発"
  dayOfWeek: string  // 毎週用: "月"〜"日"
  date: string       // 単発用: "YYYY-MM-DD"・毎週時は""
  taskName: string
  startTime: string  // "16:00"
  endTime: string    // "17:00" 任意・なければ""
  memo: string
  person: string // member.id または "" (全員)
  attachmentId?: string
  attachmentName?: string
}

/** 月カレンダー上で「その日だけ」週間予定を非表示にする行（スプレッドシート「週間予定の非表示」） */
export type ScheduleHiddenEntry = {
  id: string
  date: string       // "YYYY-MM-DD"
  scheduleId: string // 週間予定の ID
}

/** 毎週予定の「その日だけ」の時間変更・休み（スプレッドシート「週間予定の例外」） */
export type ScheduleOverrideEntry = {
  id: string
  date: string
  scheduleId: string
  cancelled: boolean
  startTime: string
  endTime: string
}
