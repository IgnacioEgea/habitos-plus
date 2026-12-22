import { getExercise } from '../data/catalog'
import { SCHEMA_VERSION, type ExportFile } from '../db/db'
import { localDate } from './dates'
import { nextTarget, startWeight } from './progression'
import { generateRoutine } from './routine'
import { findFood } from '../data/foods'
import { nutrientsFor } from './nutrition'
import type { FoodEntry, HabitDay, IntakeDay, Meal, Profile, Session, SetEntry } from '../types'

/**
 * Effects baked into the synthetic data, as a fraction of performance.
 * The README compares these with what the analysis recovers.
 */
export const PLANTED = {
  sleep: 0.05, // slept more than 7 h → ≈ +5 %
  caffeine: 0.015, // 2+ coffees → slight boost
  steps: 0, // no effect at all
  mood: 0, // no direct effect
  creatine: 0, // taken in the second half only; it doesn't do anything here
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

  const profile: Profile = { ...rec(start), name: 'Alex', birthYear: today.getFullYear() - 29, heightCm: 178, weightKg: 78, sex: 'male', activity: 'low', goal: 'hypertrophy', daysPerWeek: 4, level: 'intermediate', equipment: ['barbell', 'dumbbell', 'machine', 'cable', 'bodyweight'] }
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
  const { food, intake } = demoFood(today, seed)
  addDemoCreatine(intake, today, seed)
  addDemoWeights(intake, today, seed)
  profile.goals = [
    { id: 'demo-goal-weight', kind: 'weight', target: 80, start: 75.6, startDate: localDate(start), deadline: localDate(new Date(end.getFullYear(), end.getMonth(), end.getDate() + 84)) },
    { id: 'demo-goal-lift', kind: 'lift', exerciseId: 'incline-bench-press', target: 70, start: 58.5, startDate: localDate(start) },
  ]
  return { app: 'habitos-plus', schemaVersion: SCHEMA_VERSION, exportedAt: stamp(today), profile: [profile], sessions, sets, habits, food, ownFoods: [], intake }
}

/** Six weeks without creatine, then six with it, forgetting a day now and then. */
function addDemoCreatine(intake: IntakeDay[], today: Date, seed: number): void {
  const r = prng(seed + 3)
  for (let back = DEMO_WEEKS * 7; back >= 1; back--) {
    const creatine = back <= 42 && r.next() < 0.92
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - back, 22, 0)
    const day = intake.find((x) => x.date === localDate(d))
    if (day) day.creatine = creatine
    else intake.push({ id: r.uuid(), createdAt: d.toISOString(), updatedAt: d.toISOString(), date: localDate(d), waterMl: 0, creatine })
  }
}

/**
 * Weigh-ins on about 4 days out of 5, gaining 0.2 kg a week with day-to-day
 * water swings that carry over. Own random stream, like the meals.
 */
function addDemoWeights(intake: IntakeDay[], today: Date, seed: number): void {
  const r = prng(seed + 2)
  const total = DEMO_WEEKS * 7
  let swing = 0
  for (let back = total; back >= 1; back--) {
    swing = 0.5 * swing + r.normal(0, 0.35)
    if (r.next() > 0.8) continue
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - back, 7, 45)
    const weightKg = Math.round((78 - (0.2 * back) / 7 + swing) * 10) / 10
    const day = intake.find((x) => x.date === localDate(d))
    if (day) day.weightKg = weightKg
    else intake.push({ id: r.uuid(), createdAt: d.toISOString(), updatedAt: d.toISOString(), date: localDate(d), waterMl: 0, weightKg })
  }
}

const MENUS: Record<Meal, [string, number][][]> = {
  breakfast: [
    [['oats', 60], ['milk-semi', 250], ['banana', 120], ['blueberries', 80]],
    [['tomato-toast', 220], ['milk-coffee', 180], ['orange', 150]],
    [['yogurt-greek', 250], ['granola', 60], ['strawberries', 150]],
  ],
  lunch: [
    [['chicken-rice', 420], ['mixed-salad', 225], ['apple', 180]],
    [['lentil-stew', 400], ['bread', 60], ['orange', 150]],
    [['pasta-bolognese', 440], ['mixed-salad', 225], ['yogurt', 125]],
    [['salmon', 170], ['potato', 280], ['broccoli', 200], ['olive-oil', 10]],
  ],
  snack: [
    [['whey', 30], ['banana', 120], ['almonds', 30]],
    [['ham-cheese-roll', 155]],
    [['yogurt-greek', 125], ['walnuts', 30], ['apple', 180]],
  ],
  dinner: [
    [['spanish-omelette', 230], ['mixed-salad', 225], ['bread', 60]],
    [['cod', 180], ['sweet-potato', 250], ['green-beans', 200], ['olive-oil', 10]],
    [['tuna-salad', 280], ['bread', 90], ['yogurt', 125]],
    [['turkey-breast', 170], ['couscous', 230], ['courgette', 200], ['olive-oil', 10]],
  ],
}

/**
 * Three weeks of meals, plus today's breakfast. Uses its own random stream so the
 * training data, and the numbers quoted in the README, stay exactly the same.
 */
function demoFood(today: Date, seed: number): { food: FoodEntry[]; intake: IntakeDay[] } {
  const r = prng(seed + 1)
  const food: FoodEntry[] = [], intake: IntakeDay[] = []
  const hours: Record<Meal, number> = { breakfast: 8, lunch: 14, snack: 18, dinner: 21 }
  for (let back = 21; back >= 0; back--) {
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - back)
    const date = localDate(d)
    for (const meal of Object.keys(MENUS) as Meal[]) {
      const menu = MENUS[meal][Math.floor(r.next() * MENUS[meal].length)]
      const skip = r.next() < 0.08
      if (back === 0 ? meal !== 'breakfast' : skip) continue
      menu.forEach(([id, base], i) => {
        // Menus are written for a smaller appetite than the demo person's.
        const grams = id === 'whey' ? base : Math.round((base * 1.22) / 5) * 5
        const f = findFood(id)!
        const at = new Date(d); at.setHours(hours[meal], 10 + i)
        const iso = at.toISOString()
        food.push({ id: r.uuid(), createdAt: iso, updatedAt: iso, date, meal, foodId: id, name: f.name, grams, servingG: f.serving.g, ...nutrientsFor(f, grams) })
      })
    }
    const night = new Date(d); night.setHours(back === 0 ? 9 : 22, 0)
    const iso = night.toISOString()
    intake.push({ id: r.uuid(), createdAt: iso, updatedAt: iso, date, waterMl: back === 0 ? 500 : 250 * Math.round(clamp(r.normal(7, 1.4), 3, 11)), creatine: back === 0 ? false : r.next() < 0.85 })
  }
  return { food, intake }
}
