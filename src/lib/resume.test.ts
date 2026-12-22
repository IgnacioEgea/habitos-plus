import { beforeEach, describe, expect, it } from 'vitest'
import { IDBFactory } from 'fake-indexeddb'
import { addSet, closeOpenSessions, closeSession, deleteSet, discardSession, finishedSessions, getDb, openWorkout, resetDbConnection, setsForSession, startSession } from '../db/db'
import type { RoutineDay, SetEntry } from '../types'
import { positionFrom } from './resume'
import { backupDue } from './backup'

const slot = (exerciseId: string, sets: number) => ({ exerciseId, sets, role: 'main' as const, repMin: 5, repMax: 8, restSec: 60 })
const day: RoutineDay = { id: 'd', name: { es: 'd', en: 'd' }, slots: [slot('squat', 2), slot('bench-press', 2), slot('squat', 1)] }
let n = 0
const set = (exerciseId: string, plannedExerciseId?: string): SetEntry => {
  const at = new Date(2026, 0, 1, 10, n++).toISOString()
  return { id: String(n), createdAt: at, updatedAt: at, performedAt: at, sessionId: 's', exerciseId, plannedExerciseId, setIndex: 0, weightKg: 50, reps: 5 }
}

describe('positionFrom', () => {
  it('starts at the beginning and moves with each set', () => {
    expect(positionFrom(day, [])).toMatchObject({ exIndex: 0, setIndex: 0, complete: false })
    expect(positionFrom(day, [set('squat')])).toMatchObject({ exIndex: 0, setIndex: 1 })
    expect(positionFrom(day, [set('squat'), set('squat')])).toMatchObject({ exIndex: 1, setIndex: 0 })
  })
  it('remembers a swapped exercise', () => {
    expect(positionFrom(day, [set('squat'), set('squat'), set('push-up', 'bench-press')])).toMatchObject({ exIndex: 1, setIndex: 1, swaps: { 1: 'push-up' } })
  })
  it('handles the same exercise twice in a day', () => {
    const four = [set('squat'), set('squat'), set('bench-press'), set('bench-press')]
    expect(positionFrom(day, four)).toMatchObject({ exIndex: 2, setIndex: 0 })
    expect(positionFrom(day, [...four, set('squat')]).complete).toBe(true)
  })
})

describe('open workouts', () => {
  beforeEach(() => { globalThis.indexedDB = new IDBFactory(); void resetDbConnection() })
  const log = (sessionId: string) => addSet({ sessionId, exerciseId: 'squat', setIndex: 0, weightKg: 50, reps: 5 })

  it('finds an unfinished workout only if it has sets', async () => {
    const s = await startSession('d')
    expect(await openWorkout()).toBeUndefined()
    const x = await log(s.id)
    expect((await openWorkout())?.session.id).toBe(s.id)
    await deleteSet(x.id)
    expect(await openWorkout()).toBeUndefined()
  })

  it('closing keeps the sets and ends at the last one; empty ones disappear', async () => {
    const empty = await startSession('d')
    const s = await startSession('d')
    const x = await log(s.id)
    await closeOpenSessions()
    const done = await finishedSessions()
    expect(done.map((f) => f.id)).toEqual([s.id])
    expect(done[0].endedAt).toBe(x.performedAt)
    expect(await (await getDb()).get('sessions', empty.id)).toBeUndefined()
    expect(await closeSession(empty.id)).toBeUndefined()
  })

  it('discarding removes the session and only its sets', async () => {
    const a = await startSession('d'), b = await startSession('d')
    await log(a.id); await log(b.id)
    await discardSession(a.id)
    expect(await setsForSession(a.id)).toEqual([])
    expect(await setsForSession(b.id)).toHaveLength(1)
  })
})

it('asks for a backup only with something to lose, and not too often', () => {
  const now = Date.UTC(2026, 11, 22), d = 864e5
  expect(backupDue(5, 0, 0, now)).toBe(false)
  expect(backupDue(6, 0, 0, now)).toBe(true)
  expect(backupDue(6, now - 10 * d, 0, now)).toBe(false)
  expect(backupDue(6, 0, now - 5 * d, now)).toBe(false)
  expect(backupDue(6, now - 40 * d, now - 20 * d, now)).toBe(true)
})
