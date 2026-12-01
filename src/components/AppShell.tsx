import { useTranslation } from 'react-i18next'

export type Tab = 'today' | 'progress' | 'library' | 'settings'

const ICONS: Record<Tab, string> = {
  today: 'M7 2v2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2h-2V2h-2v2H9V2H7Zm-2 8h14v10H5V10Zm2 2v3h3v-3H7Z',
  progress: 'M4 20h16v-2H4v2Zm1-4h3V9H5v7Zm5.5 0h3V4h-3v12Zm5.5 0h3v-5h-3v5Z',
  library: 'M2 10h2V7h2v10H4v-3H2v-4Zm5-4h2v12H7V6Zm3 5h4v2h-4v-2Zm5-5h2v12h-2V6Zm3 1h2v3h2v4h-2v3h-2V7Z',
  settings: 'M19.4 13a7.5 7.5 0 0 0 0-2l2-1.6-2-3.4-2.4 1a7.6 7.6 0 0 0-1.7-1L15 3.5h-4L10.7 6a7.6 7.6 0 0 0-1.7 1l-2.4-1-2 3.4 2 1.6a7.5 7.5 0 0 0 0 2l-2 1.6 2 3.4 2.4-1c.5.4 1.1.7 1.7 1l.3 2.5h4l.3-2.5c.6-.3 1.2-.6 1.7-1l2.4 1 2-3.4-2-1.6ZM12 15.5a3.5 3.5 0 1 1 0-7 3.5 3.5 0 0 1 0 7Z',
}

const LABELS: Record<Tab, string> = {
  today: 'nav.today',
  progress: 'nav.progress',
  library: 'nav.library',
  settings: 'nav.settings',
}

/**
 * The app's frame: a fixed menu (bottom bar on phones, sidebar on wide
 * screens) around the main sections. Focused flows (workout, editor) render
 * without it so nothing competes with the task.
 */
export function AppShell({ tab, onTab, children }: { tab: Tab; onTab: (t: Tab) => void; children: React.ReactNode }) {
  const { t } = useTranslation()
  return (
    <div className="shell">
      <nav className="nav" aria-label={t('nav.label')}>
        <p className="nav-brand" aria-hidden>Hábitos<span>+</span></p>
        <ul>
          {(Object.keys(ICONS) as Tab[]).map((k) => (
            <li key={k}>
              <button type="button" className={`nav-item ${tab === k ? 'is-on' : ''}`} aria-current={tab === k ? 'page' : undefined} onClick={() => onTab(k)}>
                <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden><path fill="currentColor" d={ICONS[k]} /></svg>
                <span>{t(LABELS[k])}</span>
              </button>
            </li>
          ))}
        </ul>
      </nav>
      <div className="shell-main">{children}</div>
    </div>
  )
}
