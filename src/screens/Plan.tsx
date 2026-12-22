import { useCallback, useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { findRoutineDay, getExercise, hasExercise } from '../data/catalog'
import { discardSession, finishedSessions, setsForSession } from '../db/db'
import { loc } from '../i18n'
import { localDate } from '../lib/dates'
import { fmt } from '../lib/format'
import { addDays, dayColor, isPlanned, isoWeekday, monthGrid, projectPlan, toggleDate, trainingDays } from '../lib/plan'
import { volume } from '../lib/progression'
import { GROUP_COLOR, dayGroups, groupOf } from '../data/groupStyle'
import { MuscleMap, Pictogram } from '../components/illustrations'
import { Sheet } from '../components/Sheet'
import type { Profile, RoutineDay, Session, SetEntry } from '../types'

interface Props {
  profile: Profile
  routine: RoutineDay[]
  onChange: (values: Partial<Profile>) => void
  onStart: (day: RoutineDay) => void
  onEditRoutine: () => void
}

const dayOf = (s: Session) => localDate(new Date(s.startedAt))

export function Plan({ profile, routine, onChange, onStart, onEditRoutine }: Props) {
  const { t, i18n } = useTranslation()
  const today = localDate()
  const [sessions, setSessions] = useState<Session[] | null>(null)
  const [month, setMonth] = useState(() => { const d = new Date(); return { y: d.getFullYear(), m: d.getMonth() } })
  const [selected, setSelected] = useState(today)
  const reload = useCallback(() => finishedSessions().then(setSessions), [])
  useEffect(() => { void reload() }, [reload])

  const byDate = useMemo(() => {
    const m = new Map<string, Session[]>()
    for (const s of sessions ?? []) m.set(dayOf(s), [...(m.get(dayOf(s)) ?? []), s])
    return m
  }, [sessions])

  const grid = monthGrid(month.y, month.m)
  const planned = useMemo(() => {
    if (!sessions) return new Map<string, RoutineDay>()
    // A date already trained is done: planning goes on from the next one.
    const from = byDate.has(today) ? addDays(today, 1) : today
    const to = [grid[grid.length - 1], selected].sort()[1]
    return projectPlan(profile, routine, sessions.at(-1)?.routineDayId, from, to)
  }, [sessions, byDate, profile, routine, today, selected, grid[grid.length - 1]]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!sessions) return <main className="screen screen-wide" aria-busy />

  const date = (iso: string, o: Intl.DateTimeFormatOptions) => new Date(`${iso}T12:00`).toLocaleDateString(i18n.language, o)
  const move = (n: number) => { const d = new Date(month.y, month.m + n, 1); setMonth({ y: d.getFullYear(), m: d.getMonth() }) }
  const nowMonth = month.y === new Date().getFullYear() && month.m === new Date().getMonth()
  const prefix = `${month.y}-${String(month.m + 1).padStart(2, '0')}`
  const doneThisMonth = [...byDate.keys()].filter((d) => d.startsWith(prefix)).length
  const week = trainingDays(profile)
  const toggleWeekday = (n: number) => {
    const next = week.includes(n) ? week.filter((x) => x !== n) : [...week, n].sort()
    if (next.length) onChange({ trainingDays: next })
  }
  const dayName = (id: string) => { const d = findRoutineDay(routine, id); return d ? loc(d.name) : t('plan.oldDay') }

  const done = byDate.get(selected)
  const plan = planned.get(selected)

  return (
    <main className="screen screen-wide plan">
      <header className="page-head">
        <h1 className="h1">{t('plan.title')}</h1>
      </header>

      <div className="plan-grid">
        <section className="card cal" aria-labelledby="cal-title">
          <div className="cal-head">
            <div>
              <h2 id="cal-title" className="h2 cap" aria-live="polite">{new Date(month.y, month.m, 1).toLocaleDateString(i18n.language, { month: 'long', year: 'numeric' })}</h2>
              <p className="muted small">{t('plan.monthDone', { count: doneThisMonth })}</p>
            </div>
            <div className="cal-nav">
              {!nowMonth && <button type="button" className="btn btn-ghost btn-sm" onClick={() => { const d = new Date(); setMonth({ y: d.getFullYear(), m: d.getMonth() }); setSelected(today) }}>{t('plan.today')}</button>}
              <button type="button" className="icon-btn" aria-label={t('plan.prevMonth')} onClick={() => move(-1)}>‹</button>
              <button type="button" className="icon-btn" aria-label={t('plan.nextMonth')} onClick={() => move(1)}>›</button>
            </div>
          </div>
          <div className="cal-week" aria-hidden>{grid.slice(0, 7).map((d) => <span key={d}>{date(d, { weekday: 'narrow' })}</span>)}</div>
          <ul className="cal-days">
            {grid.map((d) => {
              const past = byDate.get(d)
              const next = planned.get(d)
              const what = past ? `${t('plan.done')}: ${past.map((s) => dayName(s.routineDayId)).join(', ')}` : next ? `${t('plan.planned')}: ${loc(next.name)}` : t('plan.rest')
              return (
                <li key={d}>
                  <button type="button" aria-pressed={d === selected} aria-current={d === today ? 'date' : undefined}
                    aria-label={`${date(d, { weekday: 'long', day: 'numeric', month: 'long' })}. ${what}`}
                    className={`cal-day ${d.startsWith(prefix) ? '' : 'is-out'} ${d === today ? 'is-today' : ''} ${d === selected ? 'is-sel' : ''}`}
                    onClick={() => setSelected(d)}>
                    <span className="tabular">{Number(d.slice(8))}</span>
                    <span className="cal-marks">
                      {past?.map((s) => <i key={s.id} className="is-done" style={{ '--d': dayColor(routine, s.routineDayId) } as React.CSSProperties} />)}
                      {!past && next && <i style={{ '--d': dayColor(routine, next.id) } as React.CSSProperties} />}
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
          <ul className="cal-legend tiny muted">
            {routine.map((d) => <li key={d.id}><i className="is-done" style={{ '--d': dayColor(routine, d.id) } as React.CSSProperties} />{loc(d.name)}</li>)}
            <li><i style={{ '--d': 'var(--muted)' } as React.CSSProperties} />{t('plan.planned')}</li>
          </ul>
        </section>

        <div className="plan-side">
          <section className="card" aria-labelledby="sel-title">
            <div>
              <p className="eyebrow">{selected === today ? t('plan.today') : done ? t('plan.done') : plan ? t('plan.planned') : t('plan.rest')}</p>
              <h2 id="sel-title" className="h2 cap">{date(selected, { weekday: 'long', day: 'numeric', month: 'long' })}</h2>
            </div>
            {done?.map((s) => <DoneSession key={s.id} session={s} name={dayName(s.routineDayId)} onDeleted={reload} />)}
            {!done && plan && <PlannedDay day={plan} color={dayColor(routine, plan.id)} />}
            {!done && !plan && <p className="muted">{selected < today ? t('plan.nothing') : routine.length ? t('plan.restHint') : t('today.noRoutineHint')}</p>}
            {!done && plan && selected === today && <button type="button" className="btn btn-primary" onClick={() => onStart(plan)}>{t('today.start')} · {loc(plan.name)}</button>}
            {!done && selected >= today && routine.length > 0 && (
              <button type="button" className="btn btn-ghost" onClick={() => onChange({ planOverrides: toggleDate(profile, selected) })}>
                {isPlanned(profile, selected) ? t('plan.makeRest') : t('plan.makeTraining')}
              </button>
            )}
            {!done && plan && <p className="muted small">{t('plan.shiftHint')}</p>}
          </section>

          <section className="card" aria-labelledby="wd-title">
            <div>
              <h2 id="wd-title" className="card-title">{t('plan.weekdays')}</h2>
              <p className="muted small">{week.length === profile.daysPerWeek ? t('plan.weekdaysHint') : t('plan.weekdaysMismatch', { picked: week.length, goal: profile.daysPerWeek })}</p>
            </div>
            <div className="wd-row">
              {grid.slice(0, 7).map((d) => {
                const n = isoWeekday(d)
                return (
                  <button key={n} type="button" className={`wd ${week.includes(n) ? 'is-on' : ''}`} aria-pressed={week.includes(n)}
                    aria-label={date(d, { weekday: 'long' })} onClick={() => toggleWeekday(n)}>{date(d, { weekday: 'narrow' })}</button>
                )
              })}
            </div>
          </section>

          <section className="card" aria-labelledby="rt-title">
            <div className="day-head">
              <h2 id="rt-title" className="card-title">{t('plan.routine')}</h2>
              <span className="mode-badge">{t(`mode.${profile.mode ?? 'guided'}.badge`)}</span>
            </div>
            <ol className="rt-list">
              {routine.map((d) => (
                <li key={d.id}>
                  <i style={{ background: dayColor(routine, d.id) }} aria-hidden />
                  <span><b>{loc(d.name)}</b><span className="muted small">{t('plan.exercises', { count: d.slots.length })} · {dayGroups(d.slots.map((s) => s.exerciseId)).map((g) => t(`groups.${g}`)).join(', ')}</span></span>
                </li>
              ))}
            </ol>
            <button type="button" className="btn btn-secondary" onClick={onEditRoutine}>{routine.length === 0 ? t('today.writeRoutine') : profile.mode === 'custom' ? t('today.editRoutine') : t('today.ownRoutine')}</button>
          </section>
        </div>
      </div>
    </main>
  )
}

function PlannedDay({ day, color }: { day: RoutineDay; color: string }) {
  const { t } = useTranslation()
  const mains = [...new Set(day.slots.map((s) => getExercise(s.exerciseId).muscles[0]).filter(Boolean))]
  return (
    <>
      <div className="plan-head">
        <div className="plan-head-text">
          <p className="sel-name" style={{ color }}>{loc(day.name)}</p>
          <p className="muted small">{t('plan.exercises', { count: day.slots.length })}</p>
        </div>
        <span><MuscleMap muscles={mains} mainCount={mains.length} color={color} width={34} /></span>
      </div>
      <ul className="mini-ex">
        {day.slots.map((s, i) => (
          <li key={i}><span className="mini-pic"><Pictogram pattern={getExercise(s.exerciseId).pattern} color={GROUP_COLOR[groupOf(s.exerciseId)]} width={36} /></span>{loc(getExercise(s.exerciseId).name)}</li>
        ))}
      </ul>
    </>
  )
}

/** A past workout with every set, plus the way to remove one logged by mistake. */
function DoneSession({ session, name, onDeleted }: { session: Session; name: string; onDeleted: () => void }) {
  const { t } = useTranslation()
  const [sets, setSets] = useState<SetEntry[] | null>(null)
  const [asking, setAsking] = useState(false)
  const close = useCallback(() => setAsking(false), [])
  useEffect(() => { let on = true; setsForSession(session.id).then((s) => { if (on) setSets(s) }); return () => { on = false } }, [session.id])
  if (!sets) return null
  const minutes = session.endedAt ? Math.max(1, Math.round((Date.parse(session.endedAt) - Date.parse(session.startedAt)) / 60000)) : 0
  const ids = [...new Set(sets.map((s) => s.exerciseId))]
  return (
    <div className="done-session">
      <p className="sel-name">{name}</p>
      <p className="muted small">{fmt(Math.round(volume(sets)))} kg · {t('plan.sets', { count: sets.length })} · {t('summary.minutes', { count: minutes })}</p>
      <ul className="done-list">
        {ids.map((id) => (
          <li key={id}>
            <span>{hasExercise(id) ? loc(getExercise(id).name) : t('plan.removedExercise')}</span>
            <span className="muted small tabular">{sets.filter((s) => s.exerciseId === id).map((s) => (s.weightKg ? `${fmt(s.weightKg)}×${s.reps}` : s.reps)).join(' · ')}</span>
          </li>
        ))}
      </ul>
      <button type="button" className="link-btn link-danger" onClick={() => setAsking(true)}>{t('plan.delete')}</button>
      {asking && (
        <Sheet title={t('plan.deleteTitle')} onClose={close}>
          <p className="muted">{t('plan.deleteBody')}</p>
          <div className="row-2">
            <button type="button" className="btn btn-ghost" onClick={close}>{t('profiles.keep')}</button>
            <button type="button" className="btn btn-danger" onClick={async () => { await discardSession(session.id); setAsking(false); onDeleted() }}>{t('profiles.deleteYes')}</button>
          </div>
        </Sheet>
      )}
    </div>
  )
}
