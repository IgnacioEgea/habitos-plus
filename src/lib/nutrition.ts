import { ageFrom } from '../db/profiles'
import type { Food } from '../data/foods'
import type { FoodEntry, Meal, Nutrients, Profile } from '../types'

export const MEALS: Meal[] = ['breakfast', 'lunch', 'snack', 'dinner']
export type Range = [number, number]

export const ZERO: Nutrients = { kcal: 0, protein: 0, carbs: 0, fat: 0 }

export function nutrientsFor(food: Pick<Food, 'per100'>, grams: number): Nutrients {
  const [kcal, protein, carbs, fat] = food.per100.map((v) => (v * grams) / 100)
  return { kcal, protein, carbs, fat }
}

export function sum(list: Nutrients[]): Nutrients {
  return list.reduce((a, b) => ({ kcal: a.kcal + b.kcal, protein: a.protein + b.protein, carbs: a.carbs + b.carbs, fat: a.fat + b.fat }), ZERO)
}

/** Physical activity levels used by EFSA. Without an answer the range covers low to moderate. */
const PAL: Record<NonNullable<Profile['activity']> | 'unknown', Range> = {
  low: [1.4, 1.6], medium: [1.6, 1.8], high: [1.8, 2.0], unknown: [1.4, 1.8],
}

export interface Targets {
  kcal: Range
  protein: Range
  carbs: Range
  fat: Range
}

export type TargetResult = { ok: true; targets: Targets; cautious: boolean } | { ok: false; why: 'missing' | 'minor' }

type Body = Pick<Profile, 'weightKg' | 'heightCm' | 'birthYear' | 'sex' | 'goal' | 'activity'>

const round = (r: Range, step: number): Range => [Math.round(r[0] / step) * step, Math.round(r[1] / step) * step]

/**
 * Daily guide, always as a range: resting energy (Mifflin-St Jeor) × activity
 * level, nudged by the goal. Nothing for under-18s, and never a deficit for
 * someone already underweight or below their resting energy.
 */
export function targetsFor(p: Body, now = new Date()): TargetResult {
  const age = ageFrom(p.birthYear, now)
  if (age !== undefined && age < 18) return { ok: false, why: 'minor' }
  if (age === undefined || !p.weightKg || !p.heightCm) return { ok: false, why: 'missing' }

  const base = 10 * p.weightKg + 6.25 * p.heightCm - 5 * age
  // The equation needs sex; without it, the range spans both versions.
  const rest: Range = p.sex === 'male' ? [base + 5, base + 5] : p.sex === 'female' ? [base - 161, base - 161] : [base - 161, base + 5]
  const pal = PAL[p.activity ?? 'unknown']
  let kcal: Range = [rest[0] * pal[0], rest[1] * pal[1]]

  const m2 = (p.heightCm / 100) ** 2
  const cautious = p.goal === 'fatLoss' && p.weightKg / m2 < 18.5
  if (p.goal === 'fatLoss' && !cautious) kcal = [Math.max(rest[1], kcal[0] * 0.8), kcal[1] * 0.9]
  if (p.goal === 'hypertrophy') kcal = [kcal[0] * 1.05, kcal[1] * 1.1]
  kcal = round(kcal, 50)
  // Rounding must not undo the floor, nor flip the range for a very narrow one.
  if (kcal[1] <= kcal[0]) kcal[1] = kcal[0] + 100

  // Body weight counts up to a BMI of 30, so the protein guide doesn't run away.
  const kg = Math.min(p.weightKg, 30 * m2)
  const perKg: Range = p.goal === 'general' || p.goal === 'endurance' ? [1.2, 1.6] : [1.6, 2.2]
  return {
    ok: true,
    cautious,
    targets: {
      kcal,
      protein: round([kg * perKg[0], kg * perKg[1]], 5),
      carbs: round([(kcal[0] * 0.45) / 4, (kcal[1] * 0.6) / 4], 5),
      fat: round([(kcal[0] * 0.2) / 9, (kcal[1] * 0.35) / 9], 5),
    },
  }
}

/** Litres from drinks: EFSA's adequate intake minus the fifth that comes with food. */
export function waterGoal(sex: Profile['sex']): Range {
  return sex === 'male' ? [2, 2] : sex === 'female' ? [1.6, 1.6] : [1.6, 2]
}

export const GLASS_ML = 250

/** Foods logged lately, most recent first, without repeats. */
export function recentFoodIds(entries: FoodEntry[], max = 20): string[] {
  const out: string[] = []
  for (const e of [...entries].sort((a, b) => b.createdAt.localeCompare(a.createdAt))) {
    if (!out.includes(e.foodId)) out.push(e.foodId)
    if (out.length === max) break
  }
  return out
}

export interface DayTotal { date: string; total: Nutrients; /** At least two different meals: enough to count in an average. */ full: boolean }

export function dayTotals(entries: FoodEntry[], dates: string[]): DayTotal[] {
  return dates.map((date) => {
    const mine = entries.filter((e) => e.date === date)
    return { date, total: sum(mine), full: new Set(mine.map((e) => e.meal)).size >= 2 }
  })
}
