import { describe, expect, it } from 'vitest'
import type { DayCounts } from '../../api/_usage'
import { breakdown, change, kpisFor, sampleDays, wilson } from './kpis'

describe('wilson', () => {
  it('matches the textbook interval', () => {
    const r = wilson(8, 10)!
    expect(r.p).toBe(0.8)
    expect(r.lo).toBeCloseTo(0.49, 2)
    expect(r.hi).toBeCloseTo(0.943, 2)
  })
  it('stays inside 0–1 and caps k at n', () => {
    expect(wilson(0, 5)!.lo).toBe(0)
    expect(wilson(7, 5)!.p).toBe(1)
    expect(wilson(1, 0)).toBeNull()
  })
})

describe('kpisFor', () => {
  const days: DayCounts[] = [
    { date: '2026-12-01', counts: { dev_day: 10, dev_new: 4, open: 15, onboarding_done: 3, workout_start: 5, workout_finish: 3, 'workout_finish:first': 1, set_logged: 60, 'mode:guided': 2, 'mode:custom': 1 } },
    { date: '2026-12-02', counts: { dev_day: 6, dev_new: 2, open: 7, onboarding_done: 1, workout_start: 2, workout_finish: 2, set_logged: 30, checkin: 4 } },
  ]
  it('adds up the period', () => {
    const k = kpisFor(days)
    expect(k.dailyDevices).toBe(16)
    expect(k.newDevices).toBe(6)
    expect(k.returningDevices).toBe(10)
    expect(k.avgDailyDevices).toBe(8)
    expect(k.workouts).toBe(6)
    expect(k.setsPerWorkout).toBe(15)
    expect(k.completion!.p).toBeCloseTo(6 / 7)
    expect(k.funnel.map((f) => f.value)).toEqual([6, 4, 1])
    expect(k.features[0]).toEqual({ key: 'set_logged', value: 90 })
    expect(k.modes).toEqual([{ key: 'guided', value: 2 }, { key: 'custom', value: 1 }])
  })
  it('handles an empty period', () => {
    const k = kpisFor([])
    expect(k.setsPerWorkout).toBeNull()
    expect(k.completion).toBeNull()
    expect(k.features).toEqual([])
  })
})

it('change is null without a baseline', () => {
  expect(change(5, 0)).toBeNull()
  expect(change(15, 10)).toBe(0.5)
})

it('breakdown sorts a prefix', () => {
  expect(breakdown({ 'device:mobile': 3, 'device:desktop': 5, open: 9 }, 'device')).toEqual([{ key: 'desktop', value: 5 }, { key: 'mobile', value: 3 }])
})

it('sample data is stable and consistent', () => {
  const a = sampleDays(30, new Date('2026-12-07T00:00:00Z'))
  expect(a).toEqual(sampleDays(30, new Date('2026-12-07T00:00:00Z')))
  for (const d of a) {
    const c = d.counts
    expect(c['device:mobile'] + c['device:desktop'] + c['device:tablet']).toBe(c.dev_day)
    expect(c['workout_finish:first']).toBeLessThanOrEqual(c.onboarding_done)
  }
})
