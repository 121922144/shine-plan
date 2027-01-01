export function HomeHero({ loading = false }: { loading?: boolean }) {
  return (
    <header className="shine-hero shine-floating-hero" aria-busy={loading || undefined}>
      <img className="shine-unified-banner" src="/assets/banners/home-cloud-island-banner.webp" alt="" width="1200" height="900" fetchPriority="high" />
      <div className="shine-hero-content">
        <div className="shine-hero-topline">
          <div className="shine-home-wordmark">
            <img src="/assets/logo/logo-shine-plan.png" alt="闪闪计划 SHINE PLAN" width="297" height="103" />
          </div>
        </div>
      </div>
    </header>
  )
}
