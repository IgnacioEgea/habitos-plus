import { useTranslation } from 'react-i18next'
import { GROUP_COLOR, groupOf } from '../data/groupStyle'
import { GROUPS } from '../data/groups'
import { localDate } from '../lib/dates'
import { volume } from '../lib/progression'
import { weekStart } from '../lib/stats'
import type { HabitDay, Session, SetEntry } from '../types'

const DAY = 864e5
const addDays = (iso: string, n: number) => {
  const [y, m, d] = iso.split('-').map(Number)
  return localDate(new Date(y, m - 1, d + n))
}

/** Sets per muscle group per week, averaged over the last 4 weeks. */
export function MuscleBars({ sessions, sets, weeks = 4 }: { sessions: Session[]; sets: SetEntry[]; weeks?: number }) {
  const { t } = useTranslation()
  const since = Date.now() - weeks * 7 * DAY
  const recent = new Set(sessions.filter((s) => new Date(s.startedAt).getTime() >= since).map((s) => s.id))
  const per = new Map(GROUPS.map((g) => [g, 0]))
  for (const x of sets) if (recent.has(x.sessionId)) { const g = groupOf(x.exerciseId); per.set(g, (per.get(g) ?? 0) + 1) }
  const rows = GROUPS.map((g) => ({ g, v: (per.get(g) ?? 0) / weeks })).sort((a, b) => b.v - a.v)
  const max = Math.max(1, ...rows.map((r) => r.v))
  return (
    <ul className="hbars">
      {rows.map(({ g, v }) => (
        <li key={g}>
          <span className="hbar-label">{t(`groups.${g}`)}</span>
          <span className="hbar-track" aria-hidden><span style={{ width: `${(v / max) * 100}%`, background: GROUP_COLOR[g] }} /></span>
          <span className="hbar-value tabular">{t('progress.setsPerWeek', { value: Math.round(v) })}</span>
        </li>
      ))}
    </ul>
  )
}

/** A square per day for the last 12 weeks: colour strength = that day's volume. */
export function ConsistencyGrid({ sessions, sets, habits, weeks = 12 }: { sessions: Session[]; sets: SetEntry[]; habits: HabitDay[]; weeks?: number }) {
  const { t, i18n } = useTranslation()
  const today = localDate()
  const first = addDays(weekStart(new Date()), -7 * (weeks - 1))
  const bySession = new Map<string, SetEntry[]>()
  for (const x of sets) { const a = bySession.get(x.sessionId) ?? []; a.push(x); bySession.set(x.sessionId, a) }
  const vol = new Map<string, number>()
  for (const s of sessions) { const d = localDate(new Date(s.startedAt)); vol.set(d, (vol.get(d) ?? 0) + volume(bySession.get(s.id) ?? [])) }
  const checked = new Set(habits.map((h) => h.date))
  const max = Math.max(1, ...vol.values())
  const cols = Array.from({ length: weeks }, (_, w) => Array.from({ length: 7 }, (_, d) => addDays(first, w * 7 + d)))
  const trained = cols.flat().filter((d) => vol.has(d)).length
  const dayNames = Array.from({ length: 7 }, (_, d) => new Date(`${addDays(first, d)}T12:00`).toLocaleDateString(i18n.language, { weekday: 'narrow' }))
  return (
    <div className="heat">
      <div className="heat-grid" role="img" aria-label={t('progress.heatAria', { count: trained, weeks })}>
        <div className="heat-days" aria-hidden>{dayNames.map((n, i) => <span key={i}>{i % 2 === 0 ? n : ''}</span>)}</div>
        {cols.map((col, w) => (
          <div key={w} className="heat-col">
            {col.map((d) => {
              const v = vol.get(d)
              const level = v === undefined ? 0 : 1 + Math.min(3, Math.floor((v / max) * 4))
              return <span key={d} className={`heat-cell l${level} ${d > today ? 'is-future' : ''} ${d === today ? 'is-today' : ''}`} data-c={checked.has(d) || undefined} title={d} />
            })}
          </div>
        ))}
      </div>
      <div className="heat-legend muted tiny" aria-hidden>
        <span>{t('progress.less')}</span>
        {[0, 1, 2, 3, 4].map((l) => <span key={l} className={`heat-cell l${l}`} />)}
        <span>{t('progress.more')}</span>
        <span className="heat-cdot" />{t('week.checkin')}
      </div>
    </div>
  )
}

type HabitKey = 'sleepHours' | 'caffeineCups' | 'steps' | 'energy' | 'mood'

/** Last 30 days of each habit: average plus a sparkline. */
export function HabitSparks({ habits }: { habits: HabitDay[] }) {
  const { t } = useTranslation()
  const since = addDays(localDate(), -29)
  const recent = habits.filter((h) => h.date >= since).sort((a, b) => a.date.localeCompare(b.date))
  const items: { k: HabitKey; label: string; unit: (v: number) => string; color: string }[] = [
    { k: 'sleepHours', label: t('habits.sleep'), unit: (v) => `${v.toFixed(1)} h`, color: '#7cc8ff' },
    { k: 'energy', label: t('habits.energy'), unit: (v) => `${v.toFixed(1)}/5`, color: '#c8f560' },
    { k: 'mood', label: t('habits.mood'), unit: (v) => `${v.toFixed(1)}/5`, color: '#ffd166' },
    { k: 'caffeineCups', label: t('habits.caffeine'), unit: (v) => t('progress.cupsDay', { value: v.toFixed(1) }), color: '#ff8a65' },
    { k: 'steps', label: t('progress.steps'), unit: (v) => t('habits.stepsUnit', { value: (v / 1000).toFixed(1) }), color: '#b39dff' },
  ]
  if (recent.length < 2) return <p className="muted">{t('progress.habitsEmpty')}</p>
  return (
    <ul className="sparks">
      {items.map(({ k, label, unit, color }) => {
        const pts = recent.map((h) => h[k]).filter((v): v is number => typeof v === 'number')
        if (pts.length < 2) return null
        const avg = pts.reduce((a, b) => a + b, 0) / pts.length
        const lo = Math.min(...pts), hi = Math.max(...pts), span = hi - lo || 1
        const path = pts.map((v, i) => `${i === 0 ? 'M' : 'L'}${(i / (pts.length - 1)) * 100},${28 - ((v - lo) / span) * 24}`).join(' ')
        return (
          <li key={k}>
            <span className="muted small">{label}</span>
            <span className="stat-value tabular">{unit(avg)}</span>
            <svg viewBox="0 0 100 32" preserveAspectRatio="none" aria-hidden className="spark"><path d={path} stroke={color} /></svg>
          </li>
        )
      })}
    </ul>
  )
}
