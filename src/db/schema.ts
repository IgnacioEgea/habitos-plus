import type { DBSchema, IDBPDatabase } from 'idb'
import type { HabitDay, Profile, Session, SetEntry } from '../types'

export const SCHEMA_VERSION = 1

export interface HabitosDB extends DBSchema {
  profile: { key: string; value: Profile }
  sessions: { key: string; value: Session; indexes: { byStartedAt: string } }
  sets: { key: string; value: SetEntry; indexes: { bySession: string; byExercise: string } }
  habits: { key: string; value: HabitDay; indexes: { byDate: string } }
}

export type StoreName = 'profile' | 'sessions' | 'sets' | 'habits'
export const STORES: StoreName[] = ['profile', 'sessions', 'sets', 'habits']

export function upgradeSchema(db: IDBPDatabase<HabitosDB>, oldVersion: number): void {
  if (oldVersion < 1) {
    db.createObjectStore('profile', { keyPath: 'id' })
    const sessions = db.createObjectStore('sessions', { keyPath: 'id' })
    sessions.createIndex('byStartedAt', 'startedAt')
    const sets = db.createObjectStore('sets', { keyPath: 'id' })
    sets.createIndex('bySession', 'sessionId')
    sets.createIndex('byExercise', 'exerciseId')
    const habits = db.createObjectStore('habits', { keyPath: 'id' })
    habits.createIndex('byDate', 'date', { unique: true })
  }
}
