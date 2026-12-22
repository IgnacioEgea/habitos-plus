import { beforeEach, describe, expect, it } from 'vitest'
import { IDBFactory } from 'fake-indexeddb'
import { openDB } from 'idb'
import { FOODS, findFood, searchFoods } from '../data/foods'
import { addFood, allIntake, changeIntake, exportAll, foodForDate, importAll, resetDbConnection, saveHabitDay, getHabitDay } from '../db/db'
import type { FoodEntry, Profile } from '../types'
import { generateDemo } from './demo'
import { dayTotals, nutrientsFor, recentFoodIds, targetsFor, waterGoal } from './nutrition'

const NOW = new Date(2026, 11, 22)
const man = { weightKg: 78, heightCm: 178, birthYear: 1997, sex: 'male', goal: 'general', activity: 'low' } as const
const ok = (p: Parameters<typeof targetsFor>[0]) => { const r = targetsFor(p, NOW); if (!r.ok) throw new Error(r.why); return r }

describe('food list', () => {
  it('has unique ids and sane values', () => {
    expect(new Set(FOODS.map((f) => f.id)).size).toBe(FOODS.length)
    for (const f of FOODS) {
      const [kcal, p, c, fat] = f.per100
      expect(f.serving.g, f.id).toBeGreaterThan(0)
      expect(p + c + fat, f.id).toBeLessThanOrEqual(101)
      expect(kcal, f.id).toBeLessThanOrEqual(900)
    }
  })
  it('scales by weight', () => {
    expect(nutrientsFor(findFood('chicken-breast')!, 200)).toEqual({ kcal: 330, protein: 62, carbs: 0, fat: 7.2 })
  })
  it('searches without accents, in both languages, best matches first', () => {
    expect(searchFoods(FOODS, 'platano')[0].id).toBe('banana')
    expect(searchFoods(FOODS, 'salmon')[0].id).toBe('salmon')
    expect(searchFoods(FOODS, 'pollo arroz').map((f) => f.id)).toEqual(['chicken-rice'])
    expect(searchFoods(FOODS, 'xyz')).toEqual([])
  })
})

describe('targets', () => {
  it('Mifflin-St Jeor × activity, as a range', () => {
    // 780 + 1112.5 − 145 + 5 = 1752.5 → × 1.4–1.6
    expect(ok(man).targets.kcal).toEqual([2450, 2800])
    expect(ok({ ...man, goal: 'hypertrophy' }).targets.protein).toEqual([125, 170])
  })
  it('is wider when it knows less', () => {
    const [lo, hi] = ok({ ...man, sex: undefined, activity: undefined }).targets.kcal
    expect(lo).toBeLessThan(2450)
    expect(hi).toBeGreaterThan(2800)
  })
  it('never goes below resting energy, and no deficit when underweight', () => {
    const w = { weightKg: 60, heightCm: 165, birthYear: 1976, sex: 'female', goal: 'fatLoss', activity: 'low' } as const
    const rest = 600 + 1031.25 - 250 - 161
    expect(ok(w).targets.kcal[0]).toBeGreaterThanOrEqual(rest - 25)
    const thin = ok({ ...w, weightKg: 48 })
    expect(thin.cautious).toBe(true)
    expect(thin.targets.kcal).toEqual(ok({ ...w, weightKg: 48, goal: 'general' }).targets.kcal)
  })
  it('gives none to minors or with missing details', () => {
    expect(targetsFor({ ...man, birthYear: 2010 }, NOW)).toEqual({ ok: false, why: 'minor' })
    expect(targetsFor({ ...man, birthYear: 2010, weightKg: undefined }, NOW)).toEqual({ ok: false, why: 'minor' })
    expect(targetsFor({ ...man, weightKg: undefined }, NOW)).toEqual({ ok: false, why: 'missing' })
  })
  it('ranges are always in order', () => {
    for (const goal of ['strength', 'hypertrophy', 'fatLoss', 'endurance', 'general'] as Profile['goal'][])
      for (const weightKg of [40, 70, 140]) for (const activity of ['low', 'medium', 'high', undefined] as Profile['activity'][])
        for (const [lo, hi] of Object.values(ok({ ...man, goal, weightKg, activity }).targets)) expect(lo).toBeLessThan(hi)
  })
  it('water range is wider without sex', () => {
    expect(waterGoal('male')).toEqual([2, 2])
    expect(waterGoal(undefined)).toEqual([1.6, 2])
  })
})

const entry = (date: string, meal: FoodEntry['meal'], foodId: string, at = `${date}T10:00:00.000Z`): FoodEntry =>
  ({ id: `${date}${meal}${foodId}${at}`, createdAt: at, updatedAt: at, date, meal, foodId, name: { es: foodId, en: foodId }, grams: 100, servingG: 100, kcal: 100, protein: 10, carbs: 5, fat: 2 })

it('recent foods: latest first, no repeats', () => {
  expect(recentFoodIds([entry('2026-12-01', 'lunch', 'a'), entry('2026-12-02', 'lunch', 'b'), entry('2026-12-03', 'lunch', 'a')])).toEqual(['a', 'b'])
})

it('a day with one meal is not a full day', () => {
  const [a, b] = dayTotals([entry('2026-12-01', 'lunch', 'a'), entry('2026-12-02', 'lunch', 'a'), entry('2026-12-02', 'dinner', 'a')], ['2026-12-01', '2026-12-02'])
  expect([a.full, b.full, b.total.kcal]).toEqual([false, true, 200])
})

describe('storage', () => {
  beforeEach(async () => { await resetDbConnection(); globalThis.indexedDB = new IDBFactory() })

  it('quick taps on water all count', async () => {
    await Promise.all([1, 2, 3].map(() => changeIntake('2026-12-22', (d) => ({ waterMl: d.waterMl + 250 }))))
    expect((await allIntake()).map((d) => d.waterMl)).toEqual([750])
  })

  it('round-trips in a backup, and older backups without food still import', async () => {
    const { id: _i, createdAt: _c, updatedAt: _u, ...values } = entry('2026-12-22', 'lunch', 'rice')
    void _i; void _c; void _u
    await addFood(values)
    const file = await exportAll()
    await resetDbConnection(); globalThis.indexedDB = new IDBFactory()
    await importAll(file)
    expect(await foodForDate('2026-12-22')).toHaveLength(1)
    const { food: _f, ownFoods: _o, intake: _n, ...old } = file
    void _f; void _o; void _n
    await expect(importAll({ ...old, schemaVersion: 1 })).resolves.toBeTruthy()
    await expect(importAll({ ...old, schemaVersion: 2 })).rejects.toThrow('invalid-file')
  })

  it('upgrades a version 1 database and keeps its data', async () => {
    const v1 = await openDB('habitos-plus', 1, { upgrade(db) {
      db.createObjectStore('profile', { keyPath: 'id' })
      db.createObjectStore('sessions', { keyPath: 'id' }).createIndex('byStartedAt', 'startedAt')
      const sets = db.createObjectStore('sets', { keyPath: 'id' }); sets.createIndex('bySession', 'sessionId'); sets.createIndex('byExercise', 'exerciseId')
      db.createObjectStore('habits', { keyPath: 'id' }).createIndex('byDate', 'date', { unique: true })
    } })
    await v1.put('habits', { id: 'h', date: '2026-12-01', sleepHours: 8, createdAt: 'x', updatedAt: 'x' })
    v1.close()
    expect((await getHabitDay('2026-12-01'))?.sleepHours).toBe(8)
    expect(await foodForDate('2026-12-01')).toEqual([])
    await saveHabitDay({ sleepHours: 7 }, '2026-12-02')
  })
})

it('demo meals average inside the demo person\'s range', () => {
  const d = generateDemo(NOW)
  const dates = [...new Set(d.food.map((e) => e.date))].slice(0, -1)
  const full = dayTotals(d.food, dates).filter((x) => x.full)
  const avg = full.reduce((n, x) => n + x.total.kcal, 0) / full.length
  const [lo, hi] = ok(d.profile[0]).targets.kcal
  expect(avg).toBeGreaterThan(lo)
  expect(avg).toBeLessThan(hi)
})
