import { deleteDB, openDB } from 'idb'
import type { Profile } from '../types'
import { SCHEMA_VERSION, upgradeSchema, type HabitosDB } from './schema'

/**
 * Up to three people can share a device. Each person gets their own IndexedDB
 * database, so their sessions and habits can never mix and deleting a person
 * is a single deleteDB. The list of people lives in localStorage because the
 * app needs it synchronously, before any database is opened.
 */
export interface ProfileEntry {
  id: string
  name: string
  dbName: string
  createdAt: string
}

export const MAX_PROFILES = 3
export const LEGACY_DB = 'habitos-plus'
const REG_KEY = 'habitos-profiles'
const ACTIVE_KEY = 'habitos-active'
const PICKED_KEY = 'habitos-picked'

function read(): ProfileEntry[] {
  try {
    const raw = globalThis.localStorage?.getItem(REG_KEY)
    const list = raw ? (JSON.parse(raw) as ProfileEntry[]) : []
    return Array.isArray(list) ? list.filter((e) => e && typeof e.id === 'string' && typeof e.dbName === 'string') : []
  } catch { return [] }
}

function write(list: ProfileEntry[]): void {
  try { localStorage.setItem(REG_KEY, JSON.stringify(list)) } catch { /* storage blocked */ }
}

export function listProfiles(): ProfileEntry[] {
  return read()
}

export function activeProfile(): ProfileEntry | undefined {
  const list = read()
  let id: string | null = null
  try { id = globalThis.localStorage?.getItem(ACTIVE_KEY) ?? null } catch { /* ignore */ }
  return list.find((e) => e.id === id) ?? list[0]
}

export function setActiveProfile(id: string): void {
  try {
    localStorage.setItem(ACTIVE_KEY, id)
    sessionStorage.setItem(PICKED_KEY, '1')
  } catch { /* ignore */ }
}

/** On a shared device the app asks "who is training?" once per browser session. */
export function pickedThisSession(): boolean {
  try { return globalThis.sessionStorage?.getItem(PICKED_KEY) === '1' } catch { return true }
}

export function addProfileEntry(name: string): ProfileEntry {
  const list = read()
  if (list.length >= MAX_PROFILES) throw new Error('max-profiles')
  const id = crypto.randomUUID()
  // The first person reuses the original database name, so nothing is orphaned.
  const dbName = list.some((e) => e.dbName === LEGACY_DB) ? `${LEGACY_DB}-${id}` : LEGACY_DB
  const entry: ProfileEntry = { id, name, dbName, createdAt: new Date().toISOString() }
  write([...list, entry])
  return entry
}

export function renameProfileEntry(id: string, name: string): void {
  write(read().map((e) => (e.id === id ? { ...e, name } : e)))
}

export async function removeProfileEntry(id: string): Promise<void> {
  const list = read()
  const entry = list.find((e) => e.id === id)
  if (!entry) return
  write(list.filter((e) => e.id !== id))
  try { if (localStorage.getItem(ACTIVE_KEY) === id) localStorage.removeItem(ACTIVE_KEY) } catch { /* ignore */ }
  // Not awaited: if another tab still has the database open, deletion
  // finishes when it lets go, and the person is already gone from the list.
  const done = deleteDB(entry.dbName)
  await Promise.race([done, new Promise((r) => setTimeout(r, 1000))])
}

/**
 * Builds the list when it is empty: on first launch after the update (the
 * single-person database becomes the first profile) or if localStorage was
 * cleared while the databases survived.
 */
export async function bootstrapProfiles(): Promise<ProfileEntry[]> {
  if (read().length > 0) return read()
  let names = [LEGACY_DB]
  try {
    const dbs = await indexedDB.databases?.()
    if (dbs) names = dbs.map((d) => d.name ?? '').filter((n) => n === LEGACY_DB || (n.startsWith(`${LEGACY_DB}-`) && n !== `${LEGACY_DB}-demo`))
  } catch { /* databases() unsupported: just check the original one */ }

  const found: ProfileEntry[] = []
  for (const dbName of names.slice(0, MAX_PROFILES)) {
    const p = await peekProfile(dbName)
    if (p) found.push({ id: dbName === LEGACY_DB ? p.id : dbName.slice(LEGACY_DB.length + 1), name: p.name ?? '', dbName, createdAt: p.createdAt })
  }
  if (found.length) write(found)
  return found
}

async function peekProfile(dbName: string): Promise<Profile | undefined> {
  try {
    // Same schema as the app, so peeking at a missing database leaves a valid empty one.
    const db = await openDB<HabitosDB>(dbName, SCHEMA_VERSION, { upgrade: upgradeSchema })
    try {
      const all = await db.getAll('profile')
      return all.sort((a, b) => a.updatedAt.localeCompare(b.updatedAt)).at(-1)
    } finally { db.close() }
  } catch { return undefined }
}

export function ageFrom(birthYear?: number, now = new Date()): number | undefined {
  return birthYear ? now.getFullYear() - birthYear : undefined
}
