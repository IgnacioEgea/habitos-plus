import { openDB, type DBSchema, type IDBPDatabase } from 'idb'
import type { BaseRecord, HabitDay, Profile, Session, SetEntry } from '../types'
import { localDate, nowIso } from '../lib/dates'

export const DB_NAME = 'habitos-plus'
export const DEMO_DB_NAME = 'habitos-plus-demo'
export const SCHEMA_VERSION = 1
const MODE_KEY = 'habitos-mode'

/**
 * Demo data lives in its own database so it can never mix with real records.
 * The flag sits in localStorage; switching mode reloads the app.
 */
export function isDemoMode(): boolean {
  try { return globalThis.localStorage?.getItem(MODE_KEY) === 'demo' } catch { return false }
}
export function setDemoMode(on: boolean): void {
  try {
    if (on) localStorage.setItem(MODE_KEY, 'demo')
    else localStorage.removeItem(MODE_KEY)
  } catch { /* private mode: demo stays off */ }
  dbPromise = null
}

interface HabitosDB extends DBSchema {
  profile: { key: string; value: Profile }
  sessions: { key: string; value: Session; indexes: { byStartedAt: string } }
  sets: { key: string; value: SetEntry; indexes: { bySession: string; byExercise: string } }
  habits: { key: string; value: HabitDay; indexes: { byDate: string } }
}

type StoreName = 'profile' | 'sessions' | 'sets' | 'habits'
const STORES: StoreName[] = ['profile', 'sessions', 'sets', 'habits']

let dbPromise: Promise<IDBPDatabase<HabitosDB>> | null = null

export function getDb(): Promise<IDBPDatabase<HabitosDB>> {
  dbPromise ??= openDB<HabitosDB>(isDemoMode() ? DEMO_DB_NAME : DB_NAME, SCHEMA_VERSION, {
    upgrade(db) {
      db.createObjectStore('profile', { keyPath: 'id' })
      const sessions = db.createObjectStore('sessions', { keyPath: 'id' })
      sessions.createIndex('byStartedAt', 'startedAt')
      const sets = db.createObjectStore('sets', { keyPath: 'id' })
      sets.createIndex('bySession', 'sessionId')
      sets.createIndex('byExercise', 'exerciseId')
      const habits = db.createObjectStore('habits', { keyPath: 'id' })
      habits.createIndex('byDate', 'date', { unique: true })
    },
  })
  return dbPromise
}

/** Wipe the current database's records (used to reload the demo). */
export async function clearAll(): Promise<void> {
  const db = await getDb()
  const tx = db.transaction(STORES, 'readwrite')
  await Promise.all(STORES.map((n) => tx.objectStore(n).clear()))
  await tx.done
}

/** Test helper: forget the cached connection. */
export function resetDbConnection(): void {
  dbPromise = null
}

export function newRecord(): BaseRecord {
  const t = nowIso()
  return { id: crypto.randomUUID(), createdAt: t, updatedAt: t }
}

function touch<T extends BaseRecord>(r: T): T {
  return { ...r, updatedAt: nowIso() }
}

// ---------- profile ----------

export async function getProfile(): Promise<Profile | undefined> {
  const all = await (await getDb()).getAll('profile')
  return all.sort((a, b) => a.updatedAt.localeCompare(b.updatedAt)).at(-1)
}

export async function saveProfile(values: Omit<Profile, keyof BaseRecord>): Promise<Profile> {
  const db = await getDb()
  const existing = await getProfile()
  const p: Profile = existing ? touch({ ...existing, ...values }) : { ...newRecord(), ...values }
  await db.put('profile', p)
  return p
}

// ---------- sessions & sets ----------

export async function startSession(routineDayId: string): Promise<Session> {
  const s: Session = { ...newRecord(), routineDayId, startedAt: nowIso() }
  await (await getDb()).put('sessions', s)
  return s
}

export async function finishSession(id: string): Promise<Session> {
  const db = await getDb()
  const s = await db.get('sessions', id)
  if (!s) throw new Error('Session not found')
  const done = touch({ ...s, endedAt: nowIso() })
  await db.put('sessions', done)
  return done
}

export async function addSet(entry: Omit<SetEntry, keyof BaseRecord | 'performedAt'>): Promise<SetEntry> {
  const s: SetEntry = { ...newRecord(), ...entry, performedAt: nowIso() }
  await (await getDb()).put('sets', s)
  return s
}

export async function setsForSession(sessionId: string): Promise<SetEntry[]> {
  const sets = await (await getDb()).getAllFromIndex('sets', 'bySession', sessionId)
  return sets.sort((a, b) => a.performedAt.localeCompare(b.performedAt))
}

export async function finishedSessions(): Promise<Session[]> {
  const all = await (await getDb()).getAllFromIndex('sessions', 'byStartedAt')
  return all.filter((s) => s.endedAt)
}

export async function lastFinishedSession(): Promise<Session | undefined> {
  return (await finishedSessions()).at(-1)
}

/** Sets for an exercise from the most recent finished session other than `excludeSessionId`. */
export async function lastSetsForExercise(exerciseId: string, excludeSessionId?: string): Promise<SetEntry[]> {
  const db = await getDb()
  const sets = await db.getAllFromIndex('sets', 'byExercise', exerciseId)
  const finished = new Set((await finishedSessions()).map((s) => s.id))
  const eligible = sets.filter((s) => s.sessionId !== excludeSessionId && finished.has(s.sessionId))
  if (eligible.length === 0) return []
  const latest = eligible.reduce((a, b) => (a.performedAt > b.performedAt ? a : b)).sessionId
  return eligible.filter((s) => s.sessionId === latest)
}

export async function allSetsForExercise(exerciseId: string): Promise<SetEntry[]> {
  return (await getDb()).getAllFromIndex('sets', 'byExercise', exerciseId)
}

// ---------- habits ----------

export async function getHabitDay(date = localDate()): Promise<HabitDay | undefined> {
  return (await getDb()).getFromIndex('habits', 'byDate', date)
}

export async function saveHabitDay(values: Omit<HabitDay, keyof BaseRecord | 'date'>, date = localDate()): Promise<HabitDay> {
  const db = await getDb()
  const existing = await db.getFromIndex('habits', 'byDate', date)
  const rec: HabitDay = existing ? touch({ ...existing, ...values }) : { ...newRecord(), date, ...values }
  await db.put('habits', rec)
  return rec
}

export async function habitDayCount(): Promise<number> {
  return (await getDb()).count('habits')
}

// ---------- export / import ----------

export interface ExportFile {
  app: 'habitos-plus'
  schemaVersion: number
  exportedAt: string
  profile: Profile[]
  sessions: Session[]
  sets: SetEntry[]
  habits: HabitDay[]
}

export async function exportAll(): Promise<ExportFile> {
  const db = await getDb()
  const [profile, sessions, sets, habits] = await Promise.all([
    db.getAll('profile'),
    db.getAll('sessions'),
    db.getAll('sets'),
    db.getAll('habits'),
  ])
  return { app: 'habitos-plus', schemaVersion: SCHEMA_VERSION, exportedAt: nowIso(), profile, sessions, sets, habits }
}

export interface ImportResult {
  added: number
  updated: number
  skipped: number
}

/**
 * Merges a backup into the local database. Records are matched by id and the
 * newer `updatedAt` wins, which is the same rule a future sync would use.
 */
export async function importAll(data: unknown): Promise<ImportResult> {
  const file = validateExport(data)
  const db = await getDb()
  const tx = db.transaction(STORES, 'readwrite')
  const result: ImportResult = { added: 0, updated: 0, skipped: 0 }

  for (const name of STORES) {
    const store = tx.objectStore(name)
    for (const incoming of file[name] as BaseRecord[]) {
      const current = (await store.get(incoming.id)) as BaseRecord | undefined
      if (!current) {
        if (name === 'habits') {
          // Same date under a different id: keep whichever was edited last.
          const h = incoming as HabitDay
          const clash = await tx.objectStore('habits').index('byDate').get(h.date)
          if (clash) {
            if (clash.updatedAt >= h.updatedAt) { result.skipped++; continue }
            await tx.objectStore('habits').delete(clash.id)
          }
        }
        await store.put(incoming as never)
        result.added++
      } else if (incoming.updatedAt > current.updatedAt) {
        await store.put(incoming as never)
        result.updated++
      } else {
        result.skipped++
      }
    }
  }
  await tx.done
  return result
}

function validateExport(data: unknown): ExportFile {
  if (!data || typeof data !== 'object') throw new Error('invalid-file')
  const d = data as Partial<ExportFile>
  if (d.app !== 'habitos-plus') throw new Error('invalid-file')
  if (typeof d.schemaVersion !== 'number' || d.schemaVersion > SCHEMA_VERSION) throw new Error('newer-version')
  for (const name of STORES) {
    const list = d[name]
    if (!Array.isArray(list)) throw new Error('invalid-file')
    for (const r of list as Partial<BaseRecord>[]) {
      if (typeof r?.id !== 'string' || typeof r.updatedAt !== 'string') throw new Error('invalid-file')
    }
  }
  return d as ExportFile
}
