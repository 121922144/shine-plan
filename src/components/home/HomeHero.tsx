export function HomeHero({ loading = false }: { loading?: boolean }) {
  return (
    <header className="shine-hero shine-floating-hero" aria-busy={loading || undefined}>
      <img className="shine-unified-banner" src="/assets/banners/home-unified-banner.webp" alt="" width="1200" height="900" fetchPriority="high" />
      <div className="shine-hero-content">
        <div className="shine-hero-topline">
          <div className="shine-home-wordmark">
            <span className="shine-home-wordmark-cn">闪闪计划</span>
            <span className="shine-home-wordmark-en" lang="en">SHINE PLAN</span>
          </div>
        </div>
      </div>
    </header>
  )
}
