import type { FoodEntry, IntakeDay, Session, SetEntry } from '../types'
import { localDate } from './dates'
import { addDays } from './plan'
import { tQuantile } from './tdist'

export type Supplement = 'creatine' | 'shake'
export const SUPPLEMENTS: Supplement[] = ['creatine', 'shake']
/** The food behind the "protein shake" switch. */
export const SHAKE_ID = 'whey'

/**
 * Supplements build up over weeks, so one day says nothing: what counts is how
 * often it was taken in the four weeks before a workout. Muscle creatine takes
 * about that long to fill at 3 g a day, and about as long to go back
 * (Hultman et al. 1996). A shake is counted as steady from 3 days a week.
 */
export const WINDOW = 28
/** Days in the window we need an answer for, yes or no. */
export const MIN_KNOWN = 14
const ON = { creatine: 0.7, shake: 0.4 } as const
const OFF = 0.15

/** Each side needs this many workouts, in at least this many different weeks. */
export const MIN_SESSIONS = 8
export const MIN_WEEKS = 3

/** Day → taken or not. A day nobody answered for is left out rather than read as "no". */
export function takenDays(what: Supplement, intake: IntakeDay[], food: FoodEntry[]): Map<string, boolean> {
  const out = new Map<string, boolean>()
  if (what === 'creatine') {
    for (const d of intake) if (d.creatine !== undefined) out.set(d.date, d.creatine)
    return out
  }
  for (const d of intake) if (d.asked) out.set(d.date, false)
  // Someone who logged their food would have logged the shake too.
  for (const e of food) if (!out.has(e.date)) out.set(e.date, false)
  for (const e of food) if (e.foodId === SHAKE_ID) out.set(e.date, true)
  return out
}

/** with = steady use, without = hardly any, null = in between or unknown. */
export type PeriodState = 'with' | 'without' | null

export function stateOn(what: Supplement, taken: Map<string, boolean>, date: string): PeriodState {
  let known = 0, yes = 0
  for (let i = 1; i <= WINDOW; i++) {
    const v = taken.get(addDays(date, -i))
    if (v === undefined) continue
    known++
    if (v) yes++
  }
  if (known < MIN_KNOWN) return null
  return yes / known >= ON[what] ? 'with' : yes / known <= OFF ? 'without' : null
}

export interface Lift { exerciseId: string; sessionId: string; date: string; /** log of the best estimated 1RM */ y: number }

export function bestPerSession(sessions: Session[], sets: SetEntry[]): Lift[] {
  const day = new Map(sessions.map((s) => [s.id, localDate(new Date(s.startedAt))]))
  const best = new Map<string, Lift>()
  for (const x of sets) {
    const date = day.get(x.sessionId)
    if (!date || x.weightKg <= 0 || x.reps <= 0) continue
    const key = `${x.exerciseId} ${x.sessionId}`, y = Math.log(x.weightKg * (1 + x.reps / 30))
    const cur = best.get(key)
    if (!cur || y > cur.y) best.set(key, { exerciseId: x.exerciseId, sessionId: x.sessionId, date, y })
  }
  return [...best.values()]
}

const dayNo = (iso: string) => Math.round(new Date(`${iso}T12:00`).getTime() / 864e5)

export interface Comparison { diff: number; low: number; high: number }

/**
 * Performance with vs without, once each exercise's own steady progress is
 * taken out. Trend and difference are estimated together (one line per exercise
 * plus one shared step): removing the trend first would swallow most of a
 * change that lasts weeks.
 *
 * The error comes from leaving out two weeks at a time and seeing how much the
 * answer moves. That covers good and bad spells, which touch every exercise at
 * once and carry over from one week to the next.
 */
export function compare(lifts: (Lift & { on: boolean })[]): Comparison | null {
  const all = lifts.map((l) => ({ ...l, day: dayNo(l.date) }))
  const b = step(all)
  if (b === null) return null
  const first = Math.min(...all.map((l) => l.day))
  const block = (l: { day: number }) => Math.floor((l.day - first) / 14)
  const blocks = [...new Set(all.map(block))]
  const without = blocks.map((k) => step(all.filter((l) => block(l) !== k)))
  if (blocks.length < 4 || without.some((v) => v === null)) return null
  const g = blocks.length
  const se = Math.sqrt(((g - 1) / g) * without.reduce<number>((s, v) => s + (v! - b) ** 2, 0))
  const half = tQuantile(0.975, g - 1) * se
  return { diff: Math.exp(b) - 1, low: Math.exp(b - half) - 1, high: Math.exp(b + half) - 1 }
}

/** The shared step, in log units, or null when the data can't tell it from the trend. */
function step(lifts: { exerciseId: string; day: number; y: number; on: boolean }[]): number | null {
  const byEx = new Map<string, typeof lifts>()
  for (const l of lifts) {
    const g = byEx.get(l.exerciseId)
    if (g) g.push(l)
    else byEx.set(l.exerciseId, [l])
  }
  let sxx = 0, sxy = 0
  for (const g of byEx.values()) {
    if (g.length < 5 || !g.some((l) => l.on) || !g.some((l) => !l.on)) continue
    const t = g.map((l) => l.day)
    const x = detrend(t, g.map((l) => (l.on ? 1 : 0))), y = detrend(t, g.map((l) => l.y))
    x.forEach((v, i) => { sxx += v * v; sxy += v * y[i] })
  }
  return sxx < 0.5 ? null : sxy / sxx
}

/** What is left of `v` after its straight line over time. */
function detrend(t: number[], v: number[]): number[] {
  const n = t.length
  const mt = t.reduce((a, b) => a + b, 0) / n, mv = v.reduce((a, b) => a + b, 0) / n
  const stt = t.reduce((a, x) => a + (x - mt) ** 2, 0)
  const slope = stt ? t.reduce((a, x, i) => a + (x - mt) * (v[i] - mv), 0) / stt : 0
  return v.map((x, i) => x - mv - slope * (t[i] - mt))
}

export interface PeriodResult {
  what: Supplement
  verdict: 'positive' | 'negative' | 'unclear' | 'too-few'
  /** Workouts on each side. */
  with: number
  without: number
  comparison?: Comparison
  /** One entry per week with a workout, oldest first, for the strip. */
  weeks: { start: string; state: PeriodState }[]
}

export function comparePeriods(what: Supplement, sessions: Session[], sets: SetEntry[], intake: IntakeDay[], food: FoodEntry[], weekStart: (d: Date) => string, today = localDate()): PeriodResult {
  const taken = takenDays(what, intake, food)
  const lifts = bestPerSession(sessions, sets)
  const states = new Map([...new Set(lifts.map((l) => l.date))].map((d) => [d, stateOn(what, taken, d)]))
  const perSession = new Map(lifts.map((l) => [l.sessionId, l.date]))
  const count = (s: PeriodState) => [...perSession.values()].filter((d) => states.get(d) === s)
  const on = count('with'), off = count('without')
  const weekOf = (d: string) => weekStart(new Date(`${d}T12:00`))
  const spread = (l: string[]) => new Set(l.map(weekOf)).size

  const start = weekOf(today)
  const weeks = Array.from({ length: 16 }, (_, i) => addDays(start, -7 * (15 - i))).map((ws) => {
    // The state in the middle of the week, trained or not.
    const mid = addDays(ws, 3)
    return { start: ws, state: stateOn(what, taken, mid > today ? today : mid) }
  })
  const base = { what, with: on.length, without: off.length, weeks }
  const enough = on.length >= MIN_SESSIONS && off.length >= MIN_SESSIONS && spread(on) >= MIN_WEEKS && spread(off) >= MIN_WEEKS
  const comparison = enough ? compare(lifts.flatMap((l) => { const s = states.get(l.date); return s ? [{ ...l, on: s === 'with' }] : [] })) : null
  if (!comparison) return { ...base, verdict: 'too-few' }
  return { ...base, comparison, verdict: comparison.low > 0 ? 'positive' : comparison.high < 0 ? 'negative' : 'unclear' }
}
