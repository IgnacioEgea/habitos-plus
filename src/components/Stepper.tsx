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
  help?: React.ReactNode
}

export function Stepper({ label, value, display, step, min = 0, max = Infinity, onChange, size = 'md', help }: Props) {
  const { t } = useTranslation()
  const set = (v: number) => onChange(Math.min(max, Math.max(min, Math.round(v * 100) / 100)))
  const dec = (
    <button type="button" className="round-btn" aria-label={t('a11y.decrease', { label: label.toLowerCase() })} onClick={() => set(value - step)} disabled={value <= min}>
      −
    </button>
  )
  const inc = (
    <button type="button" className="round-btn" aria-label={t('a11y.increase', { label: label.toLowerCase() })} onClick={() => set(value + step)} disabled={value >= max}>
      +
    </button>
  )
  const out = <output className="stepper-value" aria-live="polite" aria-label={`${label}: ${display}`}>{display}</output>
  return (
    <div className={`stepper stepper-${size}`}>
      <span className="stepper-label with-help">{label}{help}</span>
      {size === 'lg' ? (
        <>
          {out}
          <div className="stepper-buttons">{dec}{inc}</div>
        </>
      ) : (
        <div className="stepper-row">{dec}{out}{inc}</div>
      )}
    </div>
  )
}
