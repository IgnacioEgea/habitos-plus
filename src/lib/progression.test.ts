import { describe, expect, it } from 'vitest'
import { estimated1RM, nextTarget, volume } from './progression'
import { getExercise } from '../data/catalog'
import type { RoutineSlot, SetEntry } from '../types'

const slot: RoutineSlot = { exerciseId: 'bench-press', role: 'main', sets: 3, repMin: 6, repMax: 10, restSec: 120 }
const bench = getExercise('bench-press')
const mk = (weightKg: number, reps: number): SetEntry =>
  ({ id: crypto.randomUUID(), createdAt: '', updatedAt: '', sessionId: 's', exerciseId: 'bench-press', setIndex: 0, weightKg, reps, performedAt: '' })

describe('nextTarget', () => {
  it('starts at the suggested weight and bottom of the range', () => {
    expect(nextTarget(bench, slot, [])).toEqual({ weightKg: 40, reps: 6, reason: 'first-time' })
  })
  it('adds a rep while below the top of the range', () => {
    expect(nextTarget(bench, slot, [mk(50, 8), mk(50, 8), mk(50, 7)])).toMatchObject({ weightKg: 50, reps: 8, reason: 'add-reps' })
  })
  it('adds weight once every set reached the top', () => {
    expect(nextTarget(bench, slot, [mk(50, 10), mk(50, 10), mk(50, 11)])).toMatchObject({ weightKg: 52.5, reps: 6, reason: 'add-weight' })
  })
  it('does not add weight if fewer sets than planned were done', () => {
    expect(nextTarget(bench, slot, [mk(50, 10), mk(50, 10)]).reason).toBe('repeat')
  })
  it('bodyweight exercises only progress in reps', () => {
    const pushup = getExercise('push-up')
    const s = { ...slot, exerciseId: 'push-up' }
    expect(nextTarget(pushup, s, [mk(0, 10), mk(0, 10), mk(0, 10)])).toMatchObject({ weightKg: 0, reps: 10, reason: 'repeat' })
  })
})

describe('metrics', () => {
  it('Epley 1RM and ignores high-rep sets', () => {
    expect(estimated1RM(100, 5)).toBeCloseTo(116.67, 1)
    expect(estimated1RM(100, 1)).toBe(100)
    expect(estimated1RM(40, 20)).toBe(0)
  })
  it('volume is sum of weight × reps', () => {
    expect(volume([mk(50, 10), mk(60, 5)])).toBe(800)
  })
})

describe('startWeight', () => {
  it('scales by level and snaps to the increment', () => {
    expect(nextTarget(bench, slot, [], 'intermediate').weightKg).toBe(52.5)
    expect(nextTarget(getExercise('push-up'), slot, [], 'advanced').weightKg).toBe(0)
  })
})
