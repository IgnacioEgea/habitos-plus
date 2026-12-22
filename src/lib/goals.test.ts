import { describe, expect, it } from 'vitest'
import type { GoalItem } from '../types'
import { generateDemo } from './demo'
import { blocks, checkGoal, daysBetween, fitTrend, liftPoints, project, weightPoints, type Point } from './goals'
import { addDays } from './plan'

const TODAY = '2026-12-22'
const goal = (g: Partial<GoalItem> = {}): GoalItem => ({ id: 'g', kind: 'weight', target: 76, start: 80, startDate: '2026-11-10', ...g })
/** One point every `every` days up to yesterday. */
const series = (n: number, every: number, value: (daysAgo: number) => number): Point[] =>
  Array.from({ length: n }, (_, i) => { const ago = (n - 1 - i) * every + 1; return { date: addDays(TODAY, -ago), value: value(ago) } })
const wobble = (d: number) => 0.3 * Math.sin(d * 2.3)

describe('trend', () => {
  it('finds a clean slope with no doubt', () => {
    const t = fitTrend(series(15, 2, (d) => 78 + (0.5 * d) / 7), TODAY)!
    expect(t.perWeek).toBeCloseTo(-0.5, 6)
    expect(t.high - t.low).toBeCloseTo(0, 6)
    expect(t.at(0)).toBeCloseTo(78, 6)
  })
  it('gets less sure further ahead', () => {
    const t = fitTrend(series(20, 2, (d) => 78 + wobble(d)), TODAY)!
    expect(t.half(60)).toBeGreaterThan(t.half(10))
  })
  it('its 80 % range holds the real slope about 8 times in 10, even with swings that carry over', () => {
    let s = 7
    const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647 }
    const normal = () => Math.sqrt(-2 * Math.log(rnd())) * Math.cos(2 * Math.PI * rnd())
    let hit = 0
    const runs = 600
    for (let k = 0; k < runs; k++) {
      let swing = 0
      const t = fitTrend(series(42, 1, (d) => { swing = 0.5 * swing + 0.35 * normal(); return 78 + (0.3 * d) / 7 + swing }), TODAY)!
      if (t.low <= -0.3 && t.high >= -0.3) hit++
    }
    expect(hit / runs).toBeGreaterThan(0.7)
    expect(hit / runs).toBeLessThan(0.9)
  })
})

describe('projection', () => {
  const losing = series(20, 2, (d) => 78 + (0.5 * d) / 7 + wobble(d))
  it('gives a date range when the trend is clear', () => {
    const p = project(goal(), losing, TODAY)
    expect(p.state).toBe('dated')
    // 2 kg at 0.5 kg a week is 28 days away.
    expect(daysBetween(TODAY, p.early!)).toBeLessThan(28)
    expect(daysBetween(TODAY, p.late!)).toBeGreaterThan(28)
    expect(p.progress).toBeCloseTo(0.5, 1)
  })
  it('compares with the deadline', () => {
    const by = (days: number) => project(goal({ deadline: addDays(TODAY, days) }), losing, TODAY)
    expect(by(80).deadline).toBe('ok')
    expect(by(28).deadline).toBe('tight')
    expect(by(10).deadline).toBe('late')
    expect(by(28).needed).toBeCloseTo(-0.5, 1)
    expect(by(-3).deadline).toBe('late')
    expect(by(-3).needed).toBeUndefined()
  })
  it('says when it is going the other way, too slowly or not clearly', () => {
    expect(project(goal({ target: 85, start: 80 }), losing, TODAY).state).toBe('away')
    expect(project(goal({ target: 40 }), losing, TODAY).state).toBe('slow')
    expect(project(goal({ target: 77 }), series(9, 3, (d) => 78 + 1.2 * Math.sin(d * 2.3) + 0.01 * d), TODAY).state).toBe('unclear')
  })
  it('asks for more data, and says how much', () => {
    expect(project(goal(), [], TODAY)).toMatchObject({ state: 'few', missing: { points: 8, days: 14 }, progress: 0 })
    expect(project(goal(), series(6, 1, () => 80), TODAY).missing).toEqual({ points: 2, days: 8 })
    expect(project(goal(), series(10, 1, () => 80).map((p) => ({ ...p, date: addDays(p.date, -30) })), TODAY).state).toBe('stale')
  })
  it('one light morning is not a reached weight goal, one lift is', () => {
    const dip = [...losing.slice(0, -1), { ...losing.at(-1)!, value: 75.9 }]
    expect(project(goal(), dip, TODAY).state).not.toBe('reached')
    expect(project(goal({ kind: 'lift', target: 100, start: 90 }), [{ date: '2026-12-20', value: 100 }], TODAY).state).toBe('reached')
    // A record from before the goal existed doesn't count.
    expect(project(goal({ kind: 'lift', target: 100, start: 90, startDate: '2026-12-21' }), [{ date: '2026-12-20', value: 100 }], TODAY).state).not.toBe('reached')
  })
})

describe('goal checks', () => {
  const p = { heightCm: 178, birthYear: 1997 }
  const c = (g: object, who: object = p) => checkGoal({ kind: 'weight', start: 80, target: 75, ...g }, who, TODAY)
  it('blocks unhealthy or impossible ones and warns about hurry', () => {
    expect(c({})).toBeNull()
    expect(c({ target: 80 })).toBe('same')
    expect(c({ target: 55 })).toBe('underweight')
    expect(c({}, { birthYear: 2010 })).toBe('minor')
    expect(c({ kind: 'lift', target: 85 }, { birthYear: 2010 })).toBeNull()
    expect(c({ deadline: TODAY })).toBe('past')
    expect(c({ deadline: addDays(TODAY, 28) })).toBe('fast')
    expect(c({ deadline: addDays(TODAY, 60) })).toBeNull()
    expect(blocks('fast')).toBe(false)
    expect(blocks('underweight')).toBe(true)
  })
})

it('demo: both goals get a date, and the planted gain of 0.2 kg a week is in range', () => {
  const d = generateDemo(new Date(2026, 11, 22))
  const [w, l] = d.profile[0].goals!
  const pw = project(w, weightPoints(d.intake), TODAY)
  expect(pw.state).toBe('dated')
  expect(pw.trend!.low).toBeLessThan(0.2)
  expect(pw.trend!.high).toBeGreaterThan(0.2)
  expect(project(l, liftPoints(l.exerciseId!, d.sessions, d.sets), TODAY).state).toBe('dated')
})
