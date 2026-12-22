import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { getExercise } from '../data/catalog'
import { finishedSessions, getDb } from '../db/db'
import { currentLocale, loc } from '../i18n'
import { fmt } from '../lib/format'
import { bestLifts, dayStreak, e1rmSeries, trackedExercises, weekStreak, weeklyVolume } from '../lib/stats'
import type { HabitDay, Profile, Session, SetEntry } from '../types'
import { ColumnChart, LineChart } from '../components/charts'
import { ConsistencyGrid, HabitSparks, MuscleBars } from '../components/progressCharts'
import { Goals } from '../components/Goals'
import { HelpTip, type Term } from '../components/HelpTip'

const shortDate = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString(currentLocale(), { day: 'numeric', month: 'short' })
}
const r1 = (n: number) => fmt(Math.round(n * 10) / 10)

export function Dashboard({ profile, onChange, onInsights }: { profile: Profile; onChange: (values: Partial<Profile>) => Promise<void>; onInsights: () => void }) {
  const { t } = useTranslation()
  const [data, setData] = useState<{ sessions: Session[]; sets: SetEntry[]; habits: HabitDay[] } | null>(null)

  useEffect(() => {
    ;(async () => {
      const db = await getDb()
      const sessions = await finishedSessions()
      const ids = new Set(sessions.map((s) => s.id))
      const sets = (await db.getAll('sets')).filter((x) => ids.has(x.sessionId))
      setData({ sessions, sets, habits: await db.getAll('habits') })
    })()
  }, [])

  if (!data) return <main className="screen" aria-busy />

  return (
    <main className="screen screen-wide cols">
      <header className="page-head">
        <h1 className="h1">{t('dashboard.title')}</h1>
      </header>
      <Goals profile={profile} sessions={data.sessions} sets={data.sets} onChange={onChange} />
      {data.sessions.length === 0 ? (
        <section className="card"><p className="muted">{t('dashboard.empty')}</p></section>
      ) : (
        <Content {...data} profile={profile} onInsights={onInsights} />
      )}
      <div style={{ height: 24 }} />
    </main>
  )
}

function Content({ sessions, sets, habits, profile, onInsights }: { sessions: Session[]; sets: SetEntry[]; habits: HabitDay[]; profile: Profile; onInsights: () => void }) {
  const { t } = useTranslation()
  const weeks = useMemo(() => weeklyVolume(sessions, sets), [sessions, sets])
  const tracked = useMemo(() => trackedExercises(sets), [sets])
  const best = useMemo(() => bestLifts(sessions, sets), [sessions, sets])
  const [exId, setExId] = useState(tracked[0])
  const series = useMemo(() => (exId ? e1rmSeries(exId, sessions, sets) : []), [exId, sessions, sets])
  // Default to the last complete week: the current one is still filling up.
  const [weekSel, setWeekSel] = useState(weeks.length - 2)
  const [pointSel, setPointSel] = useState<number | null>(null)
  const sel = pointSel ?? series.length - 1
  const [tables, setTables] = useState({ volume: false, strength: false })

  const monthAgo = new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10)
  const recentPrs = tracked.concat(best.map((b) => b.exerciseId).filter((id) => !tracked.includes(id)))
    .flatMap((id) => e1rmSeries(id, sessions, sets)).filter((p) => p.isPr && p.date >= monthAgo).length

  const w = weeks[weekSel]
  const p = series[sel]

  return (
    <>
      <section className="tiles">
        <Tile help="streak" label={t('dashboard.weekStreak')} value={t('dashboard.weekStreakUnit', { count: weekStreak(sessions, profile.daysPerWeek) })} hint={t('dashboard.weekStreakHint', { days: profile.daysPerWeek })} />
        <Tile help="checkin" label={t('dashboard.dayStreak')} value={t('dashboard.dayStreakUnit', { count: dayStreak(habits.map((h) => h.date)) })} hint={t('dashboard.dayStreakHint')} />
        <Tile label={t('dashboard.sessions')} value={String(sessions.length)} hint={t('dashboard.sessionsHint')} />
        <Tile help="record" label={t('dashboard.prs')} value={String(recentPrs)} hint={t('dashboard.prsHint')} />
      </section>

      <section className="card">
        <div>
          <h2 className="card-title with-help">{t('dashboard.volume')}<HelpTip term="volume" /></h2>
          <p className="muted small">{t('dashboard.volumeSub')}</p>
        </div>
        <p className="readout tabular" aria-live="polite">
          {t('dashboard.volumeReadout', { date: shortDate(w.weekStart), value: fmt(Math.round(w.volume)), count: w.sessions })}
          {w.partial && <span className="muted"> · {t('dashboard.inProgress')}</span>}
        </p>
        <ColumnChart
          ariaLabel={`${t('dashboard.volume')}. ${t('a11y.chartKeys')}`}
          data={weeks.map((x) => ({ label: shortDate(x.weekStart).split(' ')[0], value: x.volume, muted: x.partial }))}
          selected={weekSel}
          onSelect={setWeekSel}
        />
        <TableToggle open={tables.volume} onToggle={() => setTables({ ...tables, volume: !tables.volume })} />
        {tables.volume && (
          <table className="data-table">
            <thead><tr><th>{t('dashboard.colWeek')}</th><th>{t('dashboard.colVolume')}</th><th>{t('dashboard.colSessions')}</th></tr></thead>
            <tbody>{weeks.map((x) => <tr key={x.weekStart}><td>{shortDate(x.weekStart)}</td><td>{fmt(Math.round(x.volume))}</td><td>{x.sessions}</td></tr>)}</tbody>
          </table>
        )}
      </section>

      <section className="card">
        <div>
          <h2 className="card-title with-help">{t('dashboard.strength')}<HelpTip term="oneRm" /></h2>
          <p className="muted small">{t('dashboard.strengthSub')}</p>
        </div>
        {tracked.length === 0 ? (
          <p className="muted">{t('dashboard.strengthEmpty')}</p>
        ) : (
          <>
            <div className="chips chips-scroll">
              {tracked.map((id) => (
                <button key={id} type="button" aria-pressed={id === exId} className={`chip chip-sm ${id === exId ? 'is-on' : ''}`}
                  onClick={() => { setExId(id); setPointSel(null) }}>
                  {loc(getExercise(id).name)}
                </button>
              ))}
            </div>
            {p && (
              <p className="readout tabular" aria-live="polite">
                {t('dashboard.strengthReadout', { date: shortDate(p.date), value: r1(p.e1rm), weight: fmt(p.weightKg), reps: p.reps })}
                {p.isPr && <span className="badge">🏆 {t('dashboard.pr')}</span>}
              </p>
            )}
            <LineChart
              ariaLabel={`${t('dashboard.strength')}: ${loc(getExercise(exId).name)}. ${t('a11y.chartKeys')}`}
              data={series.map((x) => ({ label: shortDate(x.date), value: x.e1rm, mark: x.isPr }))}
              selected={sel}
              onSelect={setPointSel}
            />
            <p className="muted tiny"><svg width="10" height="10" aria-hidden><circle cx="5" cy="5" r="3.5" className="key-pr" /></svg> {t('dashboard.prKey')}</p>
            <TableToggle open={tables.strength} onToggle={() => setTables({ ...tables, strength: !tables.strength })} />
            {tables.strength && (
              <table className="data-table">
                <thead><tr><th>{t('dashboard.colDate')}</th><th>{t('dashboard.colSet')}</th><th>{t('dashboard.colE1rm')}</th></tr></thead>
                <tbody>{series.map((x) => <tr key={x.date}><td>{shortDate(x.date)}</td><td>{fmt(x.weightKg)} × {x.reps}</td><td>{r1(x.e1rm)}{x.isPr ? ' 🏆' : ''}</td></tr>)}</tbody>
              </table>
            )}
          </>
        )}
      </section>

      <section className="card">
        <div>
          <h2 className="card-title">{t('progress.musclesTitle')}</h2>
          <p className="muted small">{t('progress.musclesSub')}</p>
        </div>
        <MuscleBars sessions={sessions} sets={sets} />
      </section>

      <section className="card">
        <div>
          <h2 className="card-title">{t('progress.heatTitle')}</h2>
          <p className="muted small">{t('progress.heatSub')}</p>
        </div>
        <ConsistencyGrid sessions={sessions} sets={sets} habits={habits} />
      </section>

      <section className="card card-span">
        <div>
          <h2 className="card-title">{t('progress.habitsTitle')}</h2>
          <p className="muted small">{t('progress.habitsSub')}</p>
        </div>
        <HabitSparks habits={habits} />
      </section>

      <section className="card card-hero insights-teaser">
        <div>
          <h2 className="card-title">{t('insights.title')}</h2>
          <p className="muted small">{t('progress.insightsTeaser')}</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={onInsights}>{t('insights.open')} →</button>
      </section>

      {best.length > 0 && (
        <section className="card">
          <h2 className="card-title">{t('dashboard.best')}</h2>
          <ul className="plain-list">
            {best.slice(0, 8).map((b) => (
              <li key={b.exerciseId} className="best-row">
                <span>{loc(getExercise(b.exerciseId).name)}</span>
                <span className="muted small tabular">{t('dashboard.bestLine', { weight: fmt(b.weightKg), reps: b.reps, e1rm: r1(b.e1rm) })} · {shortDate(b.date)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  )
}

function Tile({ label, value, hint, help }: { label: string; value: string; hint: string; help?: Term }) {
  return (
    <div className="stat">
      <span className="muted small with-help">{label}{help && <HelpTip term={help} />}</span>
      <span className="stat-value tabular">{value}</span>
      <span className="muted tiny">{hint}</span>
    </div>
  )
}

function TableToggle({ open, onToggle }: { open: boolean; onToggle: () => void }) {
  const { t } = useTranslation()
  return (
    <button type="button" className="link-btn" aria-expanded={open} onClick={onToggle}>
      {open ? t('dashboard.hideTable') : t('dashboard.showTable')}
    </button>
  )
}
