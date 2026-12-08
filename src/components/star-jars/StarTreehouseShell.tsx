// Shared by the eager loading screen and the lazy loaded star jar page.
import { useId } from 'react'
import { ArrowLeft } from 'lucide-react'

const ASSETS = '/assets/star-jars/'

// Paint the treehouse as one continuous scene, independently of the buttons.
export function StarTreehouseScene({ shelves }: { shelves: number }) {
  const uid = useId()
  const clip = (name: string) => `url(#${uid}-${name})`
  const extra = Math.max(0, shelves - 1)
  const source = ASSETS + 'treehouse-stage-continuous.webp'
  if (!extra) return <img className="star-stage-art" src={source} alt="" width="854" height="1842" fetchPriority="high" />
  // Only additional shelves need compositing. Their overlap is hidden in
  // the shadow under the previous shelf; the original header and footer
  // remain part of the same illustration.
  const stride = 312
  return <svg className="star-stage-art" viewBox={`0 0 854 ${1842 + extra * stride}`} width="854" height={1842 + extra * stride} aria-hidden="true" focusable="false">
    <defs>
      <image id={uid + '-art'} href={source} width="854" height="1842" />
      <clipPath id={uid + '-top'}><rect width="854" height="856" /></clipPath>
      <clipPath id={uid + '-shelf'}><rect y="510" width="854" height="346" /></clipPath>
      <linearGradient id={uid + '-fade'} gradientUnits="userSpaceOnUse" x1="0" y1="510" x2="0" y2="544"><stop stopColor="white" stopOpacity="0" /><stop offset="1" stopColor="white" /></linearGradient>
      <mask id={uid + '-join'} maskUnits="userSpaceOnUse" x="0" y="510" width="854" height="1332"><rect y="510" width="854" height="1332" fill={clip('fade')} /></mask>
    </defs>
    <use href={'#' + uid + '-art'} clipPath={clip('top')} />
    {Array.from({ length: extra }, (_, i) => <g key={i} transform={`translate(0 ${(i + 1) * stride})`}>
      <use href={'#' + uid + '-art'} mask={clip('join')} clipPath={i === extra - 1 ? undefined : clip('shelf')} />
    </g>)}
  </svg>
}

// Render the loading state independently of the lazy feature module.
export function StarJarSkeleton({ onBack }: { onBack: () => void }) {
  return <section className="star-treehouse star-treehouse-skeleton" aria-label="正在加载星星罐" aria-busy="true">
    <StarTreehouseScene shelves={1} />
    <header className="star-treehouse-header">
      <button type="button" className="star-back" aria-label="返回首页" onClick={onBack}><ArrowLeft size={20} /></button>
      <h1>我的星星罐</h1>
      <span className="star-new-top star-skeleton-new" aria-hidden="true"><span className="star-skeleton-fill" /></span>
      <div className="star-today" aria-hidden="true">
        <span>今天收获</span>
        <span className="star-skeleton-fill star-skeleton-total" />
        <span className="star-skeleton-fill star-skeleton-tasks" />
      </div>
    </header>
    <article className="star-shelf-row" aria-hidden="true">
      <span className="star-jar-visual star-jar-art star-skeleton-jar">
        <span className="star-skeleton-fill star-skeleton-jar-lid" />
        <span className="star-skeleton-fill star-skeleton-jar-body" />
      </span>
      <div className="star-plaque star-skeleton-plaque">
        <img src={ASSETS + 'treehouse-progress-plaque.webp'} alt="" width="960" height="480" />
        <div className="star-plaque-copy">
          <span className="star-skeleton-fill star-skeleton-name" />
          <span className="star-skeleton-fill star-skeleton-count" />
          <span className="star-skeleton-fill star-skeleton-progress" />
        </div>
      </div>
    </article>
    <footer className="star-treehouse-footer" aria-hidden="true">
      <div className="star-footer-scene">
        <span className="star-new-chest"><span className="star-skeleton-fill star-skeleton-chest" /></span>
        <span className="star-history star-skeleton-history"><span className="star-skeleton-fill" /></span>
      </div>
      <div className="star-floor-extension" />
    </footer>
    <span role="status" className="visually-hidden">正在加载星星罐…</span>
  </section>
}
