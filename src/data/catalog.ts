import raw from './exercises.json'
import type { Exercise, RoutineDay } from '../types'

export const EXERCISES = raw as Exercise[]
const byId = new Map(EXERCISES.map((e) => [e.id, e]))

const custom = new Map<string, Exercise>()

/** Make a person's own exercises resolvable everywhere (stats, workout, summary). */
export function registerCustomExercises(list: Exercise[] = []): void {
  custom.clear()
  for (const e of list) custom.set(e.id, e)
}

export function customExercises(): Exercise[] {
  return [...custom.values()]
}

export function getExercise(id: string): Exercise {
  const ex = byId.get(id) ?? custom.get(id)
  if (!ex) throw new Error(`Unknown exercise: ${id}`)
  return ex
}

export function hasExercise(id: string): boolean {
  return byId.has(id) || custom.has(id)
}

/** The day after the last one finished, wrapping around. Unknown ids (e.g. after a profile change) restart the cycle. */
export function nextRoutineDay(routine: RoutineDay[], lastDayId: string | undefined): RoutineDay {
  const i = routine.findIndex((d) => d.id === lastDayId)
  return routine[(i + 1) % routine.length]
}

export function findRoutineDay(routine: RoutineDay[], id: string): RoutineDay | undefined {
  return routine.find((d) => d.id === id)
}
