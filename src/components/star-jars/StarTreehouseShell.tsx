// Shared by the eager loading screen and the lazy loaded star jar page.
import { useId } from 'react'
import { ArrowLeft } from 'lucide-react'

const ASSETS = '/assets/star-jars/'

// Keep the approved, text-free plush artwork on a single source-pixel grid.
// Its first and second shelves are native slices, not vertically stretched.
// Two rows reproduce the original scene; any additional jars repeat row two.
export function StarTreehouseScene({ shelves }: { shelves: number }) {
  const uid = useId()
  const rows = Math.max(1, shelves)
  const header = 510
  const stride = 342
  // Include the complete original footer and its extended floor in the
  // same artwork. No separate floor image or overlapping background layer.
  const footer = 454
  const height = header + rows * stride + footer
  const clip = (name: string) => `url(#${uid}-${name})`
  const art = '#' + uid + '-art'
  return <svg className="star-stage-art" viewBox={`0 0 928 ${height}`} width="928" height={height} aria-hidden="true" focusable="false">
    <defs>
      <image id={uid + '-art'} href={ASSETS + 'treehouse-extended-floor-art.webp'} width="928" height="1648" />
      <clipPath id={uid + '-header'}><rect width="928" height={header} /></clipPath>
      <clipPath id={uid + '-first'}><rect y={header} width="928" height={stride} /></clipPath>
      <clipPath id={uid + '-repeat'}><rect y={header + stride} width="928" height={stride} /></clipPath>
      <clipPath id={uid + '-footer'}><rect y={header + stride * 2} width="928" height={footer} /></clipPath>
    </defs>
    <use href={art} clipPath={clip('header')} />
    <use href={art} clipPath={clip('first')} />
    {Array.from({ length: rows - 1 }, (_, i) => <g key={i} transform={`translate(0 ${i * stride})`}>
      <use href={art} clipPath={clip('repeat')} />
    </g>)}
    <g transform={`translate(0 ${(rows - 2) * stride})`}>
      <use href={art} clipPath={clip('footer')} />
    </g>
    {shelves > 0 && Array.from({ length: rows }, (_, i) => <image key={'books-' + i}
      href={ASSETS + 'treehouse-book-art.webp'} x="32" y={header + i * stride + 109}
      width="120" height="179" preserveAspectRatio="xMidYMax meet" />)}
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
