export type Id = string
export type Locale = 'es' | 'en'
export type Localized = Record<Locale, string>

export type Equipment = 'barbell' | 'dumbbell' | 'machine' | 'cable' | 'bodyweight'
export type Level = 'beginner' | 'intermediate' | 'advanced'
export type Goal = 'strength' | 'hypertrophy' | 'fatLoss' | 'endurance' | 'general'
export type Pattern =
  | 'horizontal-push' | 'vertical-push' | 'horizontal-pull' | 'vertical-pull'
  | 'squat' | 'hinge' | 'lunge' | 'knee-flexion' | 'knee-extension' | 'calf'
  | 'chest-fly' | 'lateral-delt' | 'rear-delt' | 'biceps' | 'triceps' | 'core'

/** Every stored record carries these so a future sync can merge by id + updatedAt. */
export interface BaseRecord {
  id: Id
  createdAt: string
  updatedAt: string
}

export interface Exercise {
  id: string
  pattern: Pattern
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

export type SlotRole = 'main' | 'secondary' | 'accessory'

export interface RoutineSlot {
  exerciseId: string
  role: SlotRole
  sets: number
  repMin: number
  repMax: number
  restSec: number
  /** Own routines only: the weight to start with when there is no history yet. */
  startKg?: number
}

export interface RoutineDay {
  id: string
  name: Localized
  slots: RoutineSlot[]
}

export type Sex = 'male' | 'female'

/** Personal details. Optional in the type because profiles from before v1.1 lack them. */
export interface PersonalInfo {
  name?: string
  /** Stored instead of age so the age stays right as years pass. */
  birthYear?: number
  heightCm?: number
  weightKg?: number
  /** Only used for calorie estimates; left out means "prefer not to say". */
  sex?: Sex
}

/**
 * guided: the app builds the routine from goal, days, equipment and level.
 * custom: the person writes their own days and exercises.
 */
export type RoutineMode = 'guided' | 'custom'

export interface Profile extends BaseRecord, PersonalInfo {
  /** Missing on profiles from before modes existed, which means guided. */
  mode?: RoutineMode
  customRoutine?: RoutineDay[]
  /** Exercises the person typed in that are not in the built-in list. */
  customExercises?: Exercise[]
  /** Auto-start the rest timer after each set. Defaults to on when guided, off for an own routine. */
  restTimer?: boolean
  /** ISO weekdays (1 = Monday) the person plans to train on. Missing = the app's default spread. */
  trainingDays?: number[]
  /** One-off changes to the calendar: date → train (true) or rest (false). */
  planOverrides?: Record<string, boolean>
  /** How much the person moves outside training. Narrows the calorie range. */
  activity?: 'low' | 'medium' | 'high'
  /** Food diary without calories, grams or targets. */
  hideFoodNumbers?: boolean
  favoriteFoods?: string[]
  goals?: GoalItem[]
  goal: Goal
  daysPerWeek: number
  equipment: Equipment[]
  level: Level
}

/** Something to reach: a body weight, or an estimated 1RM on one exercise. */
export interface GoalItem {
  id: Id
  kind: 'weight' | 'lift'
  exerciseId?: string
  target: number
  /** Where it stood when the goal was set. */
  start: number
  startDate: string
  deadline?: string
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

export type Meal = 'breakfast' | 'lunch' | 'snack' | 'dinner'

export interface Nutrients {
  kcal: number
  protein: number
  carbs: number
  fat: number
}

/** One thing eaten. Name and nutrients are copied in, so the diary survives edits to the food. */
export interface FoodEntry extends BaseRecord, Nutrients {
  date: string
  meal: Meal
  foodId: string
  name: Localized
  grams: number
  /** Grams of one serving when it was logged. */
  servingG: number
}

/** A food or dish the person added. */
export interface OwnFood extends BaseRecord {
  name: string
  servingG: number
  /** Nutrients of one serving. */
  serving: Nutrients
  kind: 'food' | 'dish'
}

/** Water, supplements and body weight, one record per local date. */
export interface IntakeDay extends BaseRecord {
  date: string
  waterMl: number
  /** Missing means nobody said, which is not the same as "no". */
  creatine?: boolean
  /** The check-in asked about supplements that day, so no shake in the diary means no shake. */
  asked?: boolean
  weightKg?: number
}
