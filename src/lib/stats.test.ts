import { describe, expect, it } from 'vitest'
import { bestLifts, dayStreak, e1rmSeries, trackedExercises, weekStart, weekStreak, weeklyVolume } from './stats'
import type { Session, SetEntry } from '../types'

const base = { createdAt: '', updatedAt: '' }
const ses = (id: string, y: number, m: number, d: number): Session =>
  ({ ...base, id, routineDayId: 'x', startedAt: new Date(y, m - 1, d, 18).toISOString(), endedAt: new Date(y, m - 1, d, 19).toISOString() })
const set = (sessionId: string, exerciseId: string, weightKg: number, reps: number): SetEntry =>
  ({ ...base, id: crypto.randomUUID(), sessionId, exerciseId, setIndex: 0, weightKg, reps, performedAt: '' })

const NOW = new Date(2026, 10, 27, 20) // Friday 27 Nov 2026

describe('weekStart', () => {
  it('returns Monday', () => {
    expect(weekStart(NOW)).toBe('2026-11-23')
    expect(weekStart(new Date(2026, 10, 23))).toBe('2026-11-23')
    expect(weekStart(new Date(2026, 10, 22))).toBe('2026-11-16') // Sunday
  })
})

describe('weeklyVolume', () => {
  it('buckets by week and flags the current one', () => {
    const sessions = [ses('a', 2026, 11, 17), ses('b', 2026, 11, 25)]
    const sets = [set('a', 'squat', 100, 5), set('a', 'squat', 100, 5), set('b', 'squat', 50, 10)]
    const w = weeklyVolume(sessions, sets, 3, NOW)
    expect(w.map((x) => x.volume)).toEqual([0, 1000, 500])
    expect(w.map((x) => x.partial)).toEqual([false, false, true])
  })
})

describe('e1rmSeries', () => {
  it('takes the best set per session and marks PRs after the first', () => {
    const sessions = [ses('a', 2026, 11, 2), ses('b', 2026, 11, 9), ses('c', 2026, 11, 16)]
    const sets = [set('a', 'bench-press', 60, 8), set('a', 'bench-press', 60, 6), set('b', 'bench-press', 62.5, 8), set('c', 'bench-press', 60, 8)]
    const s = e1rmSeries('bench-press', sessions, sets)
    expect(s).toHaveLength(3)
    expect(s.map((p) => p.isPr)).toEqual([false, true, false])
    expect(s[0].e1rm).toBeCloseTo(76, 0)
  })
})

describe('streaks', () => {
  it('week streak counts met weeks; an unfinished current week does not break it', () => {
    const sessions = [ses('a', 2026, 11, 10), ses('b', 2026, 11, 12), ses('c', 2026, 11, 17), ses('d', 2026, 11, 19), ses('e', 2026, 11, 24)]
    expect(weekStreak(sessions, 2, NOW)).toBe(2)
    expect(weekStreak([...sessions, ses('f', 2026, 11, 26)], 2, NOW)).toBe(3)
  })
  it('day streak ends today or yesterday', () => {
    expect(dayStreak(['2026-11-25', '2026-11-26', '2026-11-27'], NOW)).toBe(3)
    expect(dayStreak(['2026-11-25', '2026-11-26'], NOW)).toBe(2)
    expect(dayStreak(['2026-11-24', '2026-11-25'], NOW)).toBe(0)
  })
})

describe('records', () => {
  it('ranks best lifts and lists tracked exercises', () => {
    const sessions = [ses('a', 2026, 11, 2), ses('b', 2026, 11, 9)]
    const sets = [set('a', 'squat', 100, 5), set('b', 'squat', 105, 5), set('a', 'bench-press', 60, 8), set('b', 'push-up', 0, 20)]
    expect(bestLifts(sessions, sets).map((r) => [r.exerciseId, r.weightKg])).toEqual([['squat', 105], ['bench-press', 60]])
    expect(trackedExercises(sets)).toEqual(['squat'])
  })
})
