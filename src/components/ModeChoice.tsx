import { useTranslation } from 'react-i18next'
import type { RoutineMode } from '../types'

const MODES: { mode: RoutineMode; icon: string }[] = [
  { mode: 'guided', icon: '🧭' },
  { mode: 'custom', icon: '✍️' },
]

/** The two ways to train, explained side by side so the choice is obvious. */
export function ModeChoice({ value, onChange }: { value?: RoutineMode; onChange: (m: RoutineMode) => void }) {
  const { t } = useTranslation()
  return (
    <div className="options" role="radiogroup" aria-label={t('mode.question')}>
      {MODES.map(({ mode, icon }) => {
        const on = value === mode
        const points = t(`mode.${mode}.points`, { returnObjects: true }) as string[]
        return (
          <button key={mode} type="button" role="radio" aria-checked={on} className={`mode-card ${on ? 'is-on' : ''}`} onClick={() => onChange(mode)}>
            <span className="mode-title"><span aria-hidden>{icon}</span>{t(`mode.${mode}.title`)}</span>
            <span className="mode-for">{t(`mode.${mode}.for`)}</span>
            <span className="mode-points">{points.map((p) => <span key={p}>{p}</span>)}</span>
          </button>
        )
      })}
    </div>
  )
}
