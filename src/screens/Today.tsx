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

export function Today({ routine, onStart, name, onSwitchPerson, mode, onEditRoutine }: Props) {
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
    <main className="screen screen-wide today">
      <header className="topbar">
        <div>
          <p className="muted small cap">{dateLabel}</p>
          <h1 className="h1">{name ? t(`${greetingKey()}_name`, { name }) : t(greetingKey())}</h1>
        </div>
      </header>

      {onSwitchPerson && (
        <button type="button" className="switch-chip" onClick={onSwitchPerson}>
          <span aria-hidden>⇄</span>{t('profiles.notYou', { name })}
        </button>
      )}

      <div className="today-grid">
      <div className="today-plan">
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

      </div>

      <div className="today-habits"><HabitCheckin /></div>

      <div className="thumb-zone today-start">
        <button type="button" className="btn btn-primary btn-xl" disabled={!day} onClick={() => day && onStart(day)}>
          {t('today.start')}
        </button>
      </div>
      </div>
    </main>
  )
}
