import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { EXERCISES, getExercise } from '../data/catalog'
import { GROUPS, PATTERN_GROUP, type Group } from '../data/groups'
import { loc } from '../i18n'
import type { Profile } from '../types'

/** Case- and accent-insensitive search. */
const norm = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()

export function Library({ profile, onBack }: { profile: Profile; onBack: () => void }) {
  const { t } = useTranslation()
  const [q, setQ] = useState('')
  const [group, setGroup] = useState<Group | null>(null)
  const [open, setOpen] = useState<string | null>(null)

  const list = useMemo(() => {
    const nq = norm(q.trim())
    return EXERCISES.filter((e) =>
      (!group || PATTERN_GROUP[e.pattern] === group) &&
      nq.split(/\s+/).every((w) => norm(`${e.name.es} ${e.name.en}`).includes(w)),
    ).sort((a, b) => loc(a.name).localeCompare(loc(b.name)))
  }, [q, group])

  return (
    <main className="screen">
      <header className="topbar">
        <button type="button" className="btn btn-ghost btn-sm" onClick={onBack}>← {t('settings.back')}</button>
        <h1 className="h2">{t('library.title')}</h1>
        <span />
      </header>

      <input className="search" type="search" placeholder={t('library.search')} value={q} onChange={(e) => setQ(e.target.value)} aria-label={t('library.search')} />
      <div className="chips chips-scroll">
        <button type="button" aria-pressed={!group} className={`chip ${!group ? 'is-on' : ''}`} onClick={() => setGroup(null)}>{t('library.all')}</button>
        {GROUPS.map((g) => (
          <button key={g} type="button" aria-pressed={group === g} className={`chip ${group === g ? 'is-on' : ''}`} onClick={() => setGroup(g)}>
            {t(`groups.${g}`)}
          </button>
        ))}
      </div>
      <p className="muted small">{t('library.count', { count: list.length })}</p>

      {list.length === 0 && <p className="muted">{t('library.empty')}</p>}
      <ul className="lib-list">
        {list.map((e) => {
          const available = profile.equipment.includes(e.equipment)
          const isOpen = open === e.id
          return (
            <li key={e.id} className={`lib-item ${available ? '' : 'is-dim'}`}>
              <button type="button" className="lib-head" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : e.id)}>
                <span className="lib-name">{loc(e.name)}</span>
                <span className="muted small">{t(`equipment.${e.equipment}`)} · {t(`levels.${e.level}`)}</span>
              </button>
              {isOpen && (
                <div className="lib-body">
                  <p className="muted small">{e.muscles.map((m) => t(`muscles.${m}`)).join(' · ')}</p>
                  {!available && <p className="small warn">{t('library.notAvailable')}</p>}
                  <p className="technique">{loc(e.technique)}</p>
                  <p className="small"><strong>{t('library.alternatives')}:</strong> {e.alternatives.map((id) => loc(getExercise(id).name)).join(', ')}</p>
                </div>
              )}
            </li>
          )
        })}
      </ul>
      <div style={{ height: 24 }} />
    </main>
  )
}
