import type { GoalItem, IntakeDay, Profile, Session, SetEntry } from '../types'
import { ageFrom } from '../db/profiles'
import { localDate } from './dates'
import { addDays } from './plan'
import { e1rmSeries } from './stats'
import { tQuantile } from './tdist'

export interface Point { date: string; value: number }

const DAY = 864e5
const noon = (iso: string) => new Date(`${iso}T12:00`).getTime()
export const daysBetween = (a: string, b: string) => Math.round((noon(b) - noon(a)) / DAY)

export function weightPoints(days: IntakeDay[]): Point[] {
  return days.filter((d) => d.weightKg !== undefined).map((d) => ({ date: d.date, value: d.weightKg! })).sort((a, b) => a.date.localeCompare(b.date))
}

/** Best estimated 1RM of each session. */
export function liftPoints(exerciseId: string, sessions: Session[], sets: SetEntry[]): Point[] {
  return e1rmSeries(exerciseId, sessions, sets).map((p) => ({ date: p.date, value: p.e1rm }))
}

/** How far back each trend looks, and the least data it needs. */
export const RULES = {
  weight: { window: 42, min: 8, span: 14 },
  lift: { window: 84, min: 5, span: 21 },
} as const

/** Nothing is projected further than this: trends don't stay straight for that long. */
export const HORIZON = 182
/** With nothing new for this long, the trend is old news. */
const STALE = 21
/** 80 % range: right about 8 times out of 10 if the trend holds. */
const LEVEL = 0.9

export interface Trend {
  /** Change per week, with its 80 % range. */
  perWeek: number
  low: number
  high: number
  /** Trend and half-width of its range, `day` days from today. */
  at: (day: number) => number
  half: (day: number) => number
}

/**
 * Straight line through the recent points. Neighbouring points tend to miss in
 * the same direction (a salty dinner lasts two days), which makes a plain fit
 * overconfident, so the error grows with the lag-1 correlation of the misses.
 */
export function fitTrend(points: Point[], today: string): Trend | null {
  const n = points.length
  if (n < 3) return null
  const xs = points.map((p) => daysBetween(today, p.date)), ys = points.map((p) => p.value)
  const mx = xs.reduce((a, b) => a + b, 0) / n, my = ys.reduce((a, b) => a + b, 0) / n
  const sxx = xs.reduce((a, x) => a + (x - mx) ** 2, 0)
  if (sxx === 0) return null
  const slope = xs.reduce((a, x, i) => a + (x - mx) * (ys[i] - my), 0) / sxx
  const res = ys.map((y, i) => y - my - slope * (xs[i] - mx))
  const sse = res.reduce((a, r) => a + r * r, 0)
  const rho = sse > 0 ? Math.min(0.8, Math.max(0, res.slice(1).reduce((a, r, i) => a + r * res[i], 0) / sse)) : 0
  const s = Math.sqrt((sse / (n - 2)) * ((1 + rho) / (1 - rho)))
  const t = tQuantile(LEVEL, n - 2)
  const margin = (t * s) / Math.sqrt(sxx)
  return {
    perWeek: slope * 7, low: (slope - margin) * 7, high: (slope + margin) * 7,
    at: (d) => my + slope * (d - mx),
    half: (d) => t * s * Math.sqrt(1 / n + (d - mx) ** 2 / sxx),
  }
}

export type GoalState =
  | 'reached'
  | 'few' // not enough data yet
  | 'stale' // nothing logged lately
  | 'away' // clearly moving the other way
  | 'slow' // even the best case takes longer than the horizon
  | 'unclear' // could get there, could also not
  | 'dated' // both ends of the range get there

export type DeadlineState = 'ok' | 'tight' | 'late'

export interface Projection {
  state: GoalState
  /** Points used by the trend. */
  points: Point[]
  current?: number
  trend?: Trend
  /** Still to log before there is a trend. */
  missing?: { points: number; days: number }
  early?: string
  late?: string
  deadline?: DeadlineState
  /** Weekly change needed to make the deadline. */
  needed?: number
  /** 0–1 from where it started to the target. */
  progress: number
}

const clamp01 = (x: number) => Math.min(1, Math.max(0, x))

export function project(goal: GoalItem, all: Point[], today = localDate()): Projection {
  const rule = RULES[goal.kind]
  const dir = goal.target >= goal.start ? 1 : -1
  const past = all.filter((p) => p.date <= today)
  const points = past.filter((p) => daysBetween(p.date, today) <= rule.window)
  const enough = points.length >= rule.min && daysBetween(points[0].date, points.at(-1)!.date) >= rule.span
  const trend = (enough && fitTrend(points, today)) || undefined
  const last = past.at(-1)
  const lastDay = last ? -daysBetween(last.date, today) : 0

  // One lift is an achievement; one weigh-in can be a thirsty morning, so weight goes by its trend.
  const sinceSet = past.filter((p) => p.date >= goal.startDate).map((p) => p.value)
  const best = goal.kind === 'lift' && sinceSet.length ? Math.max(...sinceSet) : undefined
  const current = best ?? (trend ? trend.at(lastDay) : last?.value)
  const there = current !== undefined && (goal.target - current) * dir <= 0 && (goal.kind === 'lift' ? best !== undefined : !!trend)
  const progress = current === undefined || goal.target === goal.start ? 0 : clamp01((current - goal.start) / (goal.target - goal.start))
  const base = { points, current, progress }

  if (there) return { ...base, state: 'reached', trend, progress: 1 }
  if (last && -lastDay > STALE) return { ...base, state: 'stale' }
  if (!trend) {
    const span = points.length ? daysBetween(points[0].date, today) : 0
    return { ...base, state: 'few', missing: { points: Math.max(0, rule.min - points.length), days: Math.max(0, rule.span - span) } }
  }

  // First day each edge of the range touches the target.
  let early: number | undefined, late: number | undefined
  for (let d = 0; d <= HORIZON && late === undefined; d++) {
    const gap = (goal.target - trend.at(d)) * dir
    if (early === undefined && gap <= trend.half(d)) early = d
    if (gap <= -trend.half(d)) late = d
  }
  const bestPace = dir > 0 ? trend.high : -trend.low
  const state: GoalState = bestPace <= 0 ? 'away' : early === undefined ? 'slow' : late === undefined ? 'unclear' : 'dated'
  const out: Projection = { ...base, state, trend }
  if (state === 'dated' || state === 'unclear') out.early = addDays(today, early!)
  if (state === 'dated') out.late = addDays(today, late!)
  if (goal.deadline) {
    const left = daysBetween(today, goal.deadline)
    out.deadline = left < 0 || !out.early || out.early > goal.deadline ? 'late' : out.late && out.late <= goal.deadline ? 'ok' : 'tight'
    if (left >= 7) out.needed = ((goal.target - trend.at(0)) / left) * 7
  }
  return out
}

/**
 * Weekly change of body weight, as a share of it, above which a goal gets a
 * warning: 1 % losing (Helms 2014), 0.5 % gaining (Iraki 2019).
 */
export const MAX_RATE = { lose: 0.01, gain: 0.005 } as const

export type GoalIssue = 'same' | 'minor' | 'underweight' | 'past' | 'fast' | 'heavy'

/** Problems with a new goal. All but 'fast' and 'heavy' stop it from being saved. */
export function checkGoal(g: Pick<GoalItem, 'kind' | 'start' | 'target' | 'deadline'>, p: Pick<Profile, 'heightCm' | 'birthYear'>, today = localDate()): GoalIssue | null {
  if (Math.abs(g.target - g.start) < 0.05) return 'same'
  if (g.deadline && g.deadline <= today) return 'past'
  if (g.kind === 'lift') return g.target > g.start * 1.5 ? 'heavy' : null
  const age = ageFrom(p.birthYear, new Date(noon(today)))
  const losing = g.target < g.start
  if (age !== undefined && age < 18) return 'minor'
  if (losing && p.heightCm && g.target / (p.heightCm / 100) ** 2 < 18.5) return 'underweight'
  if (g.deadline) {
    const rate = Math.abs(g.target - g.start) / g.start / (daysBetween(today, g.deadline) / 7)
    if (rate > (losing ? MAX_RATE.lose : MAX_RATE.gain)) return 'fast'
  }
  return null
}

export const blocks = (i: GoalIssue | null) => i !== null && i !== 'fast' && i !== 'heavy'
