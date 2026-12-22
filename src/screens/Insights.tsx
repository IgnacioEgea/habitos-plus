import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { finishedSessions, getDb } from '../db/db'
import type { Session, SetEntry } from '../types'
import { fmt } from '../lib/format'
import { analyse, MIN_HABIT_DAYS, MIN_LINKED_SESSIONS, type HabitEffect, type InsightsResult } from '../lib/insights'
import { ForestPlot } from '../components/ForestPlot'
import { Periods } from '../components/Periods'
import { HelpTip } from '../components/HelpTip'

const pct = (x: number) => fmt(Math.round(x * 1000) / 10)

export function Insights({ onBack }: { onBack: () => void }) {
  const { t } = useTranslation()
  const [res, setRes] = useState<InsightsResult | null>(null)
  const [log, setLog] = useState<{ sessions: Session[]; sets: SetEntry[] } | null>(null)

  useEffect(() => {
    ;(async () => {
      const db = await getDb()
      const sessions = await finishedSessions()
      const sets = await db.getAll('sets')
      setRes(analyse(sessions, sets, await db.getAll('habits')))
      setLog({ sessions, sets })
    })()
  }, [])

  if (!res) return <main className="screen" aria-busy />

  const shown = res.effects.filter((e) => e.verdict !== 'too-few')
  const domain: [number, number] = [
    Math.min(0, ...shown.map((e) => e.low * 100)),
    Math.max(0, ...shown.map((e) => e.high * 100)),
  ]

  return (
    <main className="screen screen-wide">
      <header className="topbar">
        <button type="button" className="btn btn-ghost btn-sm" onClick={onBack}>← {t('settings.back')}</button>
        <span />
      </header>
      <div>
        <h1 className="h1">{t('insights.title')}</h1>
        <p className="muted small" style={{ marginTop: 8 }}>{t('insights.intro')}</p>
      </div>

      {!res.ready ? (
        <section className="card">
          <p>{t('insights.notReady')}</p>
          <div className="meter" role="progressbar" aria-valuemin={0} aria-valuemax={100}
            aria-valuenow={Math.round(progress(res) * 100)}>
            <span style={{ width: `${progress(res) * 100}%` }} />
          </div>
          <p className="muted small tabular">{t('insights.progress', { days: Math.min(res.habitDays, MIN_HABIT_DAYS), sessions: Math.min(res.linkedSessions, MIN_LINKED_SESSIONS) })}</p>
          <ul className="plain-list small">
            {res.missingDays > 0 && <li>• {t('insights.needDays', { count: res.missingDays })}</li>}
            {res.missingSessions > 0 && <li>• {t('insights.needSessions', { count: res.missingSessions })}</li>}
          </ul>
        </section>
      ) : (
        <section className="card effects">
          {res.effects.map((e) => <EffectRow key={e.key} e={e} domain={domain} />)}
          <p className="muted small with-help">{t('glossary.terms.ci.title')}<HelpTip term="ci" /></p>
        </section>
      )}

      {log && <Periods {...log} />}

      <section className="card">
        <h2 className="card-title">{t('insights.howTitle')}</h2>
        <ul className="how-list">
          <li>{t('insights.how1')}</li>
          <li>{t('insights.how2')}</li>
          <li>{t('insights.how3')}</li>
          <li>{t('insights.how4')}</li>
        </ul>
      </section>
      <p className="disclaimer">{t('settings.disclaimer')}</p>
    </main>
  )
}

function progress(r: InsightsResult) {
  return (Math.min(1, r.habitDays / MIN_HABIT_DAYS) + Math.min(1, r.linkedSessions / MIN_LINKED_SESSIONS)) / 2
}

function EffectRow({ e, domain }: { e: HabitEffect; domain: [number, number] }) {
  const { t } = useTranslation()
  const yes = t(`insights.habit.${e.key}.yes`)
  const no = t(`insights.habit.${e.key}.no`)
  const headline =
    e.verdict === 'positive' ? t('insights.positive', { diff: pct(e.diff) })
    : e.verdict === 'negative' ? t('insights.negative', { diff: pct(-e.diff) })
    : e.verdict === 'unclear' ? t('insights.unclear')
    : t('insights.tooFew')
  const strong = e.verdict === 'positive' || e.verdict === 'negative'
  return (
    <div className="effect">
      <p className="effect-title">{yes} <span className="muted">{t('insights.vs', { no })}</span></p>
      <p className={`effect-verdict ${strong ? 'is-strong' : ''}`}><span aria-hidden>{strong ? '● ' : '○ '}</span>{headline}</p>
      {e.verdict === 'too-few' ? (
        <p className="muted small">{t('insights.tooFewDetail', { yes: e.nYes, no: e.nNo })}</p>
      ) : (
        <>
          <ForestPlot ariaLabel={`${yes}: ${headline}`} domain={domain}
            rows={[{ id: e.key, diff: e.diff, low: e.low, high: e.high, strong }]} />
          <p className="muted small tabular">
            {t('insights.ci', { low: pct(e.low), high: pct(e.high) })} · {t('insights.n', { yes: e.nYes, no: e.nNo })}
          </p>
        </>
      )}
    </div>
  )
}
