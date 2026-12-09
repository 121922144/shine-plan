// Shared by the eager loading screen and the lazy loaded star jar page.
import { useId, type CSSProperties } from 'react'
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
      {/* Trace the actual illustrated wooden lip, not the rectangular wall slice.
          The curved ends and grain are taken from the original opaque artwork. */}
      <clipPath id={uid + '-solid-lip'}><path d="M29 799 Q32 782 73 779 Q105 777 148 777 L706 777 Q782 777 807 786 Q825 791 825 807 L824 820 Q822 840 790 846 Q752 854 696 855 L157 855 Q82 854 49 843 Q29 836 28 819 Z" /></clipPath>
      <linearGradient id={uid + '-book-pages'} x1="0" y1="0" x2="1" y2="1"><stop stopColor="#fff5d7" /><stop offset=".55" stopColor="#e8d4ab" /><stop offset="1" stopColor="#b99062" /></linearGradient>
      <linearGradient id={uid + '-book-sage'} x1="0" x2="1" y1="0" y2="0"><stop stopColor="#65734b" /><stop offset=".19" stopColor="#96a66f" /><stop offset=".65" stopColor="#a7b17d" /><stop offset="1" stopColor="#748252" /></linearGradient>
      <linearGradient id={uid + '-book-cream'} x1="0" x2="1" y1="0" y2="0"><stop stopColor="#a78d59" /><stop offset=".22" stopColor="#dcc38e" /><stop offset=".7" stopColor="#e7d2a5" /><stop offset="1" stopColor="#b49a69" /></linearGradient>
      <linearGradient id={uid + '-book-lilac'} x1="0" x2="1" y1="0" y2="0"><stop stopColor="#756083" /><stop offset=".22" stopColor="#a18bb0" /><stop offset=".72" stopColor="#b7a0be" /><stop offset="1" stopColor="#866f96" /></linearGradient>
      <linearGradient id={uid + '-book-peach'} x1="0" x2="1" y1="0" y2="0"><stop stopColor="#aa735d" /><stop offset=".2" stopColor="#d7a68a" /><stop offset=".72" stopColor="#e0b49a" /><stop offset="1" stopColor="#bb866c" /></linearGradient>
      <filter id={uid + '-book-shadow'} x="-40%" y="-25%" width="190%" height="150%"><feDropShadow dx="3" dy="5" stdDeviation="3" floodColor="#5e2b0c" floodOpacity=".38" /></filter>
      <g id={uid + '-book-pair'}>
        {/* Two little illustrated volumes, with rounded spines, cream page blocks
            and fine gilt rules. Each pair fits behind the left edge of the jar. */}
        <g transform="translate(48 785) rotate(-9)" filter={clip('book-shadow')}>
          <path d="M4 -123 Q2 -131 13 -132 L44 -132 Q51 -130 51 -124 L51 -4 Q51 1 44 2 L10 2 Q1 0 1 -9Z" fill="var(--shelf-book-a)" stroke="#664322" strokeOpacity=".32" strokeWidth="1.4" />
          <path d="M9 -129 Q27 -132 47 -128 L47 -117 Q28 -121 10 -116Z" fill={clip('book-pages')} />
          <path d="M6 -125 Q12 -128 15 -123 L15 -8 Q11 -4 6 -9Z" fill="#fff4d5" opacity=".2" />
          <path d="M4 -109 Q27 -107 49 -110 M4 -21 Q27 -19 49 -22 M4 -16 Q27 -14 49 -17" fill="none" stroke="#f9dda1" strokeOpacity=".62" strokeWidth="2.4" />
          <rect x="21" y="-88" width="17" height="4" rx="2" fill="#fff4d0" opacity=".65" />
          <path d="M47 -115 V-8" stroke="#533b24" strokeOpacity=".16" strokeWidth="2" />
        </g>
        <g transform="translate(100 787) rotate(6)" filter={clip('book-shadow')}>
          <path d="M2 -105 Q2 -114 12 -116 L39 -115 Q47 -114 47 -106 L47 -5 Q46 1 40 2 L8 2 Q1 0 1 -7Z" fill="var(--shelf-book-b)" stroke="#664322" strokeOpacity=".3" strokeWidth="1.4" />
          <path d="M8 -113 Q25 -116 43 -111 L43 -101 Q26 -105 9 -100Z" fill={clip('book-pages')} />
          <path d="M5 -110 Q10 -113 14 -108 L14 -8 Q8 -4 5 -9Z" fill="#fff4db" opacity=".23" />
          <path d="M4 -92 Q23 -90 45 -93 M4 -17 Q24 -15 45 -18" fill="none" stroke="#ffe0a4" strokeOpacity=".7" strokeWidth="2.3" />
          <rect x="18" y="-77" width="17" height="3.5" rx="1.7" fill="#fff4d0" opacity=".65" />
          <path d="M43 -99 V-8" stroke="#503420" strokeOpacity=".14" strokeWidth="2" />
        </g>
      </g>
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
    {/* Decorations and the solid shelf are independent of the gradient masks.
        Paint the actual board last, in front of the book bases but behind the
        separate interactive jars, plaques and redemption buttons. */}
    {Array.from({ length: rows }, (_, i) => <g key={'lip-' + i} transform={`translate(0 ${i * stride + extension})`}>
      {shelves > 0 && <use href={'#' + uid + '-book-pair'} style={{ '--shelf-book-a': clip(i % 2 ? 'book-lilac' : 'book-cream'), '--shelf-book-b': clip(i % 2 ? 'book-peach' : 'book-sage') } as CSSProperties} />}
      <use href={'#' + uid + '-art'} clipPath={clip('solid-lip')} />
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
      </div>
    </header>
    <article className="star-shelf-row" aria-hidden="true">
      <span className="star-jar-visual star-jar-art star-skeleton-jar">
        <span className="star-skeleton-fill star-skeleton-jar-lid" />
        <span className="star-skeleton-fill star-skeleton-jar-body" />
      </span>
      <div className="star-plaque star-skeleton-plaque">
        <img src={ASSETS + 'star-jar-plaque-rounded.webp'} alt="" width="360" height="303" />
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
