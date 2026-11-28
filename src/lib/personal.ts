import { ageFrom } from '../db/profiles'
import type { PersonalInfo, Sex } from '../types'

export const LIMITS = {
  age: [14, 100],
  height: [120, 230],
  weight: [30, 300],
} as const

export const SEXES: (Sex | 'none')[] = ['female', 'male', 'none']

export function parseNum(raw: string): number | undefined {
  const n = Number(raw.trim().replace(',', '.'))
  return raw.trim() === '' || !Number.isFinite(n) ? undefined : n
}

const inRange = (n: number | undefined, [lo, hi]: readonly [number, number]) => n !== undefined && n >= lo && n <= hi

export function aboutComplete(p: PersonalInfo): boolean {
  return !!p.name?.trim()
    && inRange(ageFrom(p.birthYear), LIMITS.age)
    && inRange(p.heightCm, LIMITS.height)
    && inRange(p.weightKg, LIMITS.weight)
}

export function invalid(raw: string, range: readonly [number, number]): boolean {
  return raw.trim() !== '' && !inRange(parseNum(raw), range)
}

