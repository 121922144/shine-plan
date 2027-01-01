'use client'

import { useState } from 'react'

type BannerVariant = 'schedule' | 'english' | 'settings'
const bannerArt = {
  schedule: { title: '我的课表', mascot: 'schedule-squirrel.webp', fallback: '/assets/banners/schedule-banner.png' },
  english: { title: '英语学习', mascot: 'english-squirrel.webp', fallback: '/assets/banners/schedule-banner.png' },
  settings: { title: '我的设置', mascot: 'settings-squirrel.webp', fallback: '/assets/banners/config-banner.png' },
} as const
const assetRoot = '/assets/banners/shared/'

export function PageBanner({ variant }: { variant: BannerVariant }) {
  const [backgroundReady, setBackgroundReady] = useState(false)
  const [mascotReady, setMascotReady] = useState(false)
  const art = bannerArt[variant]
  const ready = backgroundReady && mascotReady
  return (
    <section className={`schedule-banner shared-page-banner${variant === 'english' ? ' listening-banner' : ''}`} data-art-ready={ready} aria-label={art.title}>
      {!ready && <>
        <img className="schedule-banner-art" src={art.fallback} alt="" />
        {variant === 'english' && <img className="schedule-banner-art listening-banner-mascot" src="/assets/listening/banner-v2.webp" alt="" />}
      </>}
      <img className="shared-banner-background" src={assetRoot + 'forest-background.webp'} alt="" onLoad={() => setBackgroundReady(true)} onError={() => setBackgroundReady(false)} />
      <img className="shared-banner-character" src={assetRoot + art.mascot} alt="" onLoad={() => setMascotReady(true)} onError={() => setMascotReady(false)} />
      <div className="schedule-banner-copy"><h1>{art.title}</h1></div>
    </section>
  )
}
