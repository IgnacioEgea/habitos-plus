import { useTranslation } from 'react-i18next'
import { Avatar } from '../components/Avatar'
import { MAX_PROFILES, type ProfileEntry } from '../db/profiles'

interface Props {
  profiles: ProfileEntry[]
  activeId?: string
  onPick: (id: string) => void
  onAdd: () => void
  onBack?: () => void
}

/** "Who is training?" — shown on launch when the device is shared. */
export function WhoTrains({ profiles, activeId, onPick, onAdd, onBack }: Props) {
  const { t } = useTranslation()
  return (
    <main className="screen">
      <header className="topbar">
        {onBack && <button type="button" className="btn btn-ghost btn-sm" onClick={onBack}>← {t('settings.back')}</button>}
        <div>
          <h1 className="h1" tabIndex={-1}>{t('profiles.whoTitle')}</h1>
          <p className="muted small">{t('profiles.whoSubtitle')}</p>
        </div>
        <span />
      </header>
      <ul className="who-list" role="list">
        {profiles.map((p, i) => (
          <li key={p.id}>
            <button type="button" className="who-btn" aria-current={p.id === activeId ? 'true' : undefined} onClick={() => onPick(p.id)}>
              <Avatar entry={p} index={i} />
              <span>{p.name || t('profiles.unnamed')}
                {p.id === activeId && <span className="who-meta">{t('profiles.last')}</span>}
              </span>
            </button>
          </li>
        ))}
        {profiles.length < MAX_PROFILES && (
          <li>
            <button type="button" className="who-btn who-add" onClick={onAdd}>
              <span className="avatar" aria-hidden style={{ background: 'var(--surface-2)', color: 'var(--muted)' }}>+</span>
              <span>{t('profiles.add')}
                <span className="who-meta">{t('profiles.slots', { count: MAX_PROFILES - profiles.length })}</span>
              </span>
            </button>
          </li>
        )}
      </ul>
      <p className="muted small">{t('profiles.privacy')}</p>
    </main>
  )
}
