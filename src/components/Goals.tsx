import { useCallback, useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { getExercise } from '../data/catalog'
import { allIntake, changeIntake } from '../db/db'
import { loc } from '../i18n'
import { localDate } from '../lib/dates'
import { RULES, blocks, checkGoal, daysBetween, fitTrend, liftPoints, project, weightPoints, type Point } from '../lib/goals'
import { goalName, goalSentences, goalVerdict, kg1, perWeek } from '../lib/goalText'
import { LIMITS, invalid, parseNum } from '../lib/personal'
import { addDays } from '../lib/plan'
import { trackedExercises } from '../lib/stats'
import { track } from '../lib/usage'
import type { GoalItem, IntakeDay, Profile, Session, SetEntry } from '../types'
import { ProjectionChart, goalDate } from './ProjectionChart'
import { Sheet } from './Sheet'

interface Props {
  profile: Profile
  sessions: Session[]
  sets: SetEntry[]
  onChange: (values: Partial<Profile>) => Promise<void>
}

/** More weight on this one means more help, so "lift more" would be backwards. */
const NOT_A_GOAL = ['assisted-pull-up']

export function Goals({ profile, sessions, sets, onChange }: Props) {
  const { t } = useTranslation()
  const [intake, setIntake] = useState<IntakeDay[] | null>(null)
  const [form, setForm] = useState<GoalItem | 'new' | null>(null)
  const close = useCallback(() => setForm(null), [])
  useEffect(() => { allIntake().then(setIntake) }, [])
  const weights = useMemo(() => weightPoints(intake ?? []), [intake])
  if (!intake) return null

  const goals = profile.goals ?? []
  const pointsOf = (g: GoalItem) => (g.kind === 'weight' ? weights : liftPoints(g.exerciseId!, sessions, sets))

  /** Save or clear a day's weight. The newest one also becomes the profile's, which the calorie range uses. */
  const logWeight = async (date: string, weightKg: number | undefined) => {
    await changeIntake(date, () => ({ weightKg }))
    const next = await allIntake()
    setIntake(next)
    const latest = weightPoints(next).at(-1)
    if (latest && latest.value !== profile.weightKg) await onChange({ weightKg: latest.value })
    if (weightKg !== undefined) track('weight_logged')
  }
  const save = async (g: GoalItem) => {
    await onChange({ goals: goals.some((x) => x.id === g.id) ? goals.map((x) => (x.id === g.id ? g : x)) : [...goals, g] })
    track('goal_set')
    setForm(null)
  }

  return (
    <>
      <section className="card goals" aria-labelledby="goals-title">
        <div className="goals-head">
          <h2 id="goals-title" className="card-title">{t('goals.title')}</h2>
          {goals.length > 0 && <button type="button" className="btn btn-ghost btn-sm" onClick={() => setForm('new')}>{t('goals.add')}</button>}
        </div>
        {goals.length === 0 && (
          <>
            <p className="muted">{t('goals.empty')}</p>
            <button type="button" className="btn btn-secondary" onClick={() => setForm('new')}>{t('goals.first')}</button>
          </>
        )}
        {goals.map((g) => <GoalCard key={g.id} goal={g} points={pointsOf(g)} onEdit={() => setForm(g)} />)}
        {goals.some((g) => project(g, pointsOf(g)).trend) && <p className="muted tiny">{t('goals.method')}</p>}
      </section>

      <WeightCard profile={profile} points={weights} withChart={!goals.some((g) => g.kind === 'weight')} onLog={logWeight} />

      {form && (
        <Sheet title={t(form === 'new' ? 'goals.newTitle' : 'goals.editTitle')} onClose={close}>
          <GoalForm goal={form === 'new' ? undefined : form} profile={profile} weights={weights}
            lifts={trackedExercises(sets, 1).filter((id) => !NOT_A_GOAL.includes(id))}
            liftNow={(id) => Math.max(...liftPoints(id, sessions, sets).map((p) => p.value))}
            onSave={async (g, weightNow) => { if (weightNow !== undefined) await logWeight(localDate(), weightNow); await save(g) }}
            onDelete={form === 'new' ? undefined : async () => { await onChange({ goals: goals.filter((x) => x.id !== form.id) }); setForm(null) }} />
        </Sheet>
      )}
    </>
  )
}

function GoalCard({ goal, points, onEdit }: { goal: GoalItem; points: Point[]; onEdit: () => void }) {
  const { t } = useTranslation()
  const p = project(goal, points)
  const verdict = goalVerdict(p, t)
  const say = goalSentences(goal, p, t)
  const name = goalName(goal, t)
  const to = `${kg1(goal.target)} kg`
  return (
    <article className="goal" aria-label={`${name}: ${to}`}>
      <div className="goal-head">
        <div>
          <h3>{name}</h3>
          <p className="muted small tabular">
            {p.current !== undefined && <><b>{kg1(p.current)}</b> → </>}<b>{to}</b>
            {goal.kind === 'lift' && ` · ${t('goals.oneRm')}`}{goal.deadline && ` · ${t('goals.by', { date: goalDate(goal.deadline) })}`}
          </p>
        </div>
        <span className={`goal-badge is-${verdict.tone}`}>{verdict.text}</span>
      </div>
      <span className="macro-bar" style={{ '--m': 'var(--accent)' } as React.CSSProperties} role="img" aria-label={t('goals.progress', { value: Math.round(p.progress * 100) })}>
        <i className="macro-fill" style={{ width: `${p.progress * 100}%` }} />
      </span>
      <p>{say[0]}</p>
      {p.points.length > 1 && (
        <ProjectionChart points={p.points} trend={p.trend} target={goal.target} deadline={goal.deadline} early={p.early} late={p.late}
          ariaLabel={`${name}. ${say.join(' ')}`} todayLabel={t('week.todayShort')} targetLabel={t('goals.target', { value: to })} />
      )}
      {say.slice(1).map((s) => <p key={s} className="muted small">{s}</p>)}
      <button type="button" className="link-btn" onClick={onEdit}>{t('goals.edit')}</button>
    </article>
  )
}

function WeightCard({ profile, points, withChart, onLog }: { profile: Profile; points: Point[]; withChart: boolean; onLog: (date: string, kg: number | undefined) => Promise<void> }) {
  const { t } = useTranslation()
  const today = localDate()
  const last = points.at(-1)
  const [date, setDate] = useState(today)
  const at = (d: string) => points.find((p) => p.date === d)
  const suggest = (d: string) => { const v = at(d)?.value ?? last?.value ?? profile.weightKg; return v === undefined ? '' : kg1(v) }
  /** What is being typed; until then the box shows the last weight. */
  const [typed, setTyped] = useState<string | null>(null)
  const raw = typed ?? suggest(date)
  const [done, setDone] = useState(false)
  const [table, setTable] = useState(false)
  const value = parseNum(raw)
  const bad = invalid(raw, LIMITS.weight)
  const badDate = !date || date > today
  const recent = points.filter((p) => daysBetween(p.date, today) <= RULES.weight.window)
  const enough = recent.length >= RULES.weight.min && daysBetween(recent[0].date, recent.at(-1)!.date) >= RULES.weight.span
  const trend = (enough && fitTrend(recent, today)) || undefined
  const pace = trend && t(trend.low <= 0 && trend.high >= 0 ? 'goals.weightSteady' : 'goals.weightPace', { value: perWeek(trend.perWeek), low: perWeek(trend.low), high: perWeek(trend.high) })
  return (
    <section className="card" aria-labelledby="bw-title">
      <div>
        <h2 id="bw-title" className="card-title">{t('goals.weight')}</h2>
        <p className="muted small">{pace ?? t('goals.weightHint')}</p>
      </div>
      {withChart && recent.length > 1 && <ProjectionChart points={recent} trend={trend} ariaLabel={`${t('goals.weight')}. ${pace ?? ''}`} todayLabel={t('week.todayShort')} height={170} />}
      <form className="bw-form" onSubmit={async (e) => { e.preventDefault(); if (value === undefined || bad || badDate) return; await onLog(date, value); setTyped(null); setDone(true) }}>
        <label className="field">
          <span className="field-label">{t('about.weight')}</span>
          <span className={`field-box ${bad ? 'is-invalid' : ''}`}>
            <input type="text" inputMode="decimal" value={raw} aria-invalid={bad} onChange={(e) => { setTyped(e.target.value); setDone(false) }} />
            <span className="field-unit" aria-hidden>kg</span>
          </span>
        </label>
        <label className="field">
          <span className="field-label">{t('goals.day')}</span>
          <span className="field-box"><input type="date" value={date} max={today} onChange={(e) => { setDate(e.target.value); setTyped(null); setDone(false) }} /></span>
        </label>
        <button type="submit" className="btn btn-primary" disabled={value === undefined || bad || badDate}>{t(at(date) ? 'goals.updateWeight' : 'goals.saveWeight')}</button>
      </form>
      <p className={done ? 'notice' : 'sr-only'} role="status">{done ? `✓ ${t('goals.weightSaved')}` : ''}</p>
      {points.length > 0 && (
        <button type="button" className="link-btn" aria-expanded={table} onClick={() => setTable(!table)}>{t(table ? 'dashboard.hideTable' : 'goals.weighIns')}</button>
      )}
      {table && (
        <ul className="plain-list bw-list">
          {[...points].reverse().slice(0, 30).map((p) => (
            <li key={p.date}>
              <span>{goalDate(p.date)}</span><b className="tabular">{kg1(p.value)} kg</b>
              <button type="button" className="icon-btn" aria-label={t('goals.deleteWeight', { date: goalDate(p.date) })} onClick={() => onLog(p.date, undefined)}>×</button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

interface FormProps {
  goal?: GoalItem
  profile: Profile
  weights: Point[]
  lifts: string[]
  liftNow: (id: string) => number
  onSave: (g: GoalItem, weightNow?: number) => Promise<void>
  onDelete?: () => void
}

function GoalForm({ goal, profile, weights, lifts, liftNow, onSave, onDelete }: FormProps) {
  const { t } = useTranslation()
  const today = localDate()
  const [kind, setKind] = useState<GoalItem['kind']>(goal?.kind ?? 'weight')
  const [ex, setEx] = useState(goal?.exerciseId ?? lifts[0])
  const [target, setTarget] = useState(goal ? kg1(goal.target) : '')
  const [deadline, setDeadline] = useState(goal?.deadline ?? '')
  const [now, setNow] = useState(profile.weightKg ? kg1(profile.weightKg) : '')
  const [busy, setBusy] = useState(false)
  // With no weigh-ins yet, the goal's starting weight becomes the first one.
  const askNow = !goal && kind === 'weight' && weights.length === 0
  const current = kind === 'lift' ? (ex ? liftNow(ex) : undefined) : askNow ? parseNum(now) : weights.at(-1)?.value
  const start = goal?.start ?? current
  const value = parseNum(target)
  const inRange = value !== undefined && value > 0 && value <= 500 && !(kind === 'weight' && invalid(target, LIMITS.weight)) && !(askNow && invalid(now, LIMITS.weight))
  const issue = inRange && start !== undefined ? checkGoal({ kind, start, target: value, deadline: deadline || undefined }, profile, today) : null
  const ok = inRange && start !== undefined && !blocks(issue)
  return (
    <form className="form" onSubmit={async (e) => {
      e.preventDefault()
      if (!ok || busy) return
      setBusy(true)
      await onSave({ id: goal?.id ?? crypto.randomUUID(), kind, ...(kind === 'lift' && { exerciseId: ex }), target: value, start, startDate: goal?.startDate ?? today, ...(deadline && { deadline }) }, askNow ? current : undefined)
    }}>
      {!goal && (
        <div className="chips" role="radiogroup" aria-label={t('goals.kind')}>
          {(['weight', 'lift'] as const).map((k) => <button key={k} type="button" role="radio" aria-checked={kind === k} className={`chip ${kind === k ? 'is-on' : ''}`} onClick={() => { setKind(k); setTarget('') }}>{t(`goals.kinds.${k}`)}</button>)}
        </div>
      )}
      {kind === 'lift' && !lifts.length ? <p className="muted">{t('goals.noLifts')}</p> : (
        <>
          {kind === 'lift' && !goal && (
            <label className="field">
              <span className="field-label">{t('goals.exercise')}</span>
              <span className="field-box"><select value={ex} onChange={(e) => setEx(e.target.value)}>{lifts.map((id) => <option key={id} value={id}>{loc(getExercise(id).name)}</option>)}</select></span>
            </label>
          )}
          {askNow && <Num label={t('goals.weightNow')} value={now} onChange={setNow} bad={invalid(now, LIMITS.weight)} />}
          <Num label={t(kind === 'weight' ? 'goals.targetWeight' : 'goals.targetLift')} value={target} onChange={setTarget} bad={target.trim() !== '' && !inRange}
            hint={current !== undefined && !askNow ? t(kind === 'weight' ? 'goals.nowWeight' : 'goals.nowLift', { value: kg1(current) }) : undefined} />
          <label className="field">
            <span className="field-label">{t('goals.deadline')}</span>
            <span className="field-box"><input type="date" value={deadline} min={addDays(today, 1)} onChange={(e) => setDeadline(e.target.value)} /></span>
          </label>
          {issue && <p className={blocks(issue) ? 'field-error' : 'notice'} role="alert">{t(`goals.issue.${issue}`)}</p>}
        </>
      )}
      <button type="submit" className="btn btn-primary" disabled={!ok || busy}>{t('goals.save')}</button>
      {onDelete && <button type="button" className="link-btn link-danger" onClick={onDelete}>{t('goals.delete')}</button>}
    </form>
  )
}

function Num({ label, value, onChange, bad, hint }: { label: string; value: string; onChange: (v: string) => void; bad: boolean; hint?: string }) {
  return (
    <label className="field">
      <span className="field-label">{label}</span>
      <span className={`field-box ${bad ? 'is-invalid' : ''}`}>
        <input type="text" inputMode="decimal" value={value} aria-invalid={bad} onChange={(e) => onChange(e.target.value)} />
        <span className="field-unit" aria-hidden>kg</span>
      </span>
      {hint && <span className="muted small">{hint}</span>}
    </label>
  )
}
