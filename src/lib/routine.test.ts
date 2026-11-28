import { describe, expect, it } from 'vitest'
import { EXERCISES, getExercise, hasExercise } from '../data/catalog'
import { generateRoutine } from './routine'
import type { Equipment, Goal, Level } from '../types'

const ALL: Equipment[] = ['barbell', 'dumbbell', 'machine', 'cable', 'bodyweight']
const LEVELS: Level[] = ['beginner', 'intermediate', 'advanced']
const GOALS: Goal[] = ['strength', 'hypertrophy', 'fatLoss', 'endurance', 'general']

describe('exercise catalog', () => {
  it('has around 50+ exercises with unique ids', () => {
    expect(EXERCISES.length).toBeGreaterThanOrEqual(50)
    expect(new Set(EXERCISES.map((e) => e.id)).size).toBe(EXERCISES.length)
  })
  it('every exercise is bilingual and links to existing alternatives', () => {
    for (const e of EXERCISES) {
      expect(e.name.es && e.name.en && e.technique.es && e.technique.en, e.id).toBeTruthy()
      expect(e.alternatives.length, e.id).toBeGreaterThan(0)
      for (const a of e.alternatives) expect(hasExercise(a), `${e.id} → ${a}`).toBe(true)
    }
  })
})

describe('generateRoutine', () => {
  for (const days of [2, 3, 4, 5, 6]) {
    for (const level of LEVELS) {
      for (const goal of GOALS) {
        it(`${days} days · ${level} · ${goal}`, () => {
          const r = generateRoutine({ daysPerWeek: days, level, goal, equipment: ALL })
          expect(r).toHaveLength(days)
          expect(new Set(r.map((d) => d.id)).size).toBe(days)
          for (const d of r) {
            expect(d.slots.length).toBeGreaterThanOrEqual(4)
            const ids = d.slots.map((s) => s.exerciseId)
            expect(new Set(ids).size, d.id).toBe(ids.length) // no repeats within a day
          }
        })
      }
    }
  }

  it('respects equipment: bodyweight-only gives a usable routine', () => {
    const r = generateRoutine({ daysPerWeek: 3, level: 'intermediate', goal: 'general', equipment: ['bodyweight'] })
    for (const d of r) {
      expect(d.slots.length).toBeGreaterThanOrEqual(3)
      for (const s of d.slots) expect(getExercise(s.exerciseId).equipment).toBe('bodyweight')
    }
  })

  it('never gives beginners exercises above their level', () => {
    const r = generateRoutine({ daysPerWeek: 4, level: 'beginner', goal: 'hypertrophy', equipment: ALL })
    for (const s of r.flatMap((d) => d.slots)) expect(getExercise(s.exerciseId).level).toBe('beginner')
  })

  it('is deterministic', () => {
    const p = { daysPerWeek: 4, level: 'intermediate' as const, goal: 'strength' as const, equipment: ALL }
    expect(generateRoutine(p)).toEqual(generateRoutine(p))
  })

  it('endurance uses the highest reps and shortest rests', () => {
    const e = generateRoutine({ daysPerWeek: 3, level: 'intermediate', goal: 'endurance', equipment: ALL })[0].slots[0]
    const f = generateRoutine({ daysPerWeek: 3, level: 'intermediate', goal: 'fatLoss', equipment: ALL })[0].slots[0]
    const h = generateRoutine({ daysPerWeek: 3, level: 'intermediate', goal: 'hypertrophy', equipment: ALL })[0].slots[0]
    expect(e.repMin).toBeGreaterThan(f.repMax - 1)
    expect(f.restSec).toBeLessThan(h.restSec)
  })

  it('strength uses heavier prescriptions than general', () => {
    const s = generateRoutine({ daysPerWeek: 3, level: 'intermediate', goal: 'strength', equipment: ALL })[0].slots[0]
    const g = generateRoutine({ daysPerWeek: 3, level: 'intermediate', goal: 'general', equipment: ALL })[0].slots[0]
    expect(s.repMax).toBeLessThan(g.repMin)
  })
})
