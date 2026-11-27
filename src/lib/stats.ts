import { localDate } from './dates'
import { estimated1RM } from './progression'
import type { Session, SetEntry } from '../types'

/** Monday of the week containing `d`, as a local YYYY-MM-DD. */
export function weekStart(d: Date): string {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate())
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7))
  return localDate(x)
}

function addDays(iso: string, n: number): string {
  const [y, m, d] = iso.split('-').map(Number)
  return localDate(new Date(y, m - 1, d + n))
}

const sessionDay = (s: Session) => localDate(new Date(s.startedAt))

export interface WeekVolume {
  weekStart: string
  volume: number
  sessions: number
  /** The current week, still in progress. */
  partial: boolean
}

export function weeklyVolume(sessions: Session[], sets: SetEntry[], weeks = 8, now = new Date()): WeekVolume[] {
  const thisWeek = weekStart(now)
  const starts = Array.from({ length: weeks }, (_, i) => addDays(thisWeek, -7 * (weeks - 1 - i)))
  const weekOf = new Map(sessions.map((s) => [s.id, weekStart(new Date(s.startedAt))]))
  return starts.map((ws) => ({
    weekStart: ws,
    volume: sets.filter((x) => weekOf.get(x.sessionId) === ws).reduce((n, x) => n + x.weightKg * x.reps, 0),
    sessions: sessions.filter((s) => weekOf.get(s.id) === ws).length,
    partial: ws === thisWeek,
  }))
}

export interface E1rmPoint {
  date: string
  e1rm: number
  weightKg: number
  reps: number
  /** Beat every earlier session. The first session is never a record. */
  isPr: boolean
}

/** Best estimated 1RM per session for one exercise, oldest first. */
export function e1rmSeries(exerciseId: string, sessions: Session[], sets: SetEntry[]): E1rmPoint[] {
  const out: E1rmPoint[] = []
  let best = 0
  for (const s of [...sessions].sort((a, b) => a.startedAt.localeCompare(b.startedAt))) {
    const mine = sets.filter((x) => x.sessionId === s.id && x.exerciseId === exerciseId)
    let top: SetEntry | undefined
    let topVal = 0
    for (const x of mine) {
      const v = estimated1RM(x.weightKg, x.reps)
      if (v > topVal) { topVal = v; top = x }
    }
    if (!top) continue
    out.push({ date: sessionDay(s), e1rm: topVal, weightKg: top.weightKg, reps: top.reps, isPr: out.length > 0 && topVal > best })
    best = Math.max(best, topVal)
  }
  return out
}

/** Exercises with at least `min` sessions of loaded sets, heaviest (best estimated 1RM) first: usually the main lifts. */
export function trackedExercises(sets: SetEntry[], min = 2): string[] {
  const sessionsPer = new Map<string, Set<string>>()
  const top = new Map<string, number>()
  for (const x of sets) {
    if (x.weightKg <= 0) continue
    if (!sessionsPer.has(x.exerciseId)) sessionsPer.set(x.exerciseId, new Set())
    sessionsPer.get(x.exerciseId)!.add(x.sessionId)
    top.set(x.exerciseId, Math.max(top.get(x.exerciseId) ?? 0, estimated1RM(x.weightKg, x.reps)))
  }
  return [...sessionsPer.entries()]
    .filter(([, s]) => s.size >= min)
    .sort((a, b) => (top.get(b[0]) ?? 0) - (top.get(a[0]) ?? 0))
    .map(([id]) => id)
}

/**
 * Consecutive weeks hitting the weekly target. The current week only adds to
 * the streak once it's met; while in progress it doesn't break it.
 */
export function weekStreak(sessions: Session[], daysPerWeek: number, now = new Date()): number {
  const perWeek = new Map<string, number>()
  for (const s of sessions) {
    const w = weekStart(new Date(s.startedAt))
    perWeek.set(w, (perWeek.get(w) ?? 0) + 1)
  }
  let w = weekStart(now)
  let streak = (perWeek.get(w) ?? 0) >= daysPerWeek ? 1 : 0
  for (;;) {
    w = addDays(w, -7)
    if ((perWeek.get(w) ?? 0) >= daysPerWeek) streak++
    else return streak
  }
}

/** Consecutive days with a check-in, ending today (or yesterday, if today isn't logged yet). */
export function dayStreak(dates: string[], now = new Date()): number {
  const have = new Set(dates)
  let d = localDate(now)
  if (!have.has(d)) d = addDays(d, -1)
  let n = 0
  while (have.has(d)) { n++; d = addDays(d, -1) }
  return n
}

export interface ExerciseRecord {
  exerciseId: string
  e1rm: number
  weightKg: number
  reps: number
  date: string
}

/** Best estimated 1RM ever per exercise, highest first. */
export function bestLifts(sessions: Session[], sets: SetEntry[]): ExerciseRecord[] {
  const day = new Map(sessions.map((s) => [s.id, sessionDay(s)]))
  const best = new Map<string, ExerciseRecord>()
  for (const x of sets) {
    const v = estimated1RM(x.weightKg, x.reps)
    const date = day.get(x.sessionId)
    if (!v || !date) continue
    const cur = best.get(x.exerciseId)
    if (!cur || v > cur.e1rm) best.set(x.exerciseId, { exerciseId: x.exerciseId, e1rm: v, weightKg: x.weightKg, reps: x.reps, date })
  }
  return [...best.values()].sort((a, b) => b.e1rm - a.e1rm)
}
