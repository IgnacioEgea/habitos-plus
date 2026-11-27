import raw from './exercises.json'
import type { Exercise, RoutineDay } from '../types'

export const EXERCISES = raw as Exercise[]
const byId = new Map(EXERCISES.map((e) => [e.id, e]))

export function getExercise(id: string): Exercise {
  const ex = byId.get(id)
  if (!ex) throw new Error(`Unknown exercise: ${id}`)
  return ex
}

export function hasExercise(id: string): boolean {
  return byId.has(id)
}

/** The day after the last one finished, wrapping around. Unknown ids (e.g. after a profile change) restart the cycle. */
export function nextRoutineDay(routine: RoutineDay[], lastDayId: string | undefined): RoutineDay {
  const i = routine.findIndex((d) => d.id === lastDayId)
  return routine[(i + 1) % routine.length]
}

export function findRoutineDay(routine: RoutineDay[], id: string): RoutineDay | undefined {
  return routine.find((d) => d.id === id)
}
