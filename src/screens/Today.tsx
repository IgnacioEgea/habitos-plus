import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { getExercise, nextRoutineDay } from '../data/catalog'
import { lastFinishedSession } from '../db/db'
import { loc } from '../i18n'
import type { RoutineDay, RoutineMode } from '../types'
import { HabitCheckin } from '../components/HabitCheckin'
import { HelpTip } from '../components/HelpTip'

interface Props {
  routine: RoutineDay[]
  onStart: (day: RoutineDay) => void
  onSettings: () => void
  onLibrary: () => void
  onProgress: () => void
  name?: string
  mode: RoutineMode
  onEditRoutine: () => void
  /** Present only when the device has more than one person. */
  onSwitchPerson?: () => void
}

function greetingKey(h = new Date().getHours()) {
  if (h < 13) return 'today.greeting_morning'
  if (h < 20) return 'today.greeting_afternoon'
  return 'today.greeting_evening'
}

export function Today({ routine, onStart, onSettings, onLibrary, onProgress, name, onSwitchPerson, mode, onEditRoutine }: Props) {
  const { t } = useTranslation()
  const [day, setDay] = useState<RoutineDay | null>(null)
  const [choosing, setChoosing] = useState(false)

  useEffect(() => {
    if (routine.length === 0) { setDay(null); return }
    lastFinishedSession().then((s) => setDay(nextRoutineDay(routine, s?.routineDayId)))
  }, [routine])

  const totalSets = day?.slots.reduce((n, s) => n + s.sets, 0) ?? 0
  const dateLabel = new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })

  return (
    <main className="screen">
      <header className="topbar">
        <div>
          <p className="muted small cap">{dateLabel}</p>
          <h1 className="h1">{name ? t(`${greetingKey()}_name`, { name }) : t(greetingKey())}</h1>
        </div>
        <div className="topbar-actions">
        <button type="button" className="icon-btn" aria-label={t('today.progress')} onClick={onProgress}>
          <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden><path fill="currentColor" d="M4 20h16v-2H4v2Zm1-4h3V9H5v7Zm5.5 0h3V4h-3v12Zm5.5 0h3v-5h-3v5Z"/></svg>
        </button>
        <button type="button" className="icon-btn" aria-label={t('today.library')} onClick={onLibrary}>
          <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden><path fill="currentColor" d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5a1 1 0 0 0 0 2H20v2H6.5A2.5 2.5 0 0 1 4 19.5v-14ZM8 7v2h8V7H8Z"/></svg>
        </button>
        <button type="button" className="icon-btn" aria-label={t('today.settings')} onClick={onSettings}>
          <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden><path fill="currentColor" d="M19.4 13a7.5 7.5 0 0 0 0-2l2-1.6-2-3.4-2.4 1a7.6 7.6 0 0 0-1.7-1L15 3.5h-4L10.7 6a7.6 7.6 0 0 0-1.7 1l-2.4-1-2 3.4 2 1.6a7.5 7.5 0 0 0 0 2l-2 1.6 2 3.4 2.4-1c.5.4 1.1.7 1.7 1l.3 2.5h4l.3-2.5c.6-.3 1.2-.6 1.7-1l2.4 1 2-3.4-2-1.6ZM13 15.5a3.5 3.5 0 1 1 0-7 3.5 3.5 0 0 1 0 7Z" transform="translate(-1 0)"/></svg>
        </button>
        </div>
      </header>

      {onSwitchPerson && (
        <button type="button" className="switch-chip" onClick={onSwitchPerson}>
          <span aria-hidden>⇄</span>{t('profiles.notYou', { name })}
        </button>
      )}

      {routine.length === 0 && (
        <section className="card card-hero">
          <span className="mode-badge">✍️ {t('mode.custom.badge')}</span>
          <h2 className="h2">{t('today.noRoutine')}</h2>
          <p className="muted">{t('today.noRoutineHint')}</p>
          <button type="button" className="btn btn-secondary" onClick={onEditRoutine}>{t('today.writeRoutine')}</button>
        </section>
      )}

      {day && (
        <section className="card card-hero">
          <div className="day-head">
            <p className="eyebrow">{t('today.workoutTitle')}</p>
            <span className="mode-badge">{mode === 'custom' ? `✍️ ${t('mode.custom.badge')}` : `🧭 ${t('mode.guided.badge')}`}</span>
          </div>
          <h2 className="h2">{loc(day.name)}</h2>
          {routine.length > 1 && (
            <button type="button" className="link-btn" aria-expanded={choosing} onClick={() => setChoosing(!choosing)}>
              {t('today.otherDay')} {choosing ? '▴' : '▾'}
            </button>
          )}
          {choosing && (
            <div className="chips" role="radiogroup" aria-label={t('today.otherDay')}>
              {routine.map((d) => (
                <button key={d.id} type="button" role="radio" aria-checked={d.id === day.id} className={`chip ${d.id === day.id ? 'is-on' : ''}`}
                  onClick={() => { setDay(d); setChoosing(false) }}>{loc(d.name)}</button>
              ))}
            </div>
          )}
          <p className="muted with-help">{t('today.exercises', { count: day.slots.length, sets: totalSets })}<HelpTip term="set" /></p>
          <ol className="ex-preview">
            {day.slots.map((s) => (
              <li key={s.exerciseId}>
                <span>{loc(getExercise(s.exerciseId).name)}<span className="ex-sub">{s.repMin === s.repMax ? t('workout.planFixed', { sets: s.sets, reps: s.repMin }) : t('workout.planRange', { sets: s.sets, min: s.repMin, max: s.repMax })}</span></span>
              </li>
            ))}
          </ol>
          <button type="button" className="link-btn" onClick={onEditRoutine}>
            {mode === 'custom' ? `✎ ${t('today.editRoutine')}` : `✍️ ${t('today.ownRoutine')}`}
          </button>
        </section>
      )}

      <HabitCheckin />

      <div className="thumb-zone">
        <button type="button" className="btn btn-primary btn-xl" disabled={!day} onClick={() => day && onStart(day)}>
          {t('today.start')}
        </button>
      </div>
    </main>
  )
}
