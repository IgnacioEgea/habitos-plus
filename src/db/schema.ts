import type { DBSchema, IDBPDatabase } from 'idb'
import type { FoodEntry, HabitDay, IntakeDay, OwnFood, Profile, Session, SetEntry } from '../types'

export const SCHEMA_VERSION = 2

export interface HabitosDB extends DBSchema {
  profile: { key: string; value: Profile }
  sessions: { key: string; value: Session; indexes: { byStartedAt: string } }
  sets: { key: string; value: SetEntry; indexes: { bySession: string; byExercise: string } }
  habits: { key: string; value: HabitDay; indexes: { byDate: string } }
  food: { key: string; value: FoodEntry; indexes: { byDate: string } }
  ownFoods: { key: string; value: OwnFood }
  intake: { key: string; value: IntakeDay; indexes: { byDate: string } }
}

export type StoreName = 'profile' | 'sessions' | 'sets' | 'habits' | 'food' | 'ownFoods' | 'intake'
export const STORES: StoreName[] = ['profile', 'sessions', 'sets', 'habits', 'food', 'ownFoods', 'intake']
/** Stores that backups from schema 1 don't have. */
export const ADDED_IN_2: StoreName[] = ['food', 'ownFoods', 'intake']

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
  if (oldVersion < 2) {
    db.createObjectStore('food', { keyPath: 'id' }).createIndex('byDate', 'date')
    db.createObjectStore('ownFoods', { keyPath: 'id' })
    db.createObjectStore('intake', { keyPath: 'id' }).createIndex('byDate', 'date', { unique: true })
  }
}
