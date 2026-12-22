import { useTranslation } from 'react-i18next'

export type Tab = 'today' | 'plan' | 'food' | 'progress' | 'library' | 'settings'

/** Sections in the menu. Settings lives behind the avatar instead. */
const TABS: Exclude<Tab, 'settings'>[] = ['today', 'plan', 'food', 'progress', 'library']

const ICONS: Record<Exclude<Tab, 'settings'>, string> = {
  today: 'M7 2v2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2h-2V2h-2v2H9V2H7Zm-2 8h14v10H5V10Zm2 2v3h3v-3H7Z',
  plan: 'M4 6h10v2H4V6Zm0 5h10v2H4v-2Zm0 5h7v2H4v-2Zm13-5 5 3.5-5 3.5v-7Z',
  food: 'M7 2v7a3 3 0 0 0 2 2.8V22h2V11.8A3 3 0 0 0 13 9V2h-1.6v6h-1V2H8.6v6h-1V2H7Zm10 0c-1.7 0-3 2.5-3 6 0 2.6.8 4.3 2 5v9h2V2h-1Z',
  progress: 'M4 20h16v-2H4v2Zm1-4h3V9H5v7Zm5.5 0h3V4h-3v12Zm5.5 0h3v-5h-3v5Z',
  library: 'M2 10h2V7h2v10H4v-3H2v-4Zm5-4h2v12H7V6Zm3 5h4v2h-4v-2Zm5-5h2v12h-2V6Zm3 1h2v3h2v4h-2v3h-2V7Z',
}

/** Each section has its own colour so people can tell where they are without reading. */
export const SECTION_COLOR: Record<Tab, string> = {
  today: 'var(--c-train)', plan: 'var(--c-plan)', food: 'var(--c-food)', progress: 'var(--c-habits)', library: 'var(--c-train)', settings: 'var(--text)',
}

export interface Me { name: string; index: number }

/**
 * The app's frame: a floating menu at the bottom on phones and a sidebar on
 * wide screens, plus the person's avatar, which opens profile and settings.
 * Focused flows (workout, editor) render without it.
 */
export function AppShell({ tab, onTab, me, children }: { tab: Tab; onTab: (t: Tab) => void; me?: Me; children: React.ReactNode }) {
  const { t } = useTranslation()
  const initial = me?.name.trim().charAt(0).toUpperCase() || '?'
  const meButton = (cls: string) => (
    <button type="button" className={`me-btn ${cls} ${tab === 'settings' ? 'is-on' : ''}`} aria-current={tab === 'settings' ? 'page' : undefined}
      onClick={() => onTab('settings')} aria-label={t('nav.me')}>
      <span className={`avatar avatar-${(me?.index ?? 0) % 3} avatar-sm`} aria-hidden>{initial}</span>
      <span className="me-text"><b>{me?.name}</b><span>{t('nav.settings')}</span></span>
    </button>
  )
  return (
    <div className="shell" style={{ '--sec': SECTION_COLOR[tab] } as React.CSSProperties}>
      <nav className="nav" aria-label={t('nav.label')}>
        <p className="nav-brand" aria-hidden>Hábitos<span>+</span></p>
        <ul>
          {TABS.map((k) => (
            <li key={k}>
              <button type="button" className={`nav-item ${tab === k ? 'is-on' : ''}`} style={{ '--c': SECTION_COLOR[k] } as React.CSSProperties}
                aria-current={tab === k ? 'page' : undefined} onClick={() => onTab(k)}>
                <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden><path fill="currentColor" d={ICONS[k]} /></svg>
                <span>{t(`nav.${k}`)}</span>
              </button>
            </li>
          ))}
        </ul>
        {meButton('me-side')}
      </nav>
      {meButton('me-top')}
      <div className="shell-main">{children}</div>
    </div>
  )
}
