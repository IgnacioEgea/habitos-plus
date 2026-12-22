import type { RoutineDay, SetEntry } from '../types'

export interface Position {
  exIndex: number
  setIndex: number
  /** "Machine busy" swaps, by slot index → exercise id actually used. */
  swaps: Record<number, string>
  /** Every planned set is already logged. */
  complete: boolean
}

/**
 * Where a workout stands, worked out from the sets logged so far. Used to pick up
 * a workout after the app was closed and to step back when a set is undone.
 */
export function positionFrom(day: RoutineDay, sets: SetEntry[]): Position {
  const left = [...sets].sort((a, b) => a.performedAt.localeCompare(b.performedAt))
  const swaps: Record<number, string> = {}
  for (let i = 0; i < day.slots.length; i++) {
    const slot = day.slots[i]
    let done = 0
    while (done < slot.sets) {
      const k = left.findIndex((s) => (s.plannedExerciseId ?? s.exerciseId) === slot.exerciseId)
      if (k < 0) break
      const [s] = left.splice(k, 1)
      if (s.exerciseId !== slot.exerciseId) swaps[i] = s.exerciseId
      else delete swaps[i]
      done++
    }
    if (done < slot.sets) return { exIndex: i, setIndex: done, swaps, complete: false }
  }
  const last = Math.max(0, day.slots.length - 1)
  return { exIndex: last, setIndex: Math.max(0, (day.slots[last]?.sets ?? 1) - 1), swaps, complete: true }
}

export function plannedSets(day: RoutineDay): number {
  return day.slots.reduce((n, s) => n + s.sets, 0)
}
