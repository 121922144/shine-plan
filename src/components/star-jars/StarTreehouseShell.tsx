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
  // Keep the 34px background overlap, but paint each opaque wooden lip
  // after all joins so the next shelf cannot dissolve the previous edge.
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
      {/* Feather only the outline of the solid board; keep the wood face opaque. */}
      <filter id={uid + '-lip-feather'} x="-5%" y="-20%" width="110%" height="140%"><feGaussianBlur stdDeviation="1.6" /></filter>
      <mask id={uid + '-solid-lip'} maskUnits="userSpaceOnUse" x="0" y="770" width="854" height="90">
        <path fill="white" filter={clip('lip-feather')} d="M29 799 Q32 782 73 779 Q105 777 148 777 L706 777 Q782 777 807 786 Q825 791 825 807 L824 820 Q822 840 790 846 Q752 854 696 855 L157 855 Q82 854 49 843 Q29 836 28 819 Z" />
      </mask>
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
    {/* Restore the board only where the following shelf overlaps it.
        The final board is already intact in the original footer junction.
        Use the approved raster book artwork on each shelf, not drawn books. */}
    {Array.from({ length: rows }, (_, i) => <g key={'lip-' + i} transform={`translate(0 ${i * stride + extension})`}>
      {i < rows - 1 && <use href={'#' + uid + '-art'} mask={clip('solid-lip')} />}
      {shelves > 0 && <image href={ASSETS + 'treehouse-book-art.webp'} x="26" y="615" width="138" height="178" preserveAspectRatio="none" />}
    </g>)}
  </svg>
}

// Render the loading state independently of the lazy feature module.
export function StarJarSkeleton({ onBack }: { onBack: () => void }) {
  return <section className="star-treehouse star-treehouse-skeleton" aria-label="正在加载星星罐" aria-busy="true">
    <StarTreehouseScene shelves={1} />
    <header className="star-treehouse-header">
      <button type="button" className="star-back app-back-button" aria-label="返回首页" onClick={onBack}><ArrowLeft size={20} /></button>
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
        <div className="star-skeleton-plaque-face">
          <div className="star-skeleton-plaque-lines">
            <span className="star-skeleton-fill star-skeleton-name" />
            <span className="star-skeleton-fill star-skeleton-count" />
            <span className="star-skeleton-fill star-skeleton-progress" />
          </div>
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
