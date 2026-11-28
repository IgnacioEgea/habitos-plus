import { getExercise } from '../data/catalog'
import { SCHEMA_VERSION, type ExportFile } from '../db/db'
import { localDate } from './dates'
import { nextTarget, startWeight } from './progression'
import { generateRoutine } from './routine'
import type { HabitDay, Profile, Session, SetEntry } from '../types'

/**
 * Effects baked into the synthetic data, as a fraction of performance.
 * The README compares these with what the analysis recovers.
 */
export const PLANTED = {
  sleep: 0.05, // slept more than 7 h → ≈ +5 %
  caffeine: 0.015, // 2+ coffees → slight boost
  steps: 0, // no effect at all
  mood: 0, // no direct effect
  energy: 0, // no direct effect, but energy follows sleep, so expect a spurious-looking link
} as const

export const DEMO_SEED = 42
export const DEMO_WEEKS = 12

/** Small, fast, seedable PRNG (mulberry32). */
function prng(seed: number) {
  let a = seed >>> 0
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  const normal = (mu = 0, sd = 1) => {
    const u = Math.max(next(), 1e-12), v = next()
    return mu + sd * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v)
  }
  const uuid = () => 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = Math.floor(next() * 16)
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16)
  })
  return { next, normal, uuid }
}

const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x))

/**
 * Twelve weeks of a 4-day routine ending yesterday, generated with the app's own
 * routine and progression rules. Same seed → same data (dates shift with today).
 */
export function generateDemo(today = new Date(), seed = DEMO_SEED): ExportFile {
  const r = prng(seed)
  const end = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1)
  const start = new Date(end.getFullYear(), end.getMonth(), end.getDate() - DEMO_WEEKS * 7 + 1)
  const stamp = (d: Date) => d.toISOString()
  const rec = (d: Date) => ({ id: r.uuid(), createdAt: stamp(d), updatedAt: stamp(d) })

  const profile: Profile = { ...rec(start), name: 'Alex', birthYear: today.getFullYear() - 29, heightCm: 178, weightKg: 78, sex: 'male', goal: 'hypertrophy', daysPerWeek: 4, level: 'intermediate', equipment: ['barbell', 'dumbbell', 'machine', 'cable', 'bodyweight'] }
  const routine = generateRoutine(profile)
  const sessions: Session[] = [], sets: SetEntry[] = [], habits: HabitDay[] = []
  const lastSets = new Map<string, SetEntry[]>()
  /** Underlying strength per exercise (estimated 1RM), growing slowly. */
  const trueMax = new Map<string, number>()
  let dayIdx = 0

  for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
    // --- habits (people forget a check-in now and then)
    const sleep = clamp(Math.round(r.normal(7.1, 0.85) * 2) / 2, 4.5, 9.5)
    const caffeine = clamp(Math.round(r.normal(1.5, 1)), 0, 5)
    const steps = clamp(Math.round(r.normal(8500, 2800) / 500) * 500, 1500, 20000)
    const energy = clamp(Math.round(3 + 0.8 * (sleep - 7) + r.normal(0, 0.8)), 1, 5)
    const mood = clamp(Math.round(r.normal(3.4, 0.9)), 1, 5)
    const morning = new Date(d); morning.setHours(8, 15)
    if (r.next() < 0.92) {
      habits.push({ ...rec(morning), date: localDate(d), sleepHours: sleep, caffeineCups: caffeine, steps, mood, energy })
    }

    // --- training: Mon, Tue, Thu, Sat with the odd skipped day
    if (![1, 2, 4, 6].includes(d.getDay()) || r.next() < 0.06) continue
    const day = routine[dayIdx++ % routine.length]
    const t0 = new Date(d); t0.setHours(18, Math.floor(r.next() * 60))
    const session: Session = { ...rec(t0), routineDayId: day.id, startedAt: stamp(t0), endedAt: stamp(new Date(t0.getTime() + (50 + r.next() * 25) * 60000)) }
    sessions.push(session)

    const weeks = (d.getTime() - start.getTime()) / (7 * 864e5)
    const dayForm = 1
      + (sleep > 7 ? PLANTED.sleep : 0)
      + (caffeine >= 2 ? PLANTED.caffeine : 0)
      + r.normal(0, 0.03) // ordinary day-to-day noise

    let tick = t0.getTime()
    for (const slot of day.slots) {
      const ex = getExercise(slot.exerciseId)
      const target = nextTarget(ex, slot, lastSets.get(ex.id) ?? [], profile.level)
      if (!trueMax.has(ex.id)) trueMax.set(ex.id, Math.max(1, startWeight(ex, profile.level)) * (1 + (slot.repMin + 2) / 30))
      const capacity = trueMax.get(ex.id)! * (1 + 0.005 * weeks) * dayForm
      const done: SetEntry[] = []
      for (let i = 0; i < slot.sets; i++) {
        let reps: number
        if (target.weightKg > 0) {
          const possible = 30 * (capacity / target.weightKg - 1) - 0.7 * i // fatigue across sets
          reps = clamp(Math.floor(possible), 1, target.reps + 2)
        } else {
          reps = clamp(Math.round(target.reps + r.normal(0, 1) - 0.5 * i), 1, slot.repMax + 3)
        }
        tick += (slot.restSec + 40) * 1000
        const at = new Date(tick)
        const s: SetEntry = { ...rec(at), sessionId: session.id, exerciseId: ex.id, setIndex: i, weightKg: target.weightKg, reps, performedAt: stamp(at) }
        sets.push(s); done.push(s)
      }
      lastSets.set(ex.id, done)
    }
  }
  return { app: 'habitos-plus', schemaVersion: SCHEMA_VERSION, exportedAt: stamp(today), profile: [profile], sessions, sets, habits }
}
