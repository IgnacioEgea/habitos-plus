import { getExercise } from './catalog'
import { PATTERN_GROUP, type Group } from './groups'

/** One colour per muscle group, used for tags and the bar beside each exercise. */
export const GROUP_COLOR: Record<Group, string> = {
  chest: '#ff8a65', back: '#7cc8ff', shoulders: '#b39dff', legs: '#c8f560', arms: '#ffd166', core: '#5eead4',
}

export const groupOf = (exerciseId: string): Group => PATTERN_GROUP[getExercise(exerciseId).pattern] ?? 'core'

/** Groups of a day, most-worked first. */
export function dayGroups(ids: string[]): Group[] {
  const n = new Map<Group, number>()
  for (const id of ids) { const g = groupOf(id); n.set(g, (n.get(g) ?? 0) + 1) }
  return [...n.entries()].sort((a, b) => b[1] - a[1]).map(([g]) => g)
}
