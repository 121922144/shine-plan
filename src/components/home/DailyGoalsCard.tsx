import { ChevronRight } from 'lucide-react'

export function DailyGoalsCard({ todayStars, onOpen }: {
  todayStars: number | null
  onOpen: () => void
}) {
  return (
    <div className="shine-goals">
      <button type="button" className="shine-goals-summary shine-goals-link" onClick={onOpen} aria-label="打开我的星星罐">
        <span className="shine-goal-star" aria-hidden="true"><img src="/assets/icons/home-star-card-hd.webp" alt="" width="157" height="146" decoding="async" /></span>
        <span className="shine-goals-overview">
          <span className="shine-goals-title">我的星星罐</span>
          <span className="shine-goals-count">{todayStars === null ? '查看星星收集记录' : <>今天收获 <strong>{todayStars}</strong> 颗星星</>}</span>
        </span>
        <ChevronRight className="shine-goals-chevron" aria-hidden="true" />
      </button>
    </div>
  )
}
