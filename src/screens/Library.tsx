import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { EXERCISES, getExercise } from '../data/catalog'
import { GROUPS, PATTERN_GROUP, type Group } from '../data/groups'
import { loc } from '../i18n'
import { GROUP_COLOR } from '../data/groupStyle'
import { MuscleMap, Pictogram, bestSide } from '../components/illustrations'
import { Sheet } from '../components/Sheet'
import type { Equipment, Exercise, Profile } from '../types'

/** Case- and accent-insensitive search. */
const norm = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()
const EQUIPMENT: Equipment[] = ['barbell', 'dumbbell', 'machine', 'cable', 'bodyweight']

export function Library({ profile }: { profile: Profile }) {
  const { t } = useTranslation()
  const [q, setQ] = useState('')
  const [group, setGroup] = useState<Group | null>(null)
  const [equip, setEquip] = useState<Equipment | null>(null)
  const [open, setOpen] = useState<string | null>(null)

  const list = useMemo(() => {
    const nq = norm(q.trim())
    return EXERCISES.filter((e) => {
      const text = norm(`${e.name.es} ${e.name.en} ${e.muscles.map((m) => `${t(`muscles.${m}`)}`).join(' ')}`)
      return (!group || PATTERN_GROUP[e.pattern] === group) && (!equip || e.equipment === equip) &&
        nq.split(/\s+/).every((w) => text.includes(w))
    }).sort((a, b) => loc(a.name).localeCompare(loc(b.name)))
  }, [q, group, equip, t])

  return (
    <main className="screen screen-wide">
      <header className="page-head">
        <h1 className="h1">{t('library.title')}</h1>
        <span className="muted small">{t('library.count', { count: list.length })}</span>
      </header>

      <input className="search" type="search" placeholder={t('library.search')} value={q} onChange={(e) => setQ(e.target.value)} aria-label={t('library.search')} />
      <div className="filters">
        <div className="chips chips-scroll chips-sm" role="group" aria-label={t('today.muscles')}>
          <button type="button" aria-pressed={!group} className={`chip ${!group ? 'is-on' : ''}`} onClick={() => setGroup(null)}>{t('library.all')}</button>
          {GROUPS.map((g) => (
            <button key={g} type="button" aria-pressed={group === g} className={`chip chip-dot ${group === g ? 'is-on' : ''}`} onClick={() => setGroup(group === g ? null : g)}>
              <i style={{ background: GROUP_COLOR[g] }} aria-hidden />{t(`groups.${g}`)}
            </button>
          ))}
        </div>
        <div className="chips chips-scroll chips-sm" role="group" aria-label={t('library.equipmentFilter')}>
          {EQUIPMENT.map((k) => (
            <button key={k} type="button" aria-pressed={equip === k} className={`chip ${equip === k ? 'is-on' : ''}`} onClick={() => setEquip(equip === k ? null : k)}>
              {t(`equipment.${k}`)}
            </button>
          ))}
        </div>
      </div>

      {list.length === 0 && <p className="muted">{t('library.empty')}</p>}
      <ul className="lib-grid">
        {list.map((e) => {
          const g = PATTERN_GROUP[e.pattern]
          const available = profile.equipment.includes(e.equipment)
          return (
            <li key={e.id}>
              <button type="button" className={`lib-card ${available ? '' : 'is-dim'}`} style={{ '--g': GROUP_COLOR[g] } as React.CSSProperties}
                onClick={() => setOpen(e.id)} aria-label={t('library.open', { name: loc(e.name) })}>
                <span className="lib-pic">
                  <Pictogram pattern={e.pattern} color={GROUP_COLOR[g]} width={128} />
                  <span className="lib-mini"><MuscleMap muscles={e.muscles} color={GROUP_COLOR[g]} width={22} side={bestSide(e.muscles)} /></span>
                </span>
                <span className="lib-text">
                  <span className="lib-name">{loc(e.name)}</span>
                  <span className="muted tiny"><b className="lib-group">{t(`groups.${g}`)}</b> · {t(`equipment.${e.equipment}`)}</span>
                </span>
              </button>
            </li>
          )
        })}
      </ul>
      <div style={{ height: 24 }} />
      {open && <ExerciseSheet key={open} exercise={getExercise(open)} available={profile.equipment.includes(getExercise(open).equipment)} onClose={() => setOpen(null)} onOpen={setOpen} />}
    </main>
  )
}

/** The exercise's own page: drawing, muscles, how-to and alternatives. */
export function ExerciseSheet({ exercise: e, available, onClose, onOpen }: { exercise: Exercise; available: boolean; onClose: () => void; onOpen?: (id: string) => void }) {
  const { t } = useTranslation()
  const g = PATTERN_GROUP[e.pattern]
  const color = GROUP_COLOR[g]
  const [main, ...rest] = e.muscles
  const steps = loc(e.technique).split(/(?<=\.)\s+/).filter(Boolean)
  return (
    <Sheet title={loc(e.name)} onClose={onClose}>
      <div className="ex-hero" style={{ '--g': color } as React.CSSProperties}>
        <Pictogram pattern={e.pattern} color={color} width={240} />
        <span className="ex-hero-map"><MuscleMap muscles={e.muscles} color={color} width={30} /></span>
      </div>
      <div className="chips chips-sm">
        <span className="chip chip-dot chip-static"><i style={{ background: color }} aria-hidden />{t(`groups.${g}`)}</span>
        <span className="chip chip-static">{t(`equipment.${e.equipment}`)}</span>
        <span className="chip chip-static">{t(`levels.${e.level}`)}</span>
      </div>
      {!available && <p className="small warn">{t('library.notAvailable')}</p>}
      <dl className="ex-muscles">
        <div><dt className="muted tiny">{t('library.main')}</dt><dd style={{ color }}>{t(`muscles.${main}`)}</dd></div>
        {rest.length > 0 && <div><dt className="muted tiny">{t('library.secondary')}</dt><dd>{rest.map((m) => t(`muscles.${m}`)).join(' · ')}</dd></div>}
      </dl>
      <section>
        <h3 className="card-title">{t('library.how')}</h3>
        <ol className="steps">{steps.map((s, i) => <li key={i}>{s}</li>)}</ol>
      </section>
      {e.alternatives.length > 0 && (
        <section>
          <h3 className="card-title">{t('library.alternatives')}</h3>
          <ul className="alt-grid">
            {e.alternatives.map((id) => {
              const a = getExercise(id)
              const ac = GROUP_COLOR[PATTERN_GROUP[a.pattern]]
              const inner = <><Pictogram pattern={a.pattern} color={ac} width={84} /><span>{loc(a.name)}</span></>
              return <li key={id}>{onOpen ? <button type="button" className="alt-card" onClick={() => onOpen(id)}>{inner}</button> : <span className="alt-card">{inner}</span>}</li>
            })}
          </ul>
        </section>
      )}
    </Sheet>
  )
}
