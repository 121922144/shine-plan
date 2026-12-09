export function StarRewardBanner({ todayStars }: { todayStars: number }) {
  return (
    <aside className="shine-encouragement" aria-label={`每一小步，都值得一颗星，今日收获 ${todayStars} 颗`}>
      <p>每一小步，都值得一颗星</p>
      <span className="shine-encouragement-stars" aria-hidden="true">{Array.from({ length: Math.min(todayStars, 5) }, (_, index) => <img key={index} className="shine-encouragement-star" src="/assets/icons/star.png" alt="" width="27" height="27" decoding="async" />)}<small>{todayStars > 5 ? `+${todayStars - 5}` : todayStars === 0 ? '今天继续加油' : ''}</small></span>
    </aside>
  )
}
