import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { allFood, allIntake } from '../db/db'
import { currentLocale } from '../i18n'
import { fmt } from '../lib/format'
import { MIN_SESSIONS, MIN_WEEKS, SUPPLEMENTS, comparePeriods, type PeriodResult } from '../lib/periods'
import { weekStart } from '../lib/stats'
import type { Session, SetEntry } from '../types'
import { ForestPlot } from './ForestPlot'

const pct = (x: number) => fmt(Math.round(x * 1000) / 10)
const month = (iso: string) => new Date(`${iso}T12:00`).toLocaleDateString(currentLocale(), { day: 'numeric', month: 'short' })

/** Performance in the weeks with steady creatine or shakes against the weeks without. */
export function Periods({ sessions, sets }: { sessions: Session[]; sets: SetEntry[] }) {
  const { t } = useTranslation()
  const [rows, setRows] = useState<PeriodResult[] | null>(null)
  useEffect(() => {
    ;(async () => {
      const [intake, food] = await Promise.all([allIntake(), allFood()])
      setRows(SUPPLEMENTS.map((s) => comparePeriods(s, sessions, sets, intake, food, weekStart)))
    })()
  }, [sessions, sets])
  if (!rows) return null
  return (
    <section className="card effects" aria-labelledby="periods-title">
      <div>
        <h2 id="periods-title" className="card-title">{t('periods.title')}</h2>
        <p className="muted small">{t('periods.intro')}</p>
      </div>
      <p className="strip-key muted tiny" aria-hidden>
        <span><i className="is-with" />{t('periods.with')}</span><span><i className="is-without" />{t('periods.without')}</span><span><i />{t('periods.between')}</span>
      </p>
      {rows.map((r) => <Row key={r.what} r={r} />)}
      <details className="more">
        <summary>{t('periods.howTitle')}</summary>
        <ul className="how-list">
          <li>{t('periods.how1')}</li>
          <li>{t('periods.how2')}</li>
          <li>{t('periods.how3')}</li>
          <li>{t('periods.how4')}</li>
        </ul>
      </details>
    </section>
  )
}

function Row({ r }: { r: PeriodResult }) {
  const { t } = useTranslation()
  const name = t(`periods.${r.what}`)
  const c = r.comparison
  const strong = r.verdict === 'positive' || r.verdict === 'negative'
  const headline = r.verdict === 'too-few' ? t('periods.tooFew')
    : r.verdict === 'unclear' ? t('insights.unclear')
      : t(`periods.${r.verdict}`, { diff: pct(Math.abs(c!.diff)) })
  const n = (s: 'with' | 'without') => r.weeks.filter((w) => w.state === s).length
  return (
    <div className="effect">
      <p className="effect-title">{name}</p>
      <p className={`effect-verdict ${strong ? 'is-strong' : ''}`}><span aria-hidden>{strong ? '● ' : '○ '}</span>{headline}</p>
      <div className="strip" role="img" aria-label={t('periods.stripAria', { with: n('with'), without: n('without'), total: r.weeks.length })}>
        {r.weeks.map((w) => <i key={w.start} className={w.state ? `is-${w.state}` : ''} title={month(w.start)} />)}
      </div>
      <div className="strip-ends muted tiny" aria-hidden><span>{month(r.weeks[0].start)}</span><span>{t('week.todayShort')}</span></div>
      {c ? (
        <>
          <ForestPlot ariaLabel={`${name}: ${headline}`} rows={[{ id: r.what, diff: c.diff, low: c.low, high: c.high, strong }]} />
          <p className="muted small tabular">{t('insights.ci', { low: pct(c.low), high: pct(c.high) })} · {t('insights.n', { yes: r.with, no: r.without })}</p>
          {r.verdict === 'unclear' && <p className="muted small">{t('periods.power', { value: fmt(Math.round(((c.high - c.low) / 2) * 100)) })}</p>}
        </>
      ) : (
        <p className="muted small">{t('periods.need', { sessions: MIN_SESSIONS, weeks: MIN_WEEKS, with: r.with, without: r.without })}</p>
      )}
    </div>
  )
}
