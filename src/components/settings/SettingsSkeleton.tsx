type Control = 'toggle' | 'time' | 'test' | 'backup' | 'link' | 'sync'
type SettingTone = 'blue' | 'yellow'

function SettingSkeletonRow({ control, tone = 'blue', subtitle = true }: {
  control: Control
  tone?: SettingTone
  subtitle?: boolean
}) {
  const action = control === 'link' || control === 'sync'
  return (
    <div className={action ? `setting-action settings-skeleton-action${control === 'sync' ? ' static' : ''}` : 'setting-row'}>
      <span className={`setting-icon ${tone} settings-skeleton-icon settings-skeleton-fill`} />
      <div className="settings-skeleton-copy">
        <span className="settings-skeleton-fill settings-skeleton-title" />
        {subtitle && <span className="settings-skeleton-fill settings-skeleton-subtitle" />}
      </div>
      {control === 'sync' && <span className="settings-sync-dot" />}
      <span className={`settings-skeleton-fill settings-skeleton-control settings-skeleton-control-${control}`} />
    </div>
  )
}

export function SettingsSkeleton() {
  return (
    <section className="settings-page settings-skeleton" aria-label="正在打开设置" aria-busy="true">
      <div className="settings-content" aria-hidden="true">
        <section className="schedule-banner">
          <img className="schedule-banner-art" src="/assets/banners/config-banner.png" alt="" />
          <div className="schedule-banner-copy"><h1>我的设置</h1></div>
        </section>

        <article className="settings-card"><SettingSkeletonRow control="test" /></article>
        <div className="settings-actions">
          <h2 className="settings-group-title">提醒设置</h2>
          <article className="settings-card reminder-card">
            <div className="settings-list">
              <SettingSkeletonRow control="toggle" />
              <SettingSkeletonRow control="time" tone="yellow" />
              <SettingSkeletonRow control="test" />
            </div>
          </article>
        </div>

        <div className="settings-push-status">
          <span className="settings-skeleton-fill settings-skeleton-status-icon" />
          <div className="settings-skeleton-copy">
            <span className="settings-skeleton-fill settings-skeleton-status-line" />
            <span className="settings-skeleton-fill settings-skeleton-status-line short" />
          </div>
        </div>

        <div className="settings-actions">
          <SettingSkeletonRow control="link" subtitle={false} />
          <h2 className="settings-group-title">在手机上使用</h2>
          <SettingSkeletonRow control="link" />
          <h2 className="settings-group-title">数据</h2>
          <SettingSkeletonRow control="sync" />
          <article className="settings-card schedule-backup-card">
            <SettingSkeletonRow control="backup" />
            <div className="schedule-backup-details">
              <div className="settings-skeleton-copy">
                <span className="settings-skeleton-fill settings-skeleton-status-line" />
                <span className="settings-skeleton-fill settings-skeleton-status-line short" />
              </div>
              <div className="backup-restore-form">
                <span className="settings-skeleton-fill settings-skeleton-backup-label" />
                <div className="backup-input-row">
                  <span className="settings-skeleton-fill settings-skeleton-restore-input" />
                  <span className="settings-skeleton-fill settings-skeleton-control settings-skeleton-control-backup" />
                </div>
              </div>
            </div>
          </article>
        </div>

        <div className="danger-action settings-skeleton-danger">
          <span className="settings-skeleton-fill settings-skeleton-danger-line" />
        </div>
        <div className="settings-skeleton-copy settings-skeleton-note">
          <span className="settings-skeleton-fill settings-skeleton-status-line" />
          <span className="settings-skeleton-fill settings-skeleton-status-line short" />
        </div>
      </div>
    </section>
  )
}
