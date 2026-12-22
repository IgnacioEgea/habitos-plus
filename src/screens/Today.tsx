import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { findRoutineDay, getExercise, nextRoutineDay } from '../data/catalog'
import { closeSession, discardSession, finishedSessions, foodForDate, getHabitDay, isDemoMode, openWorkout, type OpenWorkout } from '../db/db'
import { downloadBackup, needsBackup, snoozeBackup } from '../lib/backup'
import { localDate } from '../lib/dates'
import { isPlanned, projectPlan, addDays, dayColor } from '../lib/plan'
import { plannedSets, positionFrom } from '../lib/resume'
import { loc } from '../i18n'
import type { FoodEntry, HabitDay, Profile, RoutineDay, RoutineMode, Session, SetEntry } from '../types'
import { HabitCheckin } from '../components/HabitCheckin'
import { r10 } from '../components/FoodToday'
import { Sheet } from '../components/Sheet'
import { MEALS, sum, targetsFor } from '../lib/nutrition'
import { weekStart } from '../lib/stats'
import { fmt } from '../lib/format'
import { GoalsToday } from '../components/GoalsToday'
import { HelpTip } from '../components/HelpTip'
import { GROUP_COLOR, dayGroups, groupOf } from '../data/groupStyle'
import { MuscleMap, Pictogram } from '../components/illustrations'

interface Props {
  routine: RoutineDay[]
  profile: Profile
  onStart: (day: RoutineDay) => void
  onResume: (session: Session, day: RoutineDay, logged: SetEntry[]) => void
  name?: string
  mode: RoutineMode
  daysPerWeek: number
  onEditRoutine: () => void
  onFood: () => void
  onGoals: () => void
  /** Present only when the device has more than one person. */
  onSwitchPerson?: () => void
}

function greetingKey(h = new Date().getHours()) {
  if (h < 13) return 'today.greeting_morning'
  if (h < 20) return 'today.greeting_afternoon'
  return 'today.greeting_evening'
}

export function Today({ routine, profile, onStart, onResume, name, daysPerWeek, onSwitchPerson, mode, onEditRoutine, onFood, onGoals }: Props) {
  /** Saving the check-in can add a shake, so the food card reads again. */
  const [checkins, setCheckins] = useState(0)
  const { t, i18n } = useTranslation()
  const [day, setDay] = useState<RoutineDay | null>(null)
  const [open, setOpen] = useState<OpenWorkout | null>(null)
  const [trainedToday, setTrainedToday] = useState(false)
  const [confirmDiscard, setConfirmDiscard] = useState(false)
  const [backup, setBackup] = useState(false)
  /** Bumped after closing or discarding a workout, to reload what depends on it. */
  const [version, setVersion] = useState(0)
  const [sessions, setSessions] = useState<Session[]>([])
  const [habit, setHabit] = useState<HabitDay | undefined>()
  const [food, setFood] = useState<FoodEntry[]>([])
  // On wide screens there is room to show the exercises straight away.
  const [showList, setShowList] = useState(() => typeof window !== 'undefined' && !!window.matchMedia?.('(min-width: 900px)').matches)
  const [checkinOpen, setCheckinOpen] = useState(false)

  useEffect(() => {
    if (routine.length === 0) { setDay(null); return }
    finishedSessions().then((all) => {
      setSessions(all)
      const last = all.at(-1)
      setDay(nextRoutineDay(routine, last?.routineDayId))
      setTrainedToday(!!last && localDate(new Date(last.startedAt)) === localDate())
      setBackup(!isDemoMode() && needsBackup(all.length))
    })
  }, [routine, version])
  useEffect(() => { openWorkout().then((o) => setOpen(o ?? null)) }, [version])
  useEffect(() => { getHabitDay().then(setHabit); foodForDate().then(setFood) }, [checkins])

  const totalSets = day?.slots.reduce((n, s) => n + s.sets, 0) ?? 0
  // Rough length: ~40 s per set plus the planned rest after it.
  const minutes = Math.max(5, Math.round((day?.slots.reduce((n, s) => n + s.sets * (40 + s.restSec), 0) ?? 0) / 300) * 5)
  const groups = day ? dayGroups(day.slots.map((s) => s.exerciseId)) : []
  // Muscles of the day: each exercise's main muscle lights up strong, the rest soft.
  const mains = day ? [...new Set(day.slots.map((s) => getExercise(s.exerciseId).muscles[0]))] : []
  const extras = day ? [...new Set(day.slots.flatMap((s) => getExercise(s.exerciseId).muscles.slice(1)))].filter((m) => !mains.includes(m)) : []
  const dateLabel = new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })

  // Only speak of rest days once the person has chosen when they train.
  const today = localDate()
  const hasPlan = !!profile.trainingDays?.length || profile.planOverrides?.[today] !== undefined
  const restDay = !trainedToday && hasPlan && !isPlanned(profile, today)
  const nextDate = restDay ? [...projectPlan(profile, routine, undefined, addDays(today, 1), addDays(today, 14)).keys()][0] : undefined
  const openDay = open ? findRoutineDay(routine, open.session.routineDayId) : undefined
  const canResume = !!open && !!openDay && !positionFrom(openDay, open.sets).complete

  return (
    <main className="screen screen-wide today">
      <header className="topbar">
        <div>
          <p className="muted small cap">{dateLabel}</p>
          <h1 className="h1">{name ? t(`${greetingKey()}_name`, { name }) : t(greetingKey())}</h1>
        </div>
      </header>
      <WeekStrip profile={profile} routine={routine} sessions={sessions} />

      {onSwitchPerson && (
        <button type="button" className="switch-chip" onClick={onSwitchPerson}>
          <span aria-hidden>⇄</span>{t('profiles.notYou', { name })}
        </button>
      )}

      {open && (
        <section className="card resume" aria-labelledby="resume-title">
          <div>
            <p className="eyebrow">{t('resume.eyebrow')}</p>
            <h2 id="resume-title" className="h2">{openDay ? loc(openDay.name) : t('plan.oldDay')}</h2>
            <p className="muted small">
              {openDay ? t('resume.progress', { done: open.sets.length, total: plannedSets(openDay) }) : t('plan.sets', { count: open.sets.length })}
              {' · '}{new Date(open.session.startedAt).toLocaleString(i18n.language, { weekday: 'long', hour: '2-digit', minute: '2-digit' })}
            </p>
          </div>
          {canResume && <button type="button" className="btn btn-primary btn-xl" onClick={() => onResume(open.session, openDay, open.sets)}>{t('resume.go')}</button>}
          <div className="row-2">
            <button type="button" className="btn btn-ghost" onClick={async () => { await closeSession(open.session.id); setVersion((v) => v + 1) }}>{t('resume.finish')}</button>
            {confirmDiscard
              ? <button type="button" className="btn btn-danger" onClick={async () => { await discardSession(open.session.id); setConfirmDiscard(false); setVersion((v) => v + 1) }}>{t('resume.discardSure')}</button>
              : <button type="button" className="btn btn-ghost" onClick={() => setConfirmDiscard(true)}>{t('resume.discard')}</button>}
          </div>
        </section>
      )}

      {backup && !open && (
        <section className="card backup" aria-labelledby="backup-title">
          <div>
            <h2 id="backup-title" className="card-title">{t('backup.title')}</h2>
            <p className="muted small">{t('backup.body')}</p>
          </div>
          <div className="row-2">
            <button type="button" className="btn btn-ghost" onClick={() => { snoozeBackup(); setBackup(false) }}>{t('backup.later')}</button>
            <button type="button" className="btn btn-secondary" onClick={async () => { await downloadBackup(); setBackup(false) }}>{t('backup.save')}</button>
          </div>
        </section>
      )}

      <div className="today-grid">
      <div className="today-main">
      {routine.length === 0 && (
        <section className="card card-hero today-plan">
          <span className="mode-badge">✍️ {t('mode.custom.badge')}</span>
          <h2 className="h2">{t('today.noRoutine')}</h2>
          <p className="muted">{t('today.noRoutineHint')}</p>
          <button type="button" className="btn btn-secondary" onClick={onEditRoutine}>{t('today.writeRoutine')}</button>
        </section>
      )}

      {day && (
        <section className="card card-hero today-plan" aria-labelledby="plan-title" style={{ '--g': GROUP_COLOR[groups[0] ?? 'legs'] } as React.CSSProperties}>
          <div className="day-head">
            <p className="eyebrow">{trainedToday || restDay ? t('today.nextWorkout') : t('today.workoutTitle')}</p>
            <span className="mode-badge">{mode === 'custom' ? `✍️ ${t('mode.custom.badge')}` : `🧭 ${t('mode.guided.badge')}`}</span>
          </div>
          {trainedToday && <p className="notice">✓ {t('today.trainedToday')}</p>}
          {restDay && <p className="notice">{nextDate ? t('today.restDay', { date: new Date(`${nextDate}T12:00`).toLocaleDateString(i18n.language, { weekday: 'long' }) }) : t('today.restDayOnly')}</p>}
          <div className="plan-head">
            <div className="plan-head-text">
              <h2 id="plan-title" className="plan-title">{loc(day.name)}</h2>
              <ul className="group-tags" aria-label={t('today.muscles')}>
                {groups.map((g) => <li key={g}><i style={{ background: GROUP_COLOR[g] }} aria-hidden />{t(`groups.${g}`)}</li>)}
              </ul>
              <dl className="hero-stats">
                <div><dt className="muted tiny">{t('today.statExercises')}</dt><dd className="stat-value tabular">{day.slots.length}</dd></div>
                <div><dt className="muted tiny with-help">{t('today.statSets')}<HelpTip term="set" /></dt><dd className="stat-value tabular">{totalSets}</dd></div>
                <div><dt className="muted tiny">{t('today.statMinutes')}</dt><dd className="stat-value tabular">~{minutes}</dd></div>
              </dl>
            </div>
            <span className="plan-map"><MuscleMap muscles={[...mains, ...extras]} mainCount={mains.length} color={GROUP_COLOR[groups[0] ?? 'legs']} width={52} /></span>
          </div>
          {!open && (
            <button type="button" className={`btn btn-xl ${trainedToday ? 'btn-ghost' : 'btn-primary'}`} onClick={() => onStart(day)}>
              {t('today.startShort')} <span aria-hidden>→</span>
            </button>
          )}
          <button type="button" className="list-toggle" aria-expanded={showList} onClick={() => setShowList(!showList)}>
            <span className="ex-thumbs" aria-hidden>
              {day.slots.slice(0, 4).map((s) => <span key={s.exerciseId}><Pictogram pattern={getExercise(s.exerciseId).pattern} color={GROUP_COLOR[groupOf(s.exerciseId)]} width={40} /></span>)}
            </span>
            <span>{showList ? t('today.hideExercises') : t('today.showExercises', { count: day.slots.length })}</span>
            <span aria-hidden className="chev">{showList ? '▴' : '▾'}</span>
          </button>
          {showList && <>
            <ol className="ex-cards">
              {day.slots.map((s) => {
                const g = groupOf(s.exerciseId)
                return (
                  <li key={s.exerciseId} style={{ '--g': GROUP_COLOR[g] } as React.CSSProperties}>
                    <span className="ex-pic"><Pictogram pattern={getExercise(s.exerciseId).pattern} color={GROUP_COLOR[g]} width={56} /></span>
                    <span className="ex-name">{loc(getExercise(s.exerciseId).name)}</span>
                    <span className="ex-sub">{s.repMin === s.repMax ? t('workout.planFixed', { sets: s.sets, reps: s.repMin }) : t('workout.planRange', { sets: s.sets, min: s.repMin, max: s.repMax })}</span>
                  </li>
                )
              })}
            </ol>
            {routine.length > 1 && (
              <div className="day-switch">
                <p className="muted tiny">{t('today.otherDay')}</p>
                <div className="chips chips-scroll chips-sm" role="radiogroup" aria-label={t('today.otherDay')}>
                  {routine.map((d) => (
                    <button key={d.id} type="button" role="radio" aria-checked={d.id === day.id} className={`chip ${d.id === day.id ? 'is-on' : ''}`}
                      onClick={() => setDay(d)}>{loc(d.name)}</button>
                  ))}
                </div>
              </div>
            )}
            <button type="button" className="link-btn" onClick={onEditRoutine}>
              {mode === 'custom' ? `✎ ${t('today.editRoutine')}` : `✍️ ${t('today.ownRoutine')}`}
            </button>
          </>}
        </section>
      )}
      </div>

      <div className="today-side">
        <Rings profile={profile} sessions={sessions} daysPerWeek={daysPerWeek} habit={habit} food={food} onFood={onFood} onCheckin={() => setCheckinOpen(true)} />
        <CheckinCard habit={habit} onOpen={() => setCheckinOpen(true)} />
        <MealsCard profile={profile} food={food} onOpen={onFood} />
        <GoalsToday profile={profile} onOpen={onGoals} />
      </div>
      </div>
      {checkinOpen && (
        <Sheet title={t('habits.title')} onClose={() => setCheckinOpen(false)}>
          <HabitCheckin bare onSaved={() => { setCheckins((n) => n + 1); setCheckinOpen(false) }} />
        </Sheet>
      )}
    </main>
  )
}


/** This week as seven days: done (filled), planned (outlined), today ringed. Colours match the Plan calendar. */
function WeekStrip({ profile, routine, sessions }: { profile: Profile; routine: RoutineDay[]; sessions: Session[] }) {
  const { t, i18n } = useTranslation()
  const today = localDate()
  const monday = weekStart(new Date())
  const dates = Array.from({ length: 7 }, (_, i) => addDays(monday, i))
  const done = new Map(sessions.map((s) => [localDate(new Date(s.startedAt)), s.routineDayId]))
  const trainedToday = done.has(today)
  const planned = projectPlan(profile, routine, sessions.at(-1)?.routineDayId, trainedToday ? addDays(today, 1) : today, dates[6])
  return (
    <ol className="week-strip" aria-label={t('week.daysAria')}>
      {dates.map((d) => {
        const doneId = done.get(d)
        const plan = d >= today ? planned.get(d) : undefined
        const color = doneId ? dayColor(routine, doneId) : plan ? dayColor(routine, plan.id) : undefined
        const label = new Date(`${d}T12:00`)
        const state = doneId ? t('week.trained') : plan ? `${t('today.planned')}: ${loc(plan.name)}` : t('week.rest')
        return (
          <li key={d} className={`ws-day ${doneId ? 'is-done' : ''} ${plan ? 'is-plan' : ''} ${d === today ? 'is-today' : ''} ${d < today ? 'is-past' : ''}`}
            style={{ '--c': color } as React.CSSProperties}>
            <span className="ws-wd" aria-hidden>{label.toLocaleDateString(i18n.language, { weekday: 'narrow' })}</span>
            <span className="ws-n" aria-hidden>{label.getDate()}</span>
            <i aria-hidden>{doneId ? '✓' : ''}</i>
            <span className="sr-only">{label.toLocaleDateString(i18n.language, { weekday: 'long', day: 'numeric' })}: {state}</span>
          </li>
        )
      })}
    </ol>
  )
}

function Ring({ pct, color, children }: { pct: number; color: string; children: React.ReactNode }) {
  const C = 2 * Math.PI * 27
  return (
    <span className="mini-ring" aria-hidden>
      <svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="27" className="mr-track" /><circle cx="32" cy="32" r="27" className="mr-fill" style={{ stroke: color }} strokeDasharray={C} strokeDashoffset={C * (1 - Math.max(0, Math.min(1, pct)))} /></svg>
      <span className="mr-val tabular">{children}</span>
    </span>
  )
}

/** Three answers at a glance: training this week, food today, last night's sleep. */
function Rings({ profile, sessions, daysPerWeek, habit, food, onFood, onCheckin }: {
  profile: Profile; sessions: Session[]; daysPerWeek: number; habit?: HabitDay; food: FoodEntry[]; onFood: () => void; onCheckin: () => void
}) {
  const { t } = useTranslation()
  const monday = weekStart(new Date())
  const done = new Set(sessions.filter((s) => localDate(new Date(s.startedAt)) >= monday).map((s) => localDate(new Date(s.startedAt)))).size
  const kcal = sum(food).kcal
  const res = targetsFor(profile)
  const hi = res.ok ? res.targets.kcal[1] : 0
  const mid = res.ok ? (res.targets.kcal[0] + res.targets.kcal[1]) / 2 : 0
  const hide = profile.hideFoodNumbers
  return (
    <div className="rings">
      <div className="ring-tile" role="img" aria-label={t('week.goalAria', { done, goal: daysPerWeek })}>
        <Ring pct={done / daysPerWeek} color="var(--c-train)">{done}/{daysPerWeek}</Ring>
        <span className="rt-lbl"><b>{t('today.weekRing')}</b>{t('today.weekRingSub')}</span>
      </div>
      <button type="button" className="ring-tile" onClick={onFood}>
        <Ring pct={mid ? kcal / mid : food.length ? 1 : 0} color="var(--c-food)">{hide ? food.length : r10(kcal)}</Ring>
        <span className="rt-lbl"><b>{t('food.title')}</b>
          {food.length === 0 ? t('today.foodNone') : res.ok && !hide ? t('food.ofRange', { lo: fmt(res.targets.kcal[0]), hi: fmt(hi) }) : t('food.itemsLogged', { count: food.length })}</span>
      </button>
      <button type="button" className="ring-tile" onClick={onCheckin}>
        <Ring pct={habit?.sleepHours ? habit.sleepHours / 8 : 0} color="var(--c-habits)">{habit?.sleepHours !== undefined ? fmt(habit.sleepHours) : '–'}</Ring>
        <span className="rt-lbl"><b>{t('habits.sleep')}</b>{habit ? `${t('today.checkinShort')} ✓` : t('today.checkinPending')}</span>
      </button>
    </div>
  )
}

/** The check-in folded into one card: a call to action, or what was logged. */
function CheckinCard({ habit, onOpen }: { habit?: HabitDay; onOpen: () => void }) {
  const { t } = useTranslation()
  if (!habit) {
    return (
      <section className="card checkin-cta">
        <div>
          <h2 className="card-title with-help">{t('habits.title')}<HelpTip term="checkin" /></h2>
          <p className="muted small">{t('today.checkinHint')}</p>
        </div>
        <button type="button" className="btn btn-secondary" onClick={onOpen}>{t('today.checkinCta')}</button>
      </section>
    )
  }
  const tiles: [string, string, string][] = [
    [t('habits.sleep'), t('habits.sleepUnit', { value: fmt(habit.sleepHours ?? 0) }), 'var(--c-habits)'],
    [t('habits.caffeine'), t('habits.caffeineUnit', { count: habit.caffeineCups ?? 0 }), 'var(--c-food)'],
    [t('habits.steps'), t('habits.stepsUnit', { value: fmt((habit.steps ?? 0) / 1000) }), 'var(--c-water)'],
    [t('habits.mood'), `${habit.mood ?? '–'} / 5`, 'var(--c-train)'],
    [t('habits.energy'), `${habit.energy ?? '–'} / 5`, '#ffd166'],
  ]
  return (
    <section className="card">
      <div className="day-head">
        <h2 className="card-title">✓ {t('habits.saved')}</h2>
        <button type="button" className="btn btn-ghost btn-sm" onClick={onOpen}>{t('habits.edit')}</button>
      </div>
      <dl className="checkin-tiles">
        {tiles.map(([k, v, c]) => <div key={k}><dt style={{ color: c }}>{k}</dt><dd>{v}</dd></div>)}
      </dl>
    </section>
  )
}

const MEAL_ICON = { breakfast: '🥣', lunch: '🍝', snack: '🍎', dinner: '🍲' } as const

/** Today's meals with their calories; everything opens the food diary. */
function MealsCard({ profile, food, onOpen }: { profile: Profile; food: FoodEntry[]; onOpen: () => void }) {
  const { t } = useTranslation()
  return (
    <section className="card meals-card">
      <div className="day-head">
        <h2 className="card-title">{t('today.mealsTitle')}</h2>
        <button type="button" className="link-btn link-food" onClick={onOpen}>{t('today.mealsOpen')}</button>
      </div>
      <ul className="meal-rows">
        {MEALS.map((m) => {
          const items = food.filter((f) => f.meal === m)
          return (
            <li key={m}>
              <button type="button" className="meal-row" onClick={onOpen}>
                <span className={`meal-ic ${items.length ? '' : 'is-empty'}`} aria-hidden>{items.length ? MEAL_ICON[m] : '+'}</span>
                <span className="meal-txt"><b>{t(`food.meals.${m}`)}</b>
                  <span className="muted tiny">{items.length ? items.map((f) => loc(f.name)).join(', ') : t('today.mealsEmpty')}</span></span>
                {items.length > 0 && !profile.hideFoodNumbers && <span className="meal-kcal tabular">{r10(sum(items).kcal)}</span>}
              </button>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
