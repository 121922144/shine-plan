export function HomeHero({ loading = false }: { loading?: boolean }) {
  return (
    <header className="shine-hero shine-floating-hero" aria-busy={loading || undefined}>
      <div className="shine-island-sky" aria-hidden="true">
        <span className="shine-sky-rainbow" />
        <span className="shine-sky-cloud cloud-one" />
        <span className="shine-sky-cloud cloud-two" />
        <span className="shine-sky-cloud cloud-three" />
        <span className="shine-sky-star star-one" />
        <span className="shine-sky-star star-two" />
      </div>
      <div className="shine-island-stage" aria-hidden="true">
        <img className="shine-island-art" src="/assets/banners/home-floating-island.webp" alt="" width="773" height="880" fetchPriority="high" />
        <img className="shine-island-reader" src="/assets/banners/home-squirrel-reading.webp" alt="" width="540" height="536" decoding="async" />
      </div>
      <div className="shine-hero-content">
        <div className="shine-hero-topline">
          <img className="shine-logo" src="/assets/logo/logo-shine-plan.png" alt="闪闪计划 SHINE PLAN" width="297" height="103" />
        </div>
      </div>
    </header>
  )
}
