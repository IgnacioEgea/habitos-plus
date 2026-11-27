import { beforeEach, describe, expect, it } from 'vitest'
import { IDBFactory } from 'fake-indexeddb'
import { addSet, exportAll, finishSession, getHabitDay, importAll, lastSetsForExercise, resetDbConnection, saveHabitDay, startSession } from './db'

beforeEach(() => {
  globalThis.indexedDB = new IDBFactory()
  resetDbConnection()
})

describe('db', () => {
  it('only uses finished sessions as history', async () => {
    const a = await startSession('push')
    await addSet({ sessionId: a.id, exerciseId: 'bench-press', setIndex: 0, weightKg: 50, reps: 8 })
    expect(await lastSetsForExercise('bench-press')).toHaveLength(0)
    await finishSession(a.id)
    const last = await lastSetsForExercise('bench-press')
    expect(last.map((s) => s.weightKg)).toEqual([50])
  })

  it('keeps one habit record per day and updates it', async () => {
    const first = await saveHabitDay({ sleepHours: 6, mood: 3, energy: 3 }, '2026-11-27')
    const second = await saveHabitDay({ sleepHours: 8, mood: 4, energy: 4 }, '2026-11-27')
    expect(second.id).toBe(first.id)
    expect((await getHabitDay('2026-11-27'))?.sleepHours).toBe(8)
  })

  it('export → import round-trips and merges by updatedAt', async () => {
    await saveHabitDay({ sleepHours: 7, mood: 3, energy: 3 }, '2026-11-26')
    const s = await startSession('legs')
    await addSet({ sessionId: s.id, exerciseId: 'squat', setIndex: 0, weightKg: 60, reps: 5 })
    await finishSession(s.id)
    const backup = JSON.parse(JSON.stringify(await exportAll()))

    // Fresh device: everything is added.
    globalThis.indexedDB = new IDBFactory()
    resetDbConnection()
    expect(await importAll(backup)).toEqual({ added: 3, updated: 0, skipped: 0 })
    // Same file again: nothing changes.
    expect(await importAll(backup)).toEqual({ added: 0, updated: 0, skipped: 3 })
  })

  it('rejects files that are not backups', async () => {
    await expect(importAll({ foo: 1 })).rejects.toThrow('invalid-file')
    await expect(importAll({ app: 'habitos-plus', schemaVersion: 99 })).rejects.toThrow('newer-version')
  })
})
