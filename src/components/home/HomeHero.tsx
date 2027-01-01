export function HomeHero({ loading = false }: { loading?: boolean }) {
  return (
    <header className="shine-hero shine-floating-hero" aria-busy={loading || undefined}>
      <img className="shine-unified-banner" src="/assets/banners/home-unified-banner.webp" alt="" width="1200" height="900" fetchPriority="high" />
      <div className="shine-hero-content">
        <div className="shine-hero-topline">
          <img className="shine-logo" src="/assets/logo/logo-shine-plan.png" alt="闪闪计划 SHINE PLAN" width="297" height="103" />
        </div>
      </div>
    </header>
  )
}
