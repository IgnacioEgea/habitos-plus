import { useTranslation } from 'react-i18next'

interface Props {
  label: string
  value: number
  display: string
  step: number
  min?: number
  max?: number
  onChange: (v: number) => void
  size?: 'md' | 'lg'
}

export function Stepper({ label, value, display, step, min = 0, max = Infinity, onChange, size = 'md' }: Props) {
  const { t } = useTranslation()
  const set = (v: number) => onChange(Math.min(max, Math.max(min, Math.round(v * 100) / 100)))
  return (
    <div className={`stepper stepper-${size}`}>
      <span className="stepper-label">{label}</span>
      <div className="stepper-row">
        <button type="button" className="round-btn" aria-label={t('a11y.decrease', { label: label.toLowerCase() })} onClick={() => set(value - step)} disabled={value <= min}>
          −
        </button>
        <output className="stepper-value" aria-live="polite" aria-label={`${label}: ${display}`}>{display}</output>
        <button type="button" className="round-btn" aria-label={t('a11y.increase', { label: label.toLowerCase() })} onClick={() => set(value + step)} disabled={value >= max}>
          +
        </button>
      </div>
    </div>
  )
}
