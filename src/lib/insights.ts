import { localDate } from './dates'
import { tQuantile } from './tdist'
import type { HabitDay, Session, SetEntry } from '../types'

/** Honesty thresholds: below these the app says "not enough data yet". */
export const MIN_HABIT_DAYS = 21
export const MIN_LINKED_SESSIONS = 12
export const MIN_PER_GROUP = 4
/** An exercise needs this many sessions before its trend can be estimated. */
const MIN_SESSIONS_PER_EXERCISE = 4

export type HabitKey = 'sleep' | 'caffeine' | 'steps' | 'mood' | 'energy'

/** Each habit becomes a yes/no comparison that a person can read in one line. */
export const HABIT_SPLITS: { key: HabitKey; test: (h: HabitDay) => boolean | undefined }[] = [
  { key: 'sleep', test: (h) => (h.sleepHours === undefined ? undefined : h.sleepHours > 7) },
  { key: 'caffeine', test: (h) => (h.caffeineCups === undefined ? undefined : h.caffeineCups >= 2) },
  { key: 'steps', test: (h) => (h.steps === undefined ? undefined : h.steps >= 8000) },
  { key: 'mood', test: (h) => (h.mood === undefined ? undefined : h.mood >= 4) },
  { key: 'energy', test: (h) => (h.energy === undefined ? undefined : h.energy >= 4) },
]

export interface SessionScore {
  sessionId: string
  date: string
  /** Performance relative to your own trend, as a fraction (0.03 = 3 % above trend). */
  score: number
}

/**
 * How well each session went compared with your own progress line.
 * For every exercise: fit log(best e1RM) against time (least squares) so normal
 * progression isn't mistaken for a good day, then average the residuals of the
 * exercises done in that session.
 */
export function sessionScores(sessions: Session[], sets: SetEntry[]): SessionScore[] {
  const day = new Map(sessions.map((s) => [s.id, s]))
  // best e1RM per (exercise, session)
  const best = new Map<string, Map<string, number>>()
  for (const x of sets) {
    if (!day.has(x.sessionId)) continue
    // Epley without the 12-rep cutoff: it's a poor absolute 1RM for high reps, but here an
    // exercise is only compared with itself, and dropping high-rep sets would discard the good days.
    if (x.weightKg <= 0 || x.reps <= 0) continue
    const v = x.weightKg * (1 + x.reps / 30)
    const m = best.get(x.exerciseId) ?? new Map<string, number>()
    m.set(x.sessionId, Math.max(m.get(x.sessionId) ?? 0, v))
    best.set(x.exerciseId, m)
  }
  const residuals = new Map<string, number[]>()
  for (const perSession of best.values()) {
    if (perSession.size < MIN_SESSIONS_PER_EXERCISE) continue
    const pts = [...perSession.entries()].map(([sid, v]) => ({ sid, t: Date.parse(day.get(sid)!.startedAt) / 864e5, y: Math.log(v) }))
    const mt = mean(pts.map((p) => p.t)), my = mean(pts.map((p) => p.y))
    const sxx = pts.reduce((s, p) => s + (p.t - mt) ** 2, 0)
    const slope = sxx ? pts.reduce((s, p) => s + (p.t - mt) * (p.y - my), 0) / sxx : 0
    for (const p of pts) {
      const r = Math.exp(p.y - (my + slope * (p.t - mt))) - 1
      residuals.set(p.sid, [...(residuals.get(p.sid) ?? []), r])
    }
  }
  return [...residuals.entries()]
    .map(([sid, rs]) => ({ sessionId: sid, date: localDate(new Date(day.get(sid)!.startedAt)), score: mean(rs) }))
    .sort((a, b) => a.date.localeCompare(b.date))
}

export interface HabitEffect {
  key: HabitKey
  nYes: number
  nNo: number
  /** Mean score difference (yes − no), as a fraction. */
  diff: number
  low: number
  high: number
  verdict: 'positive' | 'negative' | 'unclear' | 'too-few'
}

export interface InsightsResult {
  ready: boolean
  habitDays: number
  linkedSessions: number
  missingDays: number
  missingSessions: number
  effects: HabitEffect[]
}

export function analyse(sessions: Session[], sets: SetEntry[], habits: HabitDay[]): InsightsResult {
  const byDate = new Map(habits.map((h) => [h.date, h]))
  const scores = sessionScores(sessions, sets).filter((s) => byDate.has(s.date))
  const habitDays = habits.length
  const missingDays = Math.max(0, MIN_HABIT_DAYS - habitDays)
  const missingSessions = Math.max(0, MIN_LINKED_SESSIONS - scores.length)
  const ready = missingDays === 0 && missingSessions === 0

  const effects: HabitEffect[] = ready
    ? HABIT_SPLITS.map(({ key, test }) => {
        const yes: number[] = [], no: number[] = []
        for (const s of scores) {
          const g = test(byDate.get(s.date)!)
          if (g === true) yes.push(s.score)
          else if (g === false) no.push(s.score)
        }
        return { key, ...welch(yes, no) }
      })
    : []
  return { ready, habitDays, linkedSessions: scores.length, missingDays, missingSessions, effects }
}

/** Difference in means with a 95 % Welch t interval. */
export function welch(yes: number[], no: number[]): Omit<HabitEffect, 'key'> {
  const nYes = yes.length, nNo = no.length
  if (nYes < MIN_PER_GROUP || nNo < MIN_PER_GROUP) return { nYes, nNo, diff: 0, low: 0, high: 0, verdict: 'too-few' }
  const v1 = variance(yes) / nYes, v0 = variance(no) / nNo
  const se = Math.sqrt(v1 + v0)
  const df = (v1 + v0) ** 2 / (v1 ** 2 / (nYes - 1) + v0 ** 2 / (nNo - 1))
  const diff = mean(yes) - mean(no)
  const half = tQuantile(0.975, df) * se
  const low = diff - half, high = diff + half
  return { nYes, nNo, diff, low, high, verdict: low > 0 ? 'positive' : high < 0 ? 'negative' : 'unclear' }
}

function mean(xs: number[]): number {
  return xs.reduce((a, b) => a + b, 0) / xs.length
}
function variance(xs: number[]): number {
  const m = mean(xs)
  return xs.reduce((s, x) => s + (x - m) ** 2, 0) / (xs.length - 1)
}
