import { ChevronRight } from 'lucide-react'

export function DailyGoalsCard({ completed, onOpen }: {
  completed: number
  onOpen: () => void
}) {
  return (
    <div className="shine-goals">
      <button type="button" className="shine-goals-summary shine-goals-link" onClick={onOpen} aria-label="今日小目标，打开我的星星罐">
        <span className="shine-goal-star" aria-hidden="true"><img src="/assets/icons/star.png" alt="" width="65" height="65" decoding="async" /></span>
        <span className="shine-goals-overview">
          <span className="shine-goals-title">今日小目标</span>
          <span className="shine-goals-count">已完成 <strong>{completed} / 3</strong></span>
          <progress className="shine-progress" max={3} value={completed} aria-label="今日小目标完成进度" />
        </span>
        <ChevronRight className="shine-goals-chevron" aria-hidden="true" />
      </button>
    </div>
  )
}
