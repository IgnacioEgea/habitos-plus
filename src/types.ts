export type Id = string
export type Locale = 'es' | 'en'
export type Localized = Record<Locale, string>

export type Equipment = 'barbell' | 'dumbbell' | 'machine' | 'cable' | 'bodyweight'
export type Level = 'beginner' | 'intermediate' | 'advanced'
export type Goal = 'strength' | 'hypertrophy' | 'general'

/** Every stored record carries these so a future sync can merge by id + updatedAt. */
export interface BaseRecord {
  id: Id
  createdAt: string
  updatedAt: string
}

export interface Exercise {
  id: string
  name: Localized
  muscles: string[]
  equipment: Equipment
  level: Level
  /** Weight step used by the progression rule, in kg. 0 = bodyweight. */
  incrementKg: number
  /** Suggested first-time load in kg. */
  startKg: number
  technique: Localized
  alternatives: string[]
}

export interface RoutineSlot {
  exerciseId: string
  sets: number
  repMin: number
  repMax: number
  restSec: number
}

export interface RoutineDay {
  id: string
  name: Localized
  slots: RoutineSlot[]
}

export interface Profile extends BaseRecord {
  goal: Goal
  daysPerWeek: number
  equipment: Equipment[]
  level: Level
}

export interface Session extends BaseRecord {
  routineDayId: string
  startedAt: string
  endedAt?: string
}

export interface SetEntry extends BaseRecord {
  sessionId: Id
  exerciseId: string
  /** The exercise originally planned, when swapped via "machine busy". */
  plannedExerciseId?: string
  setIndex: number
  weightKg: number
  reps: number
  performedAt: string
}

export interface HabitDay extends BaseRecord {
  /** Local calendar date, YYYY-MM-DD. One record per date. */
  date: string
  sleepHours?: number
  caffeineCups?: number
  steps?: number
  mood?: number
  energy?: number
}
