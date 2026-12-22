import { beforeEach, describe, expect, it } from 'vitest'
import { IDBFactory } from 'fake-indexeddb'
import { finishSession, getProfile, resetDbConnection, saveProfile, startSession, finishedSessions } from './db'
import { activeProfile, addProfileEntry, bootstrapProfiles, LEGACY_DB, listProfiles, MAX_PROFILES, removeProfileEntry, setActiveProfile } from './profiles'
import { aboutComplete } from '../lib/personal'
import type { Profile } from '../types'

class MemoryStorage {
  private m = new Map<string, string>()
  getItem(k: string) { return this.m.get(k) ?? null }
  setItem(k: string, v: string) { this.m.set(k, v) }
  removeItem(k: string) { this.m.delete(k) }
  clear() { this.m.clear() }
}

const base: Omit<Profile, 'id' | 'createdAt' | 'updatedAt'> = { goal: 'hypertrophy', daysPerWeek: 3, level: 'beginner', equipment: ['dumbbell'] }

async function addPerson(name: string) {
  const e = addProfileEntry(name)
  setActiveProfile(e.id)
  await resetDbConnection()
  await saveProfile({ ...base, name })
  return e
}

beforeEach(async () => {
  await resetDbConnection()
  globalThis.indexedDB = new IDBFactory()
  Object.assign(globalThis, { localStorage: new MemoryStorage(), sessionStorage: new MemoryStorage() })
})

describe('profiles', () => {
  it('turns the single-person database from before into the first profile', async () => {
    await saveProfile(base) // written to the original database, no registry yet
    await resetDbConnection()
    const list = await bootstrapProfiles()
    expect(list).toHaveLength(1)
    expect(list[0].dbName).toBe(LEGACY_DB)
    expect((await getProfile())?.goal).toBe('hypertrophy')
  })

  it('keeps each person’s sessions apart', async () => {
    const ana = await addPerson('Ana')
    await finishSession((await startSession('a')).id)
    const leo = await addPerson('Leo')
    expect(leo.dbName).not.toBe(ana.dbName)
    expect(await finishedSessions()).toHaveLength(0)
    expect((await getProfile())?.name).toBe('Leo')

    setActiveProfile(ana.id)
    await resetDbConnection()
    expect(await finishedSessions()).toHaveLength(1)
    expect(activeProfile()?.name).toBe('Ana')
  })

  it('allows at most three people and deleting one removes their data', async () => {
    for (const n of ['A', 'B', 'C']) await addPerson(n)
    expect(() => addProfileEntry('D')).toThrow('max-profiles')
    expect(listProfiles()).toHaveLength(MAX_PROFILES)

    const c = activeProfile()!
    await finishSession((await startSession('x')).id)
    await resetDbConnection()
    await removeProfileEntry(c.id)
    expect(listProfiles().map((e) => e.name)).toEqual(['A', 'B'])

    // A new person may reuse the slot; their database starts empty.
    await addPerson('D')
    expect(await finishedSessions()).toHaveLength(0)
  })

  it('recovers the list from the databases if localStorage was cleared', async () => {
    await addPerson('Ana')
    await addPerson('Leo')
    await resetDbConnection()
    Object.assign(globalThis, { localStorage: new MemoryStorage() })
    const names = (await bootstrapProfiles()).map((e) => e.name).sort()
    expect(names).toEqual(['Ana', 'Leo'])
  })

  it('requires name, a plausible age, height and weight; sex is optional', () => {
    const y = new Date().getFullYear()
    expect(aboutComplete({ name: 'Nacho', birthYear: y - 28, heightCm: 178, weightKg: 75.5 })).toBe(true)
    expect(aboutComplete({ name: 'Nacho' })).toBe(true)
    expect(aboutComplete({ name: ' ', birthYear: y - 28, heightCm: 178, weightKg: 75 })).toBe(false)
    expect(aboutComplete({ name: 'Nacho', birthYear: y - 8, heightCm: 178, weightKg: 75 })).toBe(false)
    expect(aboutComplete({ name: 'Nacho', birthYear: y - 28, heightCm: 17.8, weightKg: 75 })).toBe(false)
  })
})
