import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { getExercise, nextRoutineDay } from '../data/catalog'
import { allSetsForExercise, finishedSessions, getDb, habitDayCount, setsForSession } from '../db/db'
import { loc } from '../i18n'
import { estimated1RM, volume } from '../lib/progression'
import type { RoutineDay, Session, SetEntry } from '../types'
import { fmt } from '../lib/format'
import { HelpTip } from '../components/HelpTip'
import { MIN_HABIT_DAYS } from '../lib/insights'
import { GROUP_COLOR, dayGroups, groupOf } from '../data/groupStyle'


interface Props {
  sessionId: string
  routine: RoutineDay[]
  onHome: () => void
  onInsights: () => void
}

interface Pr {
  exerciseId: string
  e1rm: number
}

export function Summary({ sessionId, routine, onHome, onInsights }: Props) {
  const { t } = useTranslation()
  const [session, setSession] = useState<Session>()
  const [sets, setSets] = useState<SetEntry[]>([])
  const [prs, setPrs] = useState<Pr[]>([])
  const [habitDays, setHabitDays] = useState(0)
  const [prevVolume, setPrevVolume] = useState<number | null>(null)

  useEffect(() => {
    ;(async () => {
      const s = await (await getDb()).get('sessions', sessionId)
      const mine = await setsForSession(sessionId)
      setSession(s)
      setSets(mine)
      setHabitDays(await habitDayCount())
      // Same routine day, last time: lets the summary say how this one compares.
      const prev = (await finishedSessions()).filter((x) => x.id !== sessionId && x.routineDayId === s?.routineDayId && x.startedAt < (s?.startedAt ?? '')).at(-1)
      setPrevVolume(prev ? volume(await setsForSession(prev.id)) : null)

      // A PR only counts against earlier history: a first-ever lift isn't a "record".
      const earlier = new Set((await finishedSessions()).filter((x) => x.id !== sessionId).map((x) => x.id))
      const found: Pr[] = []
      for (const id of new Set(mine.map((x) => x.exerciseId))) {
        const best = Math.max(0, ...mine.filter((x) => x.exerciseId === id).map((x) => estimated1RM(x.weightKg, x.reps)))
        const past = (await allSetsForExercise(id)).filter((x) => earlier.has(x.sessionId))
        if (past.length === 0 || best === 0) continue
        const pastBest = Math.max(0, ...past.map((x) => estimated1RM(x.weightKg, x.reps)))
        if (best > pastBest) found.push({ exerciseId: id, e1rm: best })
      }
      setPrs(found)
    })()
  }, [sessionId])

  if (!session) return <main className="screen" aria-busy />

  const minutes = session.endedAt
    ? Math.max(1, Math.round((Date.parse(session.endedAt) - Date.parse(session.startedAt)) / 60000))
    : 0
  const next = nextRoutineDay(routine, session.routineDayId)
  const missing = Math.max(0, MIN_HABIT_DAYS - habitDays)
  const total = volume(sets)
  const delta = prevVolume ? ((total - prevVolume) / prevVolume) * 100 : null
  const byEx = [...new Set(sets.map((x) => x.exerciseId))].map((id) => ({ id, v: volume(sets.filter((x) => x.exerciseId === id)) }))
  const maxEx = Math.max(1, ...byEx.map((x) => x.v))

  return (
    <main className="screen screen-wide summary">
      <header className="summary-hero">
        <span className="summary-check" aria-hidden>✓</span>
        <div>
          <h1 className="h1">{t('summary.title')}</h1>
          {routine.find((d) => d.id === session.routineDayId) && <p className="muted">{loc(routine.find((d) => d.id === session.routineDayId)!.name)}</p>}
        </div>
      </header>

      <section className="stats">
        <div className="stat"><span className="stat-value tabular">{fmt(Math.round(volume(sets)))} kg</span><span className="muted small with-help">{t('summary.volume')}<HelpTip term="volume" /></span></div>
        <div className="stat"><span className="stat-value tabular">{sets.length}</span><span className="muted small">{t('summary.sets')}</span></div>
        <div className="stat"><span className="stat-value tabular">{t('summary.minutes', { count: minutes })}</span><span className="muted small">{t('summary.duration')}</span></div>
      </section>

      {delta !== null && (
        <p className={`delta ${delta >= 0 ? 'is-up' : 'is-down'}`}>
          {delta >= 0 ? '▲' : '▼'} {t('summary.delta', { value: `${delta >= 0 ? '+' : ''}${fmt(Math.round(delta))}` })}
        </p>
      )}

      <div className="summary-grid">
      <section className="card">
        <h2 className="card-title">{t('summary.byExercise')}</h2>
        <ul className="hbars">
          {byEx.map(({ id, v }) => (
            <li key={id}>
              <span className="hbar-label hbar-label-wide">{loc(getExercise(id).name)}</span>
              <span className="hbar-track" aria-hidden><span style={{ width: `${(v / maxEx) * 100}%`, background: GROUP_COLOR[groupOf(id)] }} /></span>
              <span className="hbar-value tabular">{fmt(Math.round(v))} kg</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="card">
        <h2 className="card-title with-help">{t('summary.prs')}<HelpTip term="record" /></h2>
        {prs.length === 0 ? (
          <p className="muted">{t('summary.noPrs')}</p>
        ) : (
          <ul className="plain-list">
            {prs.map((p) => (
              <li key={p.exerciseId}>
                <span>🏆 {loc(getExercise(p.exerciseId).name)}</span>
                <span className="muted tabular">{t('summary.prLine', { value: fmt(Math.round(p.e1rm * 10) / 10) })}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="card">
        <h2 className="card-title">{t('summary.next')}</h2>
        <p className="plan-title">{loc(next.name)}</p>
        <ul className="group-tags">
          {dayGroups(next.slots.map((x) => x.exerciseId)).map((g) => <li key={g}><i style={{ background: GROUP_COLOR[g] }} aria-hidden />{t(`groups.${g}`)}</li>)}
        </ul>
        <p className="muted small">{next.slots.map((x) => loc(getExercise(x.exerciseId).name)).join(' · ')}</p>
      </section>

      <section className="card">
        <h2 className="card-title">{t('summary.insights')}</h2>
        {missing > 0 ? (
          <>
            <div className="meter" role="progressbar" aria-label={t('summary.insights')} aria-valuemin={0} aria-valuemax={MIN_HABIT_DAYS} aria-valuenow={habitDays}>
              <span style={{ width: `${(habitDays / MIN_HABIT_DAYS) * 100}%` }} />
            </div>
            <p className="muted">{t('summary.needMoreData', { count: missing })}</p>
          </>
        ) : (
          <button type="button" className="btn btn-secondary" onClick={onInsights}>{t('insights.open')} →</button>
        )}
      </section>
      </div>

      <div className="thumb-zone">
        <button type="button" className="btn btn-primary btn-xl" onClick={onHome}>{t('summary.home')}</button>
      </div>
    </main>
  )
}
