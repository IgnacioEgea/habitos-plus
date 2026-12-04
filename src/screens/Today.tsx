import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { getExercise, nextRoutineDay } from '../data/catalog'
import { lastFinishedSession } from '../db/db'
import { loc } from '../i18n'
import type { RoutineDay, RoutineMode } from '../types'
import { HabitCheckin } from '../components/HabitCheckin'
import { HelpTip } from '../components/HelpTip'
import { WeekCard } from '../components/WeekCard'
import { GROUP_COLOR, dayGroups, groupOf } from '../data/groupStyle'
import { MuscleMap, Pictogram } from '../components/illustrations'

interface Props {
  routine: RoutineDay[]
  onStart: (day: RoutineDay) => void
  name?: string
  mode: RoutineMode
  daysPerWeek: number
  onEditRoutine: () => void
  /** Present only when the device has more than one person. */
  onSwitchPerson?: () => void
}

function greetingKey(h = new Date().getHours()) {
  if (h < 13) return 'today.greeting_morning'
  if (h < 20) return 'today.greeting_afternoon'
  return 'today.greeting_evening'
}

export function Today({ routine, onStart, name, daysPerWeek, onSwitchPerson, mode, onEditRoutine }: Props) {
  const { t } = useTranslation()
  const [day, setDay] = useState<RoutineDay | null>(null)

  useEffect(() => {
    if (routine.length === 0) { setDay(null); return }
    lastFinishedSession().then((s) => setDay(nextRoutineDay(routine, s?.routineDayId)))
  }, [routine])

  const totalSets = day?.slots.reduce((n, s) => n + s.sets, 0) ?? 0
  // Rough length: ~40 s per set plus the planned rest after it.
  const minutes = Math.max(5, Math.round((day?.slots.reduce((n, s) => n + s.sets * (40 + s.restSec), 0) ?? 0) / 300) * 5)
  const groups = day ? dayGroups(day.slots.map((s) => s.exerciseId)) : []
  // Muscles of the day: each exercise's main muscle lights up strong, the rest soft.
  const mains = day ? [...new Set(day.slots.map((s) => getExercise(s.exerciseId).muscles[0]))] : []
  const extras = day ? [...new Set(day.slots.flatMap((s) => getExercise(s.exerciseId).muscles.slice(1)))].filter((m) => !mains.includes(m)) : []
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
      <div className="today-col">
      {routine.length === 0 && (
        <section className="card card-hero today-plan">
          <span className="mode-badge">✍️ {t('mode.custom.badge')}</span>
          <h2 className="h2">{t('today.noRoutine')}</h2>
          <p className="muted">{t('today.noRoutineHint')}</p>
          <button type="button" className="btn btn-secondary" onClick={onEditRoutine}>{t('today.writeRoutine')}</button>
        </section>
      )}

      {day && (
        <section className="card card-hero today-plan" aria-labelledby="plan-title">
          <div className="day-head">
            <p className="eyebrow">{t('today.workoutTitle')}</p>
            <span className="mode-badge">{mode === 'custom' ? `✍️ ${t('mode.custom.badge')}` : `🧭 ${t('mode.guided.badge')}`}</span>
          </div>
          <div className="plan-head">
            <div className="plan-head-text">
              <h2 id="plan-title" className="plan-title">{loc(day.name)}</h2>
          <ul className="group-tags" aria-label={t('today.muscles')}>
            {groups.map((g) => <li key={g}><i style={{ background: GROUP_COLOR[g] }} aria-hidden />{t(`groups.${g}`)}</li>)}
          </ul>
            </div>
            <span className="plan-map"><MuscleMap muscles={[...mains, ...extras]} mainCount={mains.length} color={GROUP_COLOR[groups[0] ?? 'legs']} width={44} /></span>
          </div>
          <div className="plan-stats">
            <div><span className="stat-value tabular">{day.slots.length}</span><span className="muted tiny">{t('today.statExercises')}</span></div>
            <div><span className="stat-value tabular">{totalSets}</span><span className="muted tiny with-help">{t('today.statSets')}<HelpTip term="set" /></span></div>
            <div><span className="stat-value tabular">~{minutes}</span><span className="muted tiny">{t('today.statMinutes')}</span></div>
          </div>
          {routine.length > 1 && (
            <div className="day-switch">
              <p className="muted tiny">{t('today.otherDay')}</p>
              <div className="chips chips-scroll" role="radiogroup" aria-label={t('today.otherDay')}>
                {routine.map((d) => (
                  <button key={d.id} type="button" role="radio" aria-checked={d.id === day.id} className={`chip ${d.id === day.id ? 'is-on' : ''}`}
                    onClick={() => setDay(d)}>{loc(d.name)}</button>
                ))}
              </div>
            </div>
          )}
          <ol className="ex-cards">
            {day.slots.map((s) => {
              const g = groupOf(s.exerciseId)
              return (
                <li key={s.exerciseId} style={{ '--g': GROUP_COLOR[g] } as React.CSSProperties}>
                  <span className="ex-pic"><Pictogram pattern={getExercise(s.exerciseId).pattern} color={GROUP_COLOR[g]} width={56} /></span>
                  <span className="ex-name">{loc(getExercise(s.exerciseId).name)}</span>
                  <span className="ex-sub">{s.repMin === s.repMax ? t('workout.planFixed', { sets: s.sets, reps: s.repMin }) : t('workout.planRange', { sets: s.sets, min: s.repMin, max: s.repMax })}</span>
                  <span className="ex-group">{t(`groups.${g}`)}</span>
                </li>
              )
            })}
          </ol>
          <button type="button" className="link-btn" onClick={onEditRoutine}>
            {mode === 'custom' ? `✎ ${t('today.editRoutine')}` : `✍️ ${t('today.ownRoutine')}`}
          </button>
        </section>
      )}

      <div className="thumb-zone today-start">
        <button type="button" className="btn btn-primary btn-xl" disabled={!day} onClick={() => day && onStart(day)}>
          {t('today.start')}{day ? ` · ${loc(day.name)}` : ''}
        </button>
      </div>
      </div>

      <div className="today-col">
        <div className="today-week"><WeekCard daysPerWeek={daysPerWeek} /></div>
        <div className="today-habits"><HabitCheckin /></div>
      </div>
      </div>
    </main>
  )
}

