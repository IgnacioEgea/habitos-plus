import { registerCustomExercises } from '../data/catalog'
import type { Equipment, Exercise, Profile, RoutineDay, RoutineSlot } from '../types'
import type { Group } from '../data/groups'
import { generateRoutine } from './routine'

export const MAX_DAYS = 7

export function isCustom(p: Pick<Profile, 'mode'>): boolean {
  return p.mode === 'custom'
}

export function usesRestTimer(p: Pick<Profile, 'mode' | 'restTimer'>): boolean {
  return p.restTimer ?? !isCustom(p)
}

/** The routine the person trains with: their own one, or the generated one. */
export function routineFor(p: Profile): RoutineDay[] {
  registerCustomExercises(p.customExercises)
  return isCustom(p) ? p.customRoutine ?? [] : generateRoutine(p)
}

export function newDay(index: number): RoutineDay {
  const name = { es: `Día ${index + 1}`, en: `Day ${index + 1}` }
  return { id: `day-${crypto.randomUUID()}`, name, slots: [] }
}

export function defaultSlot(exerciseId: string): RoutineSlot {
  return { exerciseId, role: 'secondary', sets: 3, repMin: 8, repMax: 12, restSec: 90 }
}

const GROUP_PATTERN: Record<Group, Exercise['pattern']> = {
  chest: 'horizontal-push', back: 'horizontal-pull', shoulders: 'vertical-push',
  legs: 'squat', arms: 'biceps', core: 'core',
}

export function makeCustomExercise(name: string, group: Group, equipment: Equipment): Exercise {
  const n = name.trim()
  return {
    id: `custom-${crypto.randomUUID()}`,
    pattern: GROUP_PATTERN[group],
    name: { es: n, en: n },
    muscles: [],
    equipment,
    level: 'beginner',
    incrementKg: equipment === 'bodyweight' ? 0 : 2.5,
    startKg: 0,
    technique: { es: '', en: '' },
    alternatives: [],
  }
}

/** A guided routine copied as a starting point for writing your own. */
export function copyRoutine(days: RoutineDay[]): RoutineDay[] {
  return days.map((d) => ({ ...d, slots: d.slots.map((s) => ({ ...s })) }))
}

/** A routine can be saved when it has at least one day and every day has an exercise. */
export function routineValid(days: RoutineDay[]): boolean {
  return days.length > 0 && days.every((d) => d.slots.length > 0 && d.name.es.trim() !== '')
}
