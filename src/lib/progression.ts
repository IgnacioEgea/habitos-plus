import type { Exercise, Level, RoutineSlot, SetEntry } from '../types'

export interface SetTarget {
  weightKg: number
  reps: number
  /** Why this target was chosen, as an i18n key. */
  reason: 'first-time' | 'add-weight' | 'add-reps' | 'repeat'
}

/**
 * Double progression: stay at a weight and add reps until every set reaches the
 * top of the range, then add one increment and drop back to the bottom.
 * Bodyweight exercises (increment 0) only progress in reps.
 */
export function nextTarget(ex: Exercise, slot: RoutineSlot, lastSets: SetEntry[], level: Level = 'beginner'): SetTarget {
  if (lastSets.length === 0) {
    return { weightKg: slot.startKg ?? startWeight(ex, level), reps: slot.repMin, reason: 'first-time' }
  }
  // Use the heaviest weight that was used last time as the reference.
  const weight = Math.max(...lastSets.map((s) => s.weightKg))
  const atWeight = lastSets.filter((s) => s.weightKg === weight)
  const minReps = Math.min(...atWeight.map((s) => s.reps))
  const allTopped = atWeight.length >= slot.sets && minReps >= slot.repMax

  if (allTopped && ex.incrementKg > 0) {
    return { weightKg: round(weight + ex.incrementKg), reps: slot.repMin, reason: 'add-weight' }
  }
  if (minReps < slot.repMax) {
    return { weightKg: weight, reps: Math.max(slot.repMin, minReps + 1), reason: 'add-reps' }
  }
  return { weightKg: weight, reps: slot.repMax, reason: 'repeat' }
}

/** Epley estimate; unreliable above ~12 reps, so those sets are ignored. */
export function estimated1RM(weightKg: number, reps: number): number {
  if (reps <= 0 || reps > 12 || weightKg <= 0) return 0
  return reps === 1 ? weightKg : weightKg * (1 + reps / 30)
}

export function volume(sets: Pick<SetEntry, 'weightKg' | 'reps'>[]): number {
  return sets.reduce((sum, s) => sum + s.weightKg * s.reps, 0)
}

/** Catalog start loads assume a beginner; scale up for experience, snapped to the exercise's step. */
const LEVEL_FACTOR: Record<Level, number> = { beginner: 1, intermediate: 1.3, advanced: 1.6 }
export function startWeight(ex: Exercise, level: Level): number {
  if (ex.incrementKg === 0) return 0
  return round(Math.round((ex.startKg * LEVEL_FACTOR[level]) / ex.incrementKg) * ex.incrementKg)
}

function round(n: number): number {
  return Math.round(n * 100) / 100
}
