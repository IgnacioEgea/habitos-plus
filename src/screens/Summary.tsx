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

  useEffect(() => {
    ;(async () => {
      const s = await (await getDb()).get('sessions', sessionId)
      const mine = await setsForSession(sessionId)
      setSession(s)
      setSets(mine)
      setHabitDays(await habitDayCount())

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

  return (
    <main className="screen">
      <header className="topbar"><h1 className="h1">{t('summary.title')}</h1></header>

      <section className="stats">
        <div className="stat"><span className="stat-value tabular">{fmt(Math.round(volume(sets)))} kg</span><span className="muted small with-help">{t('summary.volume')}<HelpTip term="volume" /></span></div>
        <div className="stat"><span className="stat-value tabular">{sets.length}</span><span className="muted small">{t('summary.sets')}</span></div>
        <div className="stat"><span className="stat-value tabular">{t('summary.minutes', { count: minutes })}</span><span className="muted small">{t('summary.duration')}</span></div>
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
        <p>{loc(next.name)} · <span className="muted">{next.slots.map((s) => loc(getExercise(s.exerciseId).name)).join(', ')}</span></p>
      </section>

      <section className="card">
        <h2 className="card-title">{t('summary.insights')}</h2>
        {missing > 0 ? (
          <>
            <div className="meter" role="progressbar" aria-valuemin={0} aria-valuemax={MIN_HABIT_DAYS} aria-valuenow={habitDays}>
              <span style={{ width: `${(habitDays / MIN_HABIT_DAYS) * 100}%` }} />
            </div>
            <p className="muted">{t('summary.needMoreData', { count: missing })}</p>
          </>
        ) : (
          <button type="button" className="btn btn-secondary" onClick={onInsights}>{t('insights.open')} →</button>
        )}
      </section>

      <div className="thumb-zone">
        <button type="button" className="btn btn-primary btn-xl" onClick={onHome}>{t('summary.home')}</button>
      </div>
    </main>
  )
}
