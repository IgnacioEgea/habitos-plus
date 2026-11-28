import { describe, expect, it } from 'vitest'
import { analyse, welch } from './insights'
import { generateDemo, PLANTED } from './demo'
import { tQuantile } from './tdist'

describe('t distribution', () => {
  it('matches table values', () => {
    expect(tQuantile(0.975, 10)).toBeCloseTo(2.228, 3)
    expect(tQuantile(0.975, 30)).toBeCloseTo(2.042, 3)
    expect(tQuantile(0.975, 1000)).toBeCloseTo(1.962, 2)
  })
})

describe('welch', () => {
  it('refuses tiny groups', () => {
    expect(welch([1, 2, 3], [1, 2, 3, 4, 5]).verdict).toBe('too-few')
  })
  it('finds an obvious difference', () => {
    const r = welch([0.1, 0.12, 0.09, 0.11, 0.1], [0, 0.01, -0.01, 0.02, 0])
    expect(r.verdict).toBe('positive')
    expect(r.low).toBeGreaterThan(0)
  })
})

describe('insights on demo data', () => {
  const demo = generateDemo(new Date(2026, 10, 28))
  const res = analyse(demo.sessions, demo.sets, demo.habits)
  const get = (k: string) => res.effects.find((e) => e.key === k)!

  it('is deterministic', () => {
    expect(generateDemo(new Date(2026, 10, 28))).toEqual(demo)
  })
  it('has enough data', () => {
    expect(res.ready).toBe(true)
    expect(demo.sessions.length).toBeGreaterThan(40)
  })
  it('detects the planted sleep effect (direction and significance; size is attenuated, see README)', () => {
    const s = get('sleep')
    expect(s.verdict).toBe('positive')
    expect(s.diff).toBeGreaterThan(0.01)
    expect(s.diff).toBeLessThan(PLANTED.sleep + 0.01)
  })
  it('does not claim an effect for steps', () => {
    expect(get('steps').verdict).toBe('unclear')
  })
})

describe('readiness', () => {
  it('reports what is missing', () => {
    const res = analyse([], [], [])
    expect(res.ready).toBe(false)
    expect(res.missingDays).toBe(21)
    expect(res.missingSessions).toBe(12)
  })
})
