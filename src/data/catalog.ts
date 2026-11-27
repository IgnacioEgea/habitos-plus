import raw from './exercises.json'
import type { Exercise, RoutineDay } from '../types'

export const EXERCISES = raw as Exercise[]
const byId = new Map(EXERCISES.map((e) => [e.id, e]))

export function getExercise(id: string): Exercise {
  const ex = byId.get(id)
  if (!ex) throw new Error(`Unknown exercise: ${id}`)
  return ex
}

/** Placeholder 3-day split until the routine builder lands (step B). */
export const ROUTINE: RoutineDay[] = [
  {
    id: 'push',
    name: { es: 'Empuje', en: 'Push' },
    slots: [
      { exerciseId: 'bench-press', sets: 3, repMin: 6, repMax: 10, restSec: 150 },
      { exerciseId: 'overhead-press', sets: 3, repMin: 6, repMax: 10, restSec: 120 },
      { exerciseId: 'lateral-raise', sets: 3, repMin: 10, repMax: 15, restSec: 60 },
    ],
  },
  {
    id: 'pull',
    name: { es: 'Tirón', en: 'Pull' },
    slots: [
      { exerciseId: 'lat-pulldown', sets: 3, repMin: 8, repMax: 12, restSec: 120 },
      { exerciseId: 'barbell-row', sets: 3, repMin: 6, repMax: 10, restSec: 120 },
      { exerciseId: 'biceps-curl', sets: 3, repMin: 10, repMax: 15, restSec: 60 },
    ],
  },
  {
    id: 'legs',
    name: { es: 'Pierna', en: 'Legs' },
    slots: [
      { exerciseId: 'squat', sets: 3, repMin: 5, repMax: 8, restSec: 180 },
      { exerciseId: 'romanian-deadlift', sets: 3, repMin: 8, repMax: 12, restSec: 120 },
      { exerciseId: 'leg-curl', sets: 3, repMin: 10, repMax: 15, restSec: 60 },
    ],
  },
]

export function getRoutineDay(id: string): RoutineDay {
  return ROUTINE.find((d) => d.id === id) ?? ROUTINE[0]
}

/** The day after the last one finished, wrapping around. */
export function nextRoutineDay(lastDayId: string | undefined): RoutineDay {
  if (!lastDayId) return ROUTINE[0]
  const i = ROUTINE.findIndex((d) => d.id === lastDayId)
  return ROUTINE[(i + 1) % ROUTINE.length]
}
