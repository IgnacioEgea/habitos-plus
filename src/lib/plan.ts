import type { Profile, RoutineDay } from '../types'
import { nextRoutineDay } from '../data/catalog'
import { localDate } from './dates'
import { weekStart } from './stats'

/** ISO weekdays (1 = Monday … 7 = Sunday) that leave rest between sessions. */
const SPREAD: Record<number, number[]> = {
  1: [1], 2: [1, 4], 3: [1, 3, 5], 4: [1, 2, 4, 6], 5: [1, 2, 3, 5, 6], 6: [1, 2, 3, 4, 5, 6], 7: [1, 2, 3, 4, 5, 6, 7],
}

type PlanInfo = Pick<Profile, 'daysPerWeek' | 'trainingDays' | 'planOverrides'>

const parse = (iso: string) => { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d) }
export const addDays = (iso: string, n: number) => { const d = parse(iso); d.setDate(d.getDate() + n); return localDate(d) }
export const isoWeekday = (iso: string) => ((parse(iso).getDay() + 6) % 7) + 1

/** The weekdays the person picked, or a sensible spread until they do. */
export function trainingDays(p: PlanInfo): number[] {
  return p.trainingDays?.length ? p.trainingDays : SPREAD[Math.min(7, Math.max(1, p.daysPerWeek))]
}

/** Is this a training date? A one-off change to that date wins over the weekly pattern. */
export function isPlanned(p: PlanInfo, date: string): boolean {
  return p.planOverrides?.[date] ?? trainingDays(p).includes(isoWeekday(date))
}

/** Flip one date between training and rest, dropping changes that are past or no longer needed. */
export function toggleDate(p: PlanInfo, date: string, today = localDate()): Record<string, boolean> {
  const next = Object.fromEntries(Object.entries(p.planOverrides ?? {}).filter(([d]) => d >= today))
  const want = !isPlanned(p, date)
  if (trainingDays(p).includes(isoWeekday(date)) === want) delete next[date]
  else next[date] = want
  return next
}

/**
 * Which routine day falls on each upcoming training date. The routine is a rotation,
 * so skipping a date moves everything after it along instead of losing a session.
 */
export function projectPlan(p: PlanInfo, routine: RoutineDay[], lastDayId: string | undefined, from: string, to: string): Map<string, RoutineDay> {
  const out = new Map<string, RoutineDay>()
  if (!routine.length) return out
  let last = lastDayId
  for (let d = from; d <= to; d = addDays(d, 1)) {
    if (!isPlanned(p, d)) continue
    const day = nextRoutineDay(routine, last)
    out.set(d, day)
    last = day.id
  }
  return out
}

/** Whole weeks (Monday first) covering a month, as local dates. */
export function monthGrid(year: number, month: number): string[] {
  const start = weekStart(new Date(year, month, 1))
  const end = localDate(new Date(year, month + 1, 0))
  const out: string[] = []
  for (let d = start; d <= end || out.length % 7 !== 0; d = addDays(d, 1)) out.push(d)
  return out
}

/** One colour per day of the routine, so the rotation is readable on the calendar. */
export const DAY_COLORS = ['#7cc8ff', '#c8f560', '#ff9b71', '#a99bff', '#ffd166', '#5eead4', '#ff8fc7']
export function dayColor(routine: RoutineDay[], id: string): string {
  const i = routine.findIndex((d) => d.id === id)
  return i < 0 ? '#7d879b' : DAY_COLORS[i % DAY_COLORS.length]
}
