import { beforeEach, describe, expect, it } from 'vitest'
import { IDBFactory } from 'fake-indexeddb'
import type { FoodEntry, IntakeDay } from '../types'
import { foodForDate, resetDbConnection } from '../db/db'
import { generateDemo } from './demo'
import { compare, comparePeriods, stateOn, takenDays, type Lift } from './periods'
import { addDays } from './plan'
import { weekStart } from './stats'
import { setShake } from './supplements'

const DAY = '2026-12-22'
const base = { id: 'x', createdAt: '', updatedAt: '' }
const intake = (n: number, v: (ago: number) => boolean | undefined): IntakeDay[] =>
  Array.from({ length: n }, (_, i) => ({ ...base, date: addDays(DAY, -i - 1), waterMl: 0, creatine: v(i + 1) }))
const food = (date: string, foodId: string) => ({ ...base, date, foodId }) as FoodEntry

describe('periods', () => {
  const state = (d: IntakeDay[]) => stateOn('creatine', takenDays('creatine', d, []), DAY)
  it('needs steady use, or steady non-use, over four weeks', () => {
    expect(state(intake(28, () => true))).toBe('with')
    expect(state(intake(28, () => false))).toBe('without')
    expect(state(intake(28, (ago) => ago <= 14))).toBeNull()
  })
  it('an unanswered day is not a no', () => {
    expect(state(intake(28, () => undefined))).toBeNull()
    expect(state(intake(13, () => false))).toBeNull()
  })
  it('shakes come from the food diary, and days asked in the check-in count as no', () => {
    const m = takenDays('shake', [{ ...base, date: '2026-12-01', waterMl: 0, asked: true }, { ...base, date: '2026-12-02', waterMl: 250 }], [food('2026-12-03', 'rice'), food('2026-12-04', 'whey'), food('2026-12-04', 'rice')])
    expect([...m]).toEqual([['2026-12-01', false], ['2026-12-03', false], ['2026-12-04', true]])
  })
})

describe('comparison', () => {
  let s = 11
  const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647 }
  const normal = () => Math.sqrt(-2 * Math.log(rnd())) * Math.cos(2 * Math.PI * rnd())
  /** Six weeks off, a gap, eight weeks on: 0.5 % progress a week, plus noise by week, workout and lift. */
  function simulate(effect: number, noise = 1): (Lift & { on: boolean })[] {
    const out: (Lift & { on: boolean })[] = []
    let spell = 0
    for (let w = 0; w < 18; w++) {
      spell = 0.4 * spell + 0.014 * normal() * noise
      if (w >= 6 && w < 10) continue
      ;[0, 1, 3, 5].forEach((d, i) => {
        const form = 0.03 * normal() * noise
        for (let e = 0; e < 5; e++) out.push({ exerciseId: `${i}-${e}`, sessionId: `${w}-${d}`, date: addDays('2026-01-05', w * 7 + d), on: w >= 10, y: 0.005 * w + spell + form + 0.02 * normal() * noise + (w >= 10 ? Math.log(1 + effect) : 0) })
      })
    }
    return out
  }
  it('separates a lasting change from normal progress', () => {
    expect(compare(simulate(0.05, 0))!.diff).toBeCloseTo(0.05, 2)
    expect(compare(simulate(0, 0))!.diff).toBeCloseTo(0, 2)
  })
  it('with no real effect, says so about 95 times in 100', () => {
    let wrong = 0
    for (let k = 0; k < 300; k++) { const c = compare(simulate(0))!; if (c.low > 0 || c.high < 0) wrong++ }
    expect(wrong / 300).toBeLessThan(0.1)
  })
  it('gives nothing when everything is on one side', () => {
    expect(compare(simulate(0).filter((l) => l.on))).toBeNull()
  })
})

it('demo: creatine is comparable and, having no planted effect, unclear; shakes need more data', () => {
  const d = generateDemo(new Date(2026, 11, 22))
  const run = (w: 'creatine' | 'shake') => comparePeriods(w, d.sessions, d.sets, d.intake, d.food, weekStart, DAY)
  const c = run('creatine')
  expect(c.verdict).toBe('unclear')
  expect(c.with).toBeGreaterThanOrEqual(8)
  expect(c.without).toBeGreaterThanOrEqual(8)
  expect(run('shake').verdict).toBe('too-few')
})

describe('shake switch', () => {
  beforeEach(async () => { await resetDbConnection(); globalThis.indexedDB = new IDBFactory() })
  it('adds one entry at most, and takes it away', async () => {
    await setShake(DAY, true)
    await setShake(DAY, true)
    expect((await foodForDate(DAY)).map((e) => e.foodId)).toEqual(['whey'])
    await setShake(DAY, false)
    expect(await foodForDate(DAY)).toEqual([])
  })
})
