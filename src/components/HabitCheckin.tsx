import { useEffect, useState } from 'react'
import { track } from '../lib/usage'
import { useTranslation } from 'react-i18next'
import { getDb, getHabitDay, saveHabitDay } from '../db/db'
import type { HabitDay } from '../types'
import { fmt } from '../lib/format'
import { Stepper } from './Stepper'
import { Scale } from './Scale'
import { HelpTip } from './HelpTip'

type Values = Pick<HabitDay, 'sleepHours' | 'caffeineCups' | 'steps' | 'mood' | 'energy'>

export function HabitCheckin() {
  const { t } = useTranslation()
  const [today, setToday] = useState<HabitDay | undefined>()
  const [editing, setEditing] = useState(false)
  const [v, setV] = useState<Values>({ sleepHours: 7, caffeineCups: 1, steps: 6000 })
  const [loaded, setLoaded] = useState(false)

  useEffect(() => {
    ;(async () => {
      const day = await getHabitDay()
      if (day) {
        setToday(day)
        setV(day)
      } else {
        // Pre-fill the quantities from the last check-in (they change slowly);
        // mood and energy stay empty so they're always a fresh answer.
        const all = await (await getDb()).getAllFromIndex('habits', 'byDate')
        const last = all.at(-1)
        if (last) setV({ sleepHours: last.sleepHours, caffeineCups: last.caffeineCups, steps: last.steps })
        setEditing(true)
      }
      setLoaded(true)
    })()
  }, [])

  if (!loaded) return <section className="card" aria-busy />

  if (today && !editing) {
    return (
      <section className="card card-done">
        <div>
          <h2 className="card-title">✓ {t('habits.saved')}</h2>
          <p className="muted">
            {t('habits.sleepUnit', { value: fmt(today.sleepHours ?? 0) })} · {t('habits.caffeineUnit', { count: today.caffeineCups })} ·{' '}
            {t('habits.mood')} {today.mood}/5 · {t('habits.energy')} {today.energy}/5
          </p>
        </div>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditing(true)}>
          {t('habits.edit')}
        </button>
      </section>
    )
  }

  const canSave = v.mood !== undefined && v.energy !== undefined
  const save = async () => {
    const saved = await saveHabitDay(v)
    track('checkin')
    setToday(saved)
    setEditing(false)
  }

  return (
    <section className="card">
      <h2 className="card-title with-help">{t('habits.title')}<HelpTip term="checkin" /></h2>
      <p className="muted small">{t('habits.subtitle')}</p>
              <Stepper label={t('habits.sleep')} value={v.sleepHours ?? 7} step={0.5} max={14}
          display={t('habits.sleepUnit', { value: fmt(v.sleepHours ?? 7) })} onChange={(x) => setV({ ...v, sleepHours: x })} />
        <Stepper label={t('habits.caffeine')} value={v.caffeineCups ?? 0} step={1} max={10}
          display={t('habits.caffeineUnit', { count: v.caffeineCups ?? 0 })} onChange={(x) => setV({ ...v, caffeineCups: x })} />
      <Stepper label={t('habits.steps')} value={v.steps ?? 0} step={1000} max={40000}
        display={t('habits.stepsUnit', { value: (v.steps ?? 0) / 1000 })} onChange={(x) => setV({ ...v, steps: x })} />
      <Scale label={t('habits.mood')} value={v.mood} onChange={(x) => setV({ ...v, mood: x })} />
      <Scale label={t('habits.energy')} value={v.energy} onChange={(x) => setV({ ...v, energy: x })} />
      <button type="button" className="btn btn-secondary" disabled={!canSave} onClick={save}>
        {t('habits.save')}
      </button>
    </section>
  )
}
