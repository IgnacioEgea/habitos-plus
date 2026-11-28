import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ageFrom } from '../db/profiles'
import { LIMITS, SEXES, invalid, parseNum } from '../lib/personal'
import { fmt } from '../lib/format'
import type { PersonalInfo } from '../types'

interface Props {
  value: PersonalInfo
  onChange: (v: PersonalInfo) => void
}

/** Name, age, height, weight and (optional) sex, used for calorie and goal estimates. */
export function AboutYou({ value, onChange }: Props) {
  const { t } = useTranslation()
  const [age, setAge] = useState(() => String(ageFrom(value.birthYear) ?? ''))
  const [height, setHeight] = useState(() => (value.heightCm ? String(value.heightCm) : ''))
  const [weight, setWeight] = useState(() => (value.weightKg ? fmt(value.weightKg) : ''))
  const sexId = useId()

  return (
    <div className="form">
      <Field label={t('about.name')} value={value.name ?? ''} autoComplete="given-name" maxLength={24}
        onChange={(v) => onChange({ name: v })} />
      <div className="form-row-3">
        <Field label={t('about.age')} unit={t('about.ageUnit')} value={age} inputMode="numeric"
          error={invalid(age, LIMITS.age) ? t('about.range', { min: LIMITS.age[0], max: LIMITS.age[1] }) : undefined}
          onChange={(v) => {
            setAge(v)
            const n = parseNum(v)
            onChange({ birthYear: n !== undefined ? new Date().getFullYear() - Math.round(n) : undefined })
          }} />
        <Field label={t('about.height')} unit="cm" value={height} inputMode="numeric"
          error={invalid(height, LIMITS.height) ? t('about.range', { min: LIMITS.height[0], max: LIMITS.height[1] }) : undefined}
          onChange={(v) => { setHeight(v); onChange({ heightCm: parseNum(v) }) }} />
        <Field label={t('about.weight')} unit="kg" value={weight} inputMode="decimal"
          error={invalid(weight, LIMITS.weight) ? t('about.range', { min: LIMITS.weight[0], max: LIMITS.weight[1] }) : undefined}
          onChange={(v) => { setWeight(v); const n = parseNum(v); onChange({ weightKg: n !== undefined ? Math.round(n * 10) / 10 : undefined }) }} />
      </div>

      <fieldset className="field-set">
        <legend className="field-label" id={sexId}>{t('about.sex')}</legend>
        <p className="muted small">{t('about.sexHint')}</p>
        <div className="chips" role="radiogroup" aria-labelledby={sexId}>
          {SEXES.map((s) => {
            const on = (value.sex ?? 'none') === s
            return (
              <button key={s} type="button" role="radio" aria-checked={on} className={`chip ${on ? 'is-on' : ''}`}
                onClick={() => onChange({ sex: s === 'none' ? undefined : s })}>
                {t(`about.sexes.${s}`)}
              </button>
            )
          })}
        </div>
      </fieldset>
      <p className="muted small">{t('about.privacy')}</p>
    </div>
  )
}

interface FieldProps {
  label: string
  value: string
  onChange: (v: string) => void
  unit?: string
  error?: string
  inputMode?: 'numeric' | 'decimal'
  autoComplete?: string
  maxLength?: number
}

function Field({ label, value, onChange, unit, error, inputMode, autoComplete, maxLength }: FieldProps) {
  const id = useId()
  return (
    <div className="field">
      <label className="field-label" htmlFor={id}>{label}</label>
      <div className={`field-box ${error ? 'is-invalid' : ''}`}>
        <input id={id} type="text" value={value} inputMode={inputMode} autoComplete={autoComplete ?? 'off'} maxLength={maxLength}
          aria-invalid={!!error} aria-describedby={error ? `${id}-err` : undefined}
          onChange={(e) => onChange(e.target.value)} />
        {unit && <span className="field-unit" aria-hidden>{unit}</span>}
      </div>
      {error && <p className="field-error" id={`${id}-err`}>{error}</p>}
    </div>
  )
}
