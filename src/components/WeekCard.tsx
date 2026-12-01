import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { finishedSessions, getDb, setsForSession } from '../db/db'
import { localDate } from '../lib/dates'
import { volume } from '../lib/progression'
import { weekStart, weekStreak } from '../lib/stats'

interface Day { date: string; volume: number; trained: boolean; checkin: boolean }
interface Data { days: Day[]; done: number; streak: number; lastAgo: number | null }

function addDays(iso: string, n: number): string {
  const [y, m, d] = iso.split('-').map(Number)
  return localDate(new Date(y, m - 1, d + n))
}

async function load(daysPerWeek: number): Promise<Data> {
  const sessions = await finishedSessions()
  const habits = await (await getDb()).getAllFromIndex('habits', 'byDate')
  const monday = weekStart(new Date())
  const dates = Array.from({ length: 7 }, (_, i) => addDays(monday, i))
  const week = sessions.filter((s) => localDate(new Date(s.startedAt)) >= monday)
  const vol = new Map<string, number>()
  for (const s of week) {
    const d = localDate(new Date(s.startedAt))
    vol.set(d, (vol.get(d) ?? 0) + volume(await setsForSession(s.id)))
  }
  const checked = new Set(habits.map((h) => h.date))
  const last = sessions.at(-1)
  const lastAgo = last ? Math.round((new Date(localDate()).getTime() - new Date(localDate(new Date(last.startedAt))).getTime()) / 864e5) : null
  return {
    days: dates.map((date) => ({ date, volume: vol.get(date) ?? 0, trained: vol.has(date), checkin: checked.has(date) })),
    done: new Set(week.map((s) => localDate(new Date(s.startedAt)))).size,
    streak: weekStreak(sessions, daysPerWeek),
    lastAgo,
  }
}

/** This week at a glance: a bar per day (training volume), check-in dots and the weekly goal. */
export function WeekCard({ daysPerWeek }: { daysPerWeek: number }) {
  const { t, i18n } = useTranslation()
  const [data, setData] = useState<Data | null>(null)
  useEffect(() => { load(daysPerWeek).then(setData) }, [daysPerWeek])
  if (!data) return <section className="card week-card" aria-busy />

  const today = localDate()
  const max = Math.max(1, ...data.days.map((d) => d.volume))
  const pct = Math.min(1, data.done / daysPerWeek)
  const C = 2 * Math.PI * 26
  const fmtDay = (iso: string, opts: Intl.DateTimeFormatOptions) => new Date(`${iso}T12:00`).toLocaleDateString(i18n.language, opts)

  return (
    <section className="card week-card" aria-labelledby="week-title">
      <div className="week-top">
        <div className="goal-ring" role="img" aria-label={t('week.goalAria', { done: data.done, goal: daysPerWeek })}>
          <svg viewBox="0 0 64 64" aria-hidden>
            <circle cx="32" cy="32" r="26" className="goal-track" />
            <circle cx="32" cy="32" r="26" className="goal-fill" strokeDasharray={C} strokeDashoffset={C * (1 - pct)} />
          </svg>
          <span className="tabular">{data.done}<small>/{daysPerWeek}</small></span>
        </div>
        <div className="week-text">
          <h2 id="week-title" className="card-title">{t('week.title')}</h2>
          <p className="muted small">
            {data.done >= daysPerWeek ? t('week.goalMet') : t('week.left', { count: daysPerWeek - data.done })}
          </p>
        </div>
      </div>

      <ol className="week-days" aria-label={t('week.daysAria')}>
        {data.days.map((d) => (
          <li key={d.date} className={`${d.date === today ? 'is-today' : ''} ${d.date > today ? 'is-future' : ''}`}>
            <span className="sr-only">{fmtDay(d.date, { weekday: 'long' })}: {d.trained ? t('week.trained') : t('week.rest')}{d.checkin ? `, ${t('week.checkin')}` : ''}</span>
            <span className="week-bar" aria-hidden><span className={d.trained ? 'is-on' : ''} style={{ height: d.trained ? `${18 + 82 * (d.volume / max)}%` : undefined }} /></span>
            <span className="week-dot" aria-hidden data-on={d.checkin || undefined} />
            <span className="week-label" aria-hidden>{fmtDay(d.date, { weekday: 'narrow' })}</span>
          </li>
        ))}
      </ol>
      <div className="week-legend muted tiny" aria-hidden>
        <span><i className="lg-bar" />{t('week.legendTrain')}</span>
        <span><i className="lg-dot" />{t('week.checkin')}</span>
      </div>

      <div className="week-stats">
        <div><span className="stat-value tabular">🔥 {data.streak}</span><span className="muted tiny">{t('week.streak', { count: data.streak })}</span></div>
        <div><span className="stat-value tabular">{data.lastAgo === null ? '—' : data.lastAgo === 0 ? t('week.todayShort') : t('week.daysAgo', { count: data.lastAgo })}</span><span className="muted tiny">{t('week.last')}</span></div>
      </div>
    </section>
  )
}
