import { useTranslation } from 'react-i18next'
import { LOCALES, currentLocale } from '../i18n'
import { enterDemo } from '../lib/demoMode'
import { track } from '../lib/usage'
import { MuscleMap, Pictogram } from '../components/illustrations'
import { fmt } from '../lib/format'

/** Numbers recovered from the seeded demo; see src/lib/insights.test.ts. */
const EXAMPLE = { diff: 2.7, low: 1.3, high: 4.1 }

/** First screen for someone new: what the app does, then start or look around. */
export function Welcome({ onStart }: { onStart: () => void }) {
  const { t, i18n } = useTranslation()
  // Scale of the little interval chart: −2 % … +6 %.
  const x = (v: number) => `${((v + 2) / 8) * 100}%`
  const signed = (v: number) => `${v > 0 ? '+' : ''}${fmt(v)} %`

  return (
    <main className="welcome">
      <header className="welcome-top">
        <p className="nav-brand welcome-brand">Hábitos<span>+</span></p>
        <div className="lang-switch">
          {LOCALES.map((l) => (
            <button key={l} type="button" aria-pressed={currentLocale() === l} aria-label={l === 'es' ? 'Español' : 'English'}
              onClick={() => { track('lang', l); void i18n.changeLanguage(l) }}>{l.toUpperCase()}</button>
          ))}
        </div>
      </header>

      <div className="welcome-hero">
        <div className="welcome-copy">
          <h1 className="welcome-title" tabIndex={-1}>{t('welcome.title')}</h1>
          <p className="welcome-sub">{t('welcome.subtitle')}</p>
          <div className="welcome-cta">
            <button type="button" className="btn btn-primary btn-xl" onClick={() => { track('welcome_start'); onStart() }}>{t('welcome.start')}</button>
            <button type="button" className="btn btn-ghost" onClick={enterDemo}>{t('welcome.demo')}</button>
          </div>
          <p className="muted small">{t('welcome.trust')}</p>
        </div>

        <div className="welcome-art" role="img" aria-label={t('welcome.artAria', { diff: fmt(EXAMPLE.diff), low: fmt(EXAMPLE.low), high: fmt(EXAMPLE.high) })}>
          <div className="w-card w-train" aria-hidden>
            <Pictogram pattern="squat" color="var(--c-train)" width={150} />
            <MuscleMap muscles={['quads', 'glutes', 'hamstrings']} color="var(--c-train)" width={48} />
          </div>
          <div className="w-card w-insight" aria-hidden>
            <p className="small muted">{t('insights.habit.sleep.yes')}</p>
            <p className="w-big">{t('insights.positive', { diff: fmt(EXAMPLE.diff) })}</p>
            <div className="w-ci">
              <i className="w-zero" style={{ left: x(0) }} />
              <i className="w-line" style={{ left: x(EXAMPLE.low), right: `calc(100% - ${x(EXAMPLE.high)})` }} />
              <i className="w-dot" style={{ left: x(EXAMPLE.diff) }} />
            </div>
            <div className="w-axis tiny muted tabular"><span style={{ left: x(0) }}>0 %</span><span style={{ left: x(EXAMPLE.low) }}>{signed(EXAMPLE.low)}</span><span style={{ left: x(EXAMPLE.high) }}>{signed(EXAMPLE.high)}</span></div>
            <p className="tiny muted">{t('welcome.example')}</p>
          </div>
        </div>
      </div>

      <ol className="welcome-steps">
        {(['train', 'habits', 'insight'] as const).map((k) => (
          <li key={k}>
            <h2 className="card-title">{t(`welcome.steps.${k}.title`)}</h2>
            <p className="muted">{t(`welcome.steps.${k}.body`)}</p>
          </li>
        ))}
      </ol>
      <p className="disclaimer">{t('settings.disclaimer')}</p>
    </main>
  )
}
