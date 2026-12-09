// Shared by the eager loading screen and the lazy loaded star jar page.
import { useId } from 'react'
import { ArrowLeft } from 'lucide-react'

const ASSETS = '/assets/star-jars/'

// Paint the treehouse as one continuous scene, independently of the buttons.
export function StarTreehouseScene({ shelves }: { shelves: number }) {
  const uid = useId()
  const clip = (name: string) => `url(#${uid}-${name})`
  const rows = Math.max(1, shelves)
  const source = ASSETS + 'treehouse-stage-continuous.webp'
  // Keep the wooden cavity close to the original concept, without
  // changing the shelf lip, header or floor.
  // The 34px overlap matches the previous continuous scene's join.
  const extension = 40
  const stride = 312 + extension
  const height = 1842 + rows * extension + (rows - 1) * 312
  return <svg className="star-stage-art" viewBox={`0 0 854 ${height}`} width="854" height={height} aria-hidden="true" focusable="false">
    <defs>
      <image id={uid + '-art'} href={source} width="854" height="1842" />
      <clipPath id={uid + '-header'}><rect width="854" height="511" /></clipPath>
      <clipPath id={uid + '-shelf-top'}><rect y="510" width="854" height="35" /></clipPath>
      <clipPath id={uid + '-shelf-cavity'}><rect y="544" width="854" height="201" /></clipPath>
      <clipPath id={uid + '-shelf-bottom'}><rect y="744" width="854" height="113" /></clipPath>
      <clipPath id={uid + '-footer'}><rect y="856" width="854" height="986" /></clipPath>
      <linearGradient id={uid + '-fade'} gradientUnits="userSpaceOnUse" x1="0" y1="510" x2="0" y2="544"><stop stopColor="white" stopOpacity="0" /><stop offset="1" stopColor="white" /></linearGradient>
      <mask id={uid + '-join'} maskUnits="userSpaceOnUse" x="0" y="510" width="854" height={346 + extension}><rect y="510" width="854" height={346 + extension} fill={clip('fade')} /></mask>
      <g id={uid + '-shelf-art'}>
        <use href={'#' + uid + '-art'} clipPath={clip('shelf-top')} />
        <g transform={`translate(0 544) scale(1 ${(200 + extension) / 200}) translate(0 -544)`}>
          <use href={'#' + uid + '-art'} clipPath={clip('shelf-cavity')} />
        </g>
        <g transform={`translate(0 ${extension})`}>
          <use href={'#' + uid + '-art'} clipPath={clip('shelf-bottom')} />
        </g>
      </g>
    </defs>
    <use href={'#' + uid + '-art'} clipPath={clip('header')} />
    {Array.from({ length: rows }, (_, i) => <g key={i} transform={`translate(0 ${i * stride})`}>
      <use href={'#' + uid + '-shelf-art'} mask={i ? clip('join') : undefined} />
    </g>)}
    <g transform={`translate(0 ${rows * extension + (rows - 1) * 312})`}>
      <use href={'#' + uid + '-art'} clipPath={clip('footer')} />
    </g>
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
      </div>
    </header>
    <article className="star-shelf-row" aria-hidden="true">
      <span className="star-jar-visual star-jar-art star-skeleton-jar">
        <span className="star-skeleton-fill star-skeleton-jar-lid" />
        <span className="star-skeleton-fill star-skeleton-jar-body" />
      </span>
      <div className="star-plaque star-skeleton-plaque">
        <img src={ASSETS + 'treehouse-plaque-redesign.webp'} alt="" width="960" height="515" />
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
