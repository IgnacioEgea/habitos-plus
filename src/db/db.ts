import { openDB, type IDBPDatabase } from 'idb'
import type { BaseRecord, FoodEntry, HabitDay, IntakeDay, OwnFood, Profile, Session, SetEntry } from '../types'
import { localDate, nowIso } from '../lib/dates'
import { activeProfile } from './profiles'
import { ADDED_IN_2, SCHEMA_VERSION, STORES, upgradeSchema, type HabitosDB } from './schema'

export { SCHEMA_VERSION } from './schema'

export const DB_NAME = 'habitos-plus'
export const DEMO_DB_NAME = 'habitos-plus-demo'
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

let dbPromise: Promise<IDBPDatabase<HabitosDB>> | null = null

/** Demo data, or the active person's own database. */
export function currentDbName(): string {
  return isDemoMode() ? DEMO_DB_NAME : activeProfile()?.dbName ?? DB_NAME
}

export function getDb(): Promise<IDBPDatabase<HabitosDB>> {
  dbPromise ??= openDB<HabitosDB>(currentDbName(), SCHEMA_VERSION, {
    upgrade: upgradeSchema,
    // Another tab wants to delete or upgrade this database: let it.
    blocking() { void resetDbConnection() },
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

/** Forget the cached connection (after switching person, and in tests). */
export async function resetDbConnection(): Promise<void> {
  const open = dbPromise
  dbPromise = null
  try { (await open)?.close() } catch { /* never opened */ }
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

export async function finishSession(id: string, endedAt = nowIso()): Promise<Session> {
  const db = await getDb()
  const s = await db.get('sessions', id)
  if (!s) throw new Error('Session not found')
  const done = touch({ ...s, endedAt })
  await db.put('sessions', done)
  return done
}

export async function addSet(entry: Omit<SetEntry, keyof BaseRecord | 'performedAt'>): Promise<SetEntry> {
  const s: SetEntry = { ...newRecord(), ...entry, performedAt: nowIso() }
  await (await getDb()).put('sets', s)
  return s
}

/** Remove a session and its sets: an empty workout, or one logged by mistake. */
export async function discardSession(id: string): Promise<void> {
  const db = await getDb()
  const tx = db.transaction(['sessions', 'sets'], 'readwrite')
  const sets = tx.objectStore('sets')
  for (const k of await sets.index('bySession').getAllKeys(id)) await sets.delete(k)
  await tx.objectStore('sessions').delete(id)
  await tx.done
}

export async function deleteSet(id: string): Promise<void> {
  await (await getDb()).delete('sets', id)
}

export interface OpenWorkout { session: Session; sets: SetEntry[] }

/** The latest workout that was started, has sets and was never finished. */
export async function openWorkout(): Promise<OpenWorkout | undefined> {
  const all = await (await getDb()).getAllFromIndex('sessions', 'byStartedAt')
  for (const session of all.filter((s) => !s.endedAt).reverse()) {
    const sets = await setsForSession(session.id)
    if (sets.length) return { session, sets }
  }
  return undefined
}

/** End a workout: at its last set if it was left open, or drop it if nothing was logged. */
export async function closeSession(id: string, endedAt?: string): Promise<Session | undefined> {
  const last = (await setsForSession(id)).at(-1)
  if (!last) { await discardSession(id); return undefined }
  return finishSession(id, endedAt ?? last.performedAt)
}

/** Before starting a new workout, tidy up any that were left open. No logged set is lost. */
export async function closeOpenSessions(): Promise<void> {
  const all = await (await getDb()).getAll('sessions')
  for (const s of all) if (!s.endedAt) await closeSession(s.id)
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

// ---------- food, water & supplements ----------

export async function allFood(): Promise<FoodEntry[]> {
  return (await getDb()).getAllFromIndex('food', 'byDate')
}

export async function foodForDate(date = localDate()): Promise<FoodEntry[]> {
  const list = await (await getDb()).getAllFromIndex('food', 'byDate', date)
  return list.sort((a, b) => a.createdAt.localeCompare(b.createdAt))
}

export async function addFood(values: Omit<FoodEntry, keyof BaseRecord>): Promise<FoodEntry> {
  const e: FoodEntry = { ...newRecord(), ...values }
  await (await getDb()).put('food', e)
  return e
}

export async function updateFood(entry: FoodEntry): Promise<void> {
  await (await getDb()).put('food', touch(entry))
}

export async function deleteFood(id: string): Promise<void> {
  await (await getDb()).delete('food', id)
}

export async function ownFoods(): Promise<OwnFood[]> {
  return (await (await getDb()).getAll('ownFoods')).sort((a, b) => b.createdAt.localeCompare(a.createdAt))
}

export async function addOwnFood(values: Omit<OwnFood, keyof BaseRecord>): Promise<OwnFood> {
  const f: OwnFood = { ...newRecord(), ...values }
  await (await getDb()).put('ownFoods', f)
  return f
}

export async function deleteOwnFood(id: string): Promise<void> {
  await (await getDb()).delete('ownFoods', id)
}

export async function allIntake(): Promise<IntakeDay[]> {
  return (await getDb()).getAllFromIndex('intake', 'byDate')
}

/** Read and write in one transaction, so quick taps on "+ glass" all count. */
export async function changeIntake(date: string, change: (day: IntakeDay) => Partial<IntakeDay>): Promise<IntakeDay> {
  const tx = (await getDb()).transaction('intake', 'readwrite')
  const cur = (await tx.store.index('byDate').get(date)) ?? { ...newRecord(), date, waterMl: 0 }
  const next = touch({ ...cur, ...change(cur) })
  await tx.store.put(next)
  await tx.done
  return next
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
  food: FoodEntry[]
  ownFoods: OwnFood[]
  intake: IntakeDay[]
}

export async function exportAll(): Promise<ExportFile> {
  const db = await getDb()
  const [profile, sessions, sets, habits, food, ownFoods, intake] = await Promise.all([
    db.getAll('profile'),
    db.getAll('sessions'),
    db.getAll('sets'),
    db.getAll('habits'),
    db.getAll('food'),
    db.getAll('ownFoods'),
    db.getAll('intake'),
  ])
  return { app: 'habitos-plus', schemaVersion: SCHEMA_VERSION, exportedAt: nowIso(), profile, sessions, sets, habits, food, ownFoods, intake }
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
        if (name === 'habits' || name === 'intake') {
          // Same date under a different id: keep whichever was edited last.
          const h = incoming as HabitDay | IntakeDay
          const byDay = tx.objectStore(name)
          const clash = await byDay.index('byDate').get(h.date)
          if (clash) {
            if (clash.updatedAt >= h.updatedAt) { result.skipped++; continue }
            await byDay.delete(clash.id)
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
    // Backups made before the food diary simply have none.
    if (d.schemaVersion < 2 && ADDED_IN_2.includes(name)) (d as Record<string, unknown>)[name] ??= []
    const list = d[name]
    if (!Array.isArray(list)) throw new Error('invalid-file')
    for (const r of list as Partial<BaseRecord>[]) {
      if (typeof r?.id !== 'string' || typeof r.updatedAt !== 'string') throw new Error('invalid-file')
    }
  }
  return d as ExportFile
}
