import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { getExercise } from '../data/catalog'
import { saveProfile } from '../db/db'
import { loc } from '../i18n'
import { generateRoutine } from '../lib/routine'
import type { Equipment, Goal, Level, Profile } from '../types'
import { AboutYou } from '../components/AboutYou'
import { aboutComplete } from '../lib/personal'
import { ModeChoice } from '../components/ModeChoice'
import { RoutineEditor } from './RoutineEditor'
import { copyRoutine } from '../lib/routineMode'

const GOALS: Goal[] = ['hypertrophy', 'strength', 'fatLoss', 'endurance', 'general']
const LEVELS: Level[] = ['beginner', 'intermediate', 'advanced']
const EQUIPMENT: Equipment[] = ['barbell', 'dumbbell', 'machine', 'cable', 'bodyweight']
const DAYS = [2, 3, 4, 5, 6]

type Answers = Omit<Profile, 'id' | 'createdAt' | 'updatedAt'>

interface Props {
  initial?: Profile
  onDone: (p: Profile) => void
  onCancel?: () => void
  /** Defaults to saving into the active database; a new person passes their own. */
  save?: (answers: Answers) => Promise<Profile>
}

type Step = 'about' | 'mode' | 'questions' | 'preview' | 'editor'

export function Onboarding({ initial, onDone, onCancel, save = saveProfile }: Props) {
  const { t } = useTranslation()
  const [a, setA] = useState<Partial<Answers>>(
    initial ?? { equipment: [...EQUIPMENT] },
  )
  const [step, setStepRaw] = useState<Step>('about')
  const setStep = (s: Step) => {
    setStepRaw(s)
    window.scrollTo(0, 0)
    requestAnimationFrame(() => document.querySelector<HTMLElement>('main h1')?.focus())
  }
  const custom = a.mode === 'custom'
  const complete = custom ? !!a.goal : !!(a.goal && a.daysPerWeek && a.level && a.equipment?.length)
  const routine = useMemo(() => (complete && !custom ? generateRoutine(a as Answers) : []), [a, complete, custom])

  const toggleEq = (eq: Equipment) => {
    const cur = a.equipment ?? []
    const next = cur.includes(eq) ? cur.filter((x) => x !== eq) : [...cur, eq]
    setA({ ...a, equipment: next })
  }

  if (step === 'preview') {
    return (
      <main className="screen">
        <header className="topbar">
          <div>
            {!initial && <Steps now={4} />}
            <h1 className="h1" tabIndex={-1}>{t('onboarding.previewTitle')}</h1>
            <p className="muted small">{t('onboarding.previewSubtitle', { count: routine.length })}</p>
          </div>
        </header>
        {routine.map((day, i) => (
          <section key={day.id} className="card">
            <p className="eyebrow">{i + 1}</p>
            <h2 className="h2">{loc(day.name)}</h2>
            <ol className="ex-preview">
              {day.slots.map((s) => (
                <li key={s.exerciseId}>
                  <span>{loc(getExercise(s.exerciseId).name)}<span className="ex-sub">{t('workout.planRange', { sets: s.sets, min: s.repMin, max: s.repMax })}</span></span>
                </li>
              ))}
            </ol>
          </section>
        ))}
        <p className="disclaimer">{t('settings.disclaimer')}</p>
        <div className="thumb-zone">
          <button type="button" className="btn btn-ghost" onClick={() => setStep('questions')}>{t('onboarding.back')}</button>
          <button type="button" className="btn btn-primary btn-xl" onClick={async () => onDone(await save({ ...(a as Answers), mode: 'guided' }))}>
            {initial ? t('onboarding.save') : t('onboarding.confirm')}
          </button>
        </div>
      </main>
    )
  }

  const cancel = onCancel && <button type="button" className="btn btn-ghost btn-sm" aria-label={t('onboarding.cancel')} onClick={onCancel}>✕</button>

  if (step === 'about') {
    return (
      <main className="screen">
        <header className="topbar">
          <div>
            {!initial && <Steps now={1} />}
            <h1 className="h1" tabIndex={-1}>{initial?.name ? t('onboarding.aboutEditTitle') : t('onboarding.aboutTitle')}</h1>
            <p className="muted small">{t('onboarding.aboutSubtitle')}</p>
          </div>
          {cancel}
        </header>
        <AboutYou value={a} onChange={(v) => setA({ ...a, ...v })} />
        <div className="thumb-zone">
          <button type="button" className="btn btn-primary btn-xl" disabled={!aboutComplete(a)} onClick={() => setStep('mode')}>
            {t('onboarding.continue')}
          </button>
        </div>
      </main>
    )
  }

  if (step === 'mode') {
    return (
      <main className="screen">
        <header className="topbar">
          <div>
            {!initial && <Steps now={2} />}
            <h1 className="h1" tabIndex={-1}>{t('mode.question')}</h1>
            <p className="muted small">{t('mode.subtitle')}</p>
          </div>
          {cancel}
        </header>
        <ModeChoice value={a.mode} onChange={(mode) => setA({ ...a, mode })} />
        <div className="thumb-zone">
          <button type="button" className="btn btn-ghost" onClick={() => setStep('about')}>{t('onboarding.prev')}</button>
          <button type="button" className="btn btn-primary btn-xl" disabled={!a.mode} onClick={() => setStep('questions')}>
            {t('onboarding.continue')}
          </button>
        </div>
      </main>
    )
  }

  if (step === 'editor') {
    // Switching from a guided routine: start from it so nothing has to be retyped.
    const start = a.customRoutine?.length ? a.customRoutine
      : initial && initial.mode !== 'custom' ? copyRoutine(generateRoutine(initial)) : []
    return (
      <RoutineEditor
        title={t('editor.title')}
        subtitle={start.length && !a.customRoutine?.length ? t('editor.subtitleFromGuided') : t('editor.subtitle')}
        initial={start}
        initialCustom={a.customExercises ?? []}
        backLabel={t('onboarding.prev')}
        onBack={() => setStep('questions')}
        saveLabel={initial ? t('onboarding.save') : t('editor.saveFirst')}
        onSave={async (days, customExercises) => onDone(await save({
          ...(a as Answers),
          mode: 'custom',
          customRoutine: days,
          customExercises,
          daysPerWeek: Math.min(7, days.length),
          level: a.level ?? 'intermediate',
          equipment: a.equipment?.length ? a.equipment : [...EQUIPMENT],
        }))}
      />
    )
  }

  return (
    <main className="screen">
      <header className="topbar">
        <div>
          {!initial && <Steps now={3} />}
          <h1 className="h1" tabIndex={-1}>{custom ? t('onboarding.titleCustom') : t('onboarding.title')}</h1>
          <p className="muted small">{custom ? t('onboarding.subtitleCustom') : t('onboarding.subtitle')}</p>
        </div>
        {cancel}
      </header>

      <Question title={t('onboarding.goal')}>
        <div className="options">
          {GOALS.map((g) => (
            <Option key={g} on={a.goal === g} label={t(`onboarding.goals.${g}.label`)} hint={t(`onboarding.goals.${g}.hint`)} onClick={() => setA({ ...a, goal: g })} />
          ))}
        </div>
      </Question>

      {!custom && (<>
      <Question title={t('onboarding.days')}>
        <div className="chips chips-days" role="radiogroup" aria-label={t('onboarding.days')}>
          {DAYS.map((d) => (
            <button key={d} type="button" role="radio" aria-checked={a.daysPerWeek === d}
              className={`chip ${a.daysPerWeek === d ? 'is-on' : ''}`} onClick={() => setA({ ...a, daysPerWeek: d })}>
              {d}
            </button>
          ))}
        </div>
      </Question>

      <Question title={t('onboarding.equipment')} hint={t('onboarding.equipmentHint')}>
        <div className="chips">
          {EQUIPMENT.map((eq) => {
            const on = a.equipment?.includes(eq) ?? false
            return (
              <button key={eq} type="button" aria-pressed={on} className={`chip ${on ? 'is-on' : ''}`} onClick={() => toggleEq(eq)}>
                {on ? '✓ ' : ''}{t(`equipment.${eq}`)}
              </button>
            )
          })}
        </div>
      </Question>

      <Question title={t('onboarding.level')}>
        <div className="options">
          {LEVELS.map((l) => (
            <Option key={l} on={a.level === l} label={t(`onboarding.levels.${l}.label`)} hint={t(`onboarding.levels.${l}.hint`)} onClick={() => setA({ ...a, level: l })} />
          ))}
        </div>
      </Question>
      </>)}

      <div className="thumb-zone">
        <button type="button" className="btn btn-ghost" onClick={() => setStep('mode')}>{t('onboarding.prev')}</button>
        <button type="button" className="btn btn-primary btn-xl" disabled={!complete} onClick={() => setStep(custom ? 'editor' : 'preview')}>
          {t('onboarding.next')}
        </button>
      </div>
    </main>
  )
}

/** Where you are in the four short steps of the setup. */
function Steps({ now }: { now: number }) {
  const { t } = useTranslation()
  return (
    <div className="steps-now">
      <span className="muted small">{t('onboarding.stepOf', { now, total: 4 })}</span>
      <span className="steps-bar" aria-hidden>{[1, 2, 3, 4].map((n) => <i key={n} className={n <= now ? 'is-on' : ''} />)}</span>
    </div>
  )
}

function Question({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="question">
      <h2 className="card-title">{title}</h2>
      {hint && <p className="muted small">{hint}</p>}
      {children}
    </section>
  )
}

function Option({ on, label, hint, onClick }: { on: boolean; label: string; hint: string; onClick: () => void }) {
  return (
    <button type="button" role="radio" aria-checked={on} className={`option ${on ? 'is-on' : ''}`} onClick={onClick}>
      <span className="option-label">{label}</span>
      <span className="option-hint">{hint}</span>
    </button>
  )
}
