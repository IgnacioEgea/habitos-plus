import { useTranslation } from 'react-i18next'

interface Props {
  label: string
  value: number | undefined
  onChange: (v: number) => void
}

/** 1–5 rating. No default on purpose: an untouched value would bias the data. */
export function Scale({ label, value, onChange }: Props) {
  const { t } = useTranslation()
  return (
    <fieldset className="scale">
      <legend className="stepper-label">{label}</legend>
      <div className="scale-row" role="radiogroup" aria-label={label}>
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={value === n}
            className={`scale-btn ${value === n ? 'is-on' : ''}`}
            onClick={() => onChange(n)}
          >
            {n}
          </button>
        ))}
      </div>
      <div className="scale-ends" aria-hidden>
        <span>{t('habits.scaleLow')}</span>
        <span>{t('habits.scaleHigh')}</span>
      </div>
    </fieldset>
  )
}
