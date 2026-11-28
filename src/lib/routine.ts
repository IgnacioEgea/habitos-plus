import { EXERCISES } from '../data/catalog'
import type { Equipment, Exercise, Goal, Level, Localized, Pattern, Profile, RoutineDay, RoutineSlot, SlotRole } from '../types'

/**
 * Turns a profile into a weekly routine. Deterministic: the same profile always
 * gives the same routine, so it doesn't need to be stored.
 */

type SlotSpec = [Pattern, SlotRole, variant?: number]
interface DayTemplate { key: string; name: Localized; slots: SlotSpec[] }

const T = {
  fullA: { key: 'full-a', name: { es: 'Cuerpo completo A', en: 'Full body A' }, slots: [
    ['squat', 'main'], ['horizontal-push', 'main'], ['horizontal-pull', 'main'], ['hinge', 'secondary'], ['lateral-delt', 'accessory'], ['core', 'accessory'],
  ] },
  fullB: { key: 'full-b', name: { es: 'Cuerpo completo B', en: 'Full body B' }, slots: [
    ['hinge', 'main'], ['vertical-push', 'main'], ['vertical-pull', 'main'], ['lunge', 'secondary'], ['biceps', 'accessory'], ['triceps', 'accessory'],
  ] },
  fullC: { key: 'full-c', name: { es: 'Cuerpo completo C', en: 'Full body C' }, slots: [
    ['squat', 'main', 1], ['horizontal-push', 'secondary', 1], ['vertical-pull', 'main', 1], ['hinge', 'secondary', 1], ['rear-delt', 'accessory'], ['calf', 'accessory'],
  ] },
  upperA: { key: 'upper-a', name: { es: 'Torso A', en: 'Upper A' }, slots: [
    ['horizontal-push', 'main'], ['horizontal-pull', 'main'], ['vertical-push', 'secondary'], ['vertical-pull', 'secondary'], ['biceps', 'accessory'], ['triceps', 'accessory'],
  ] },
  lowerA: { key: 'lower-a', name: { es: 'Pierna A', en: 'Lower A' }, slots: [
    ['squat', 'main'], ['hinge', 'secondary'], ['lunge', 'secondary'], ['knee-flexion', 'accessory'], ['calf', 'accessory'], ['core', 'accessory'],
  ] },
  upperB: { key: 'upper-b', name: { es: 'Torso B', en: 'Upper B' }, slots: [
    ['vertical-pull', 'main', 1], ['horizontal-push', 'secondary', 1], ['horizontal-pull', 'secondary', 1], ['lateral-delt', 'accessory'], ['chest-fly', 'accessory'], ['biceps', 'accessory', 1],
  ] },
  lowerB: { key: 'lower-b', name: { es: 'Pierna B', en: 'Lower B' }, slots: [
    ['hinge', 'main', 1], ['squat', 'secondary', 1], ['lunge', 'secondary', 1], ['knee-extension', 'accessory'], ['knee-flexion', 'accessory'], ['core', 'accessory', 1],
  ] },
  push: { key: 'push', name: { es: 'Empuje', en: 'Push' }, slots: [
    ['horizontal-push', 'main'], ['vertical-push', 'secondary'], ['horizontal-push', 'secondary', 1], ['chest-fly', 'accessory'], ['lateral-delt', 'accessory'], ['triceps', 'accessory'],
  ] },
  pull: { key: 'pull', name: { es: 'Tirón', en: 'Pull' }, slots: [
    ['vertical-pull', 'main'], ['horizontal-pull', 'main'], ['horizontal-pull', 'secondary', 1], ['rear-delt', 'accessory'], ['biceps', 'accessory'], ['biceps', 'accessory', 1],
  ] },
  legs: { key: 'legs', name: { es: 'Pierna', en: 'Legs' }, slots: [
    ['squat', 'main'], ['hinge', 'secondary'], ['lunge', 'secondary'], ['knee-flexion', 'accessory'], ['knee-extension', 'accessory'], ['calf', 'accessory'],
  ] },
} satisfies Record<string, DayTemplate>

/** Which days make up the week, by days per week and level. Second entry = variant offset. */
function split(days: number, level: Level): [DayTemplate, number][] {
  const v0 = (t: DayTemplate): [DayTemplate, number] => [t, 0]
  switch (Math.min(6, Math.max(2, days))) {
    case 2: return [T.fullA, T.fullB].map(v0)
    case 3: return (level === 'beginner' ? [T.fullA, T.fullB, T.fullC] : [T.push, T.pull, T.legs]).map(v0)
    case 4: return [T.upperA, T.lowerA, T.upperB, T.lowerB].map(v0)
    case 5: return [T.upperA, T.lowerA, T.push, T.pull, T.legs].map(v0)
    default: return [v0(T.push), v0(T.pull), v0(T.legs), [T.push, 1], [T.pull, 1], [T.legs, 1]]
  }
}

/** Sets × reps and rest for each goal and role. */
export const PRESCRIPTION: Record<Goal, Record<SlotRole, Omit<RoutineSlot, 'exerciseId' | 'role'>>> = {
  strength: {
    main: { sets: 4, repMin: 4, repMax: 6, restSec: 180 },
    secondary: { sets: 3, repMin: 6, repMax: 8, restSec: 150 },
    accessory: { sets: 3, repMin: 10, repMax: 12, restSec: 75 },
  },
  hypertrophy: {
    main: { sets: 3, repMin: 6, repMax: 10, restSec: 150 },
    secondary: { sets: 3, repMin: 8, repMax: 12, restSec: 120 },
    accessory: { sets: 3, repMin: 12, repMax: 15, restSec: 60 },
  },
  // Losing fat: keep lifting reasonably heavy to hold on to muscle, with shorter rests
  // so sessions stay dense. Diet does the rest and is outside this app.
  fatLoss: {
    main: { sets: 3, repMin: 8, repMax: 12, restSec: 90 },
    secondary: { sets: 3, repMin: 10, repMax: 12, restSec: 75 },
    accessory: { sets: 3, repMin: 12, repMax: 15, restSec: 45 },
  },
  // Muscular endurance: high reps, short rests.
  endurance: {
    main: { sets: 3, repMin: 12, repMax: 15, restSec: 60 },
    secondary: { sets: 3, repMin: 15, repMax: 20, restSec: 45 },
    accessory: { sets: 2, repMin: 15, repMax: 20, restSec: 30 },
  },
  general: {
    main: { sets: 3, repMin: 8, repMax: 12, restSec: 120 },
    secondary: { sets: 3, repMin: 10, repMax: 12, restSec: 90 },
    accessory: { sets: 2, repMin: 12, repMax: 15, restSec: 60 },
  },
}

const LEVEL_RANK: Record<Level, number> = { beginner: 0, intermediate: 1, advanced: 2 }

/**
 * Equipment preference by role. Main lifts favour free weights for experienced
 * lifters and machines for beginners (easier to learn safely); accessories
 * favour cables and dumbbells. Bodyweight goes last unless it's all there is.
 */
function equipmentRank(eq: Equipment, role: SlotRole, level: Level): number {
  const order: Equipment[] =
    role === 'accessory' ? ['cable', 'dumbbell', 'machine', 'barbell', 'bodyweight']
    : level === 'beginner' ? ['machine', 'dumbbell', 'barbell', 'cable', 'bodyweight']
    : ['barbell', 'dumbbell', 'machine', 'cable', 'bodyweight']
  return order.indexOf(eq)
}

export function candidatesFor(pattern: Pattern, role: SlotRole, profile: Pick<Profile, 'equipment' | 'level'>): Exercise[] {
  return EXERCISES
    .filter((e) => e.pattern === pattern && profile.equipment.includes(e.equipment) && LEVEL_RANK[e.level] <= LEVEL_RANK[profile.level])
    .sort((a, b) => equipmentRank(a.equipment, role, profile.level) - equipmentRank(b.equipment, role, profile.level))
}

/** Beginners get fewer exercises per session so the first weeks stay short. */
const MAX_PER_DAY: Record<Level, number> = { beginner: 5, intermediate: 6, advanced: 6 }

export function generateRoutine(profile: Pick<Profile, 'goal' | 'daysPerWeek' | 'equipment' | 'level'>): RoutineDay[] {
  return split(profile.daysPerWeek, profile.level).map(([tpl, offset], i) => {
    const used = new Set<string>()
    const slots: RoutineSlot[] = []
    for (const [pattern, role, variant = 0] of tpl.slots) {
      if (slots.length >= MAX_PER_DAY[profile.level]) break
      const options = candidatesFor(pattern, role, profile).filter((e) => !used.has(e.id))
      if (options.length === 0) continue // no equipment for this pattern: drop the slot
      const ex = options[(variant + offset) % options.length]
      used.add(ex.id)
      slots.push({ exerciseId: ex.id, role, ...PRESCRIPTION[profile.goal][role] })
    }
    return { id: `${tpl.key}-${i}`, name: tpl.name, slots }
  })
}
