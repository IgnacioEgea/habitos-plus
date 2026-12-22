import { describe, expect, it } from 'vitest'
import type { RoutineDay } from '../types'
import { isPlanned, monthGrid, projectPlan, toggleDate, trainingDays } from './plan'

const day = (id: string): RoutineDay => ({ id, name: { es: id, en: id }, slots: [] })
const routine = [day('a'), day('b'), day('c')]
const p = { daysPerWeek: 3, trainingDays: [1, 3, 5] }

describe('plan', () => {
  it('uses a default spread until weekdays are chosen', () => {
    expect(trainingDays({ daysPerWeek: 4 })).toEqual([1, 2, 4, 6])
    expect(trainingDays(p)).toEqual([1, 3, 5])
  })

  it('carries the rotation on from the last workout', () => {
    // 21 Dec 2026 is a Monday.
    const m = projectPlan(p, routine, 'a', '2026-12-21', '2026-12-27')
    expect([...m].map(([d, r]) => `${d} ${r.id}`)).toEqual(['2026-12-21 b', '2026-12-23 c', '2026-12-25 a'])
  })

  it('skipping a date moves the workouts along instead of dropping one', () => {
    const q = { ...p, planOverrides: toggleDate(p, '2026-12-21', '2026-12-20') }
    const m = projectPlan(q, routine, 'a', '2026-12-21', '2026-12-27')
    expect([...m].map(([d, r]) => `${d} ${r.id}`)).toEqual(['2026-12-23 b', '2026-12-25 c'])
  })

  it('toggling twice leaves no change behind and drops past ones', () => {
    const once = toggleDate({ ...p, planOverrides: { '2026-12-01': true } }, '2026-12-22', '2026-12-20')
    expect(once).toEqual({ '2026-12-22': true })
    expect(isPlanned({ ...p, planOverrides: once }, '2026-12-22')).toBe(true)
    expect(toggleDate({ ...p, planOverrides: once }, '2026-12-22', '2026-12-20')).toEqual({})
  })

  it('builds whole weeks from Monday, across the clock changes', () => {
    for (const [y, m] of [[2026, 1], [2026, 2], [2026, 9], [2026, 11]]) {
      const g = monthGrid(y, m)
      expect(g.length % 7).toBe(0)
      expect(new Set(g).size).toBe(g.length)
    }
    expect(monthGrid(2026, 11)[0]).toBe('2026-11-30')
    expect(monthGrid(2026, 11).at(-1)).toBe('2027-01-03')
  })
})
