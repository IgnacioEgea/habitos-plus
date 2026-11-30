import { describe, expect, it } from 'vitest'
import { getExercise } from '../data/catalog'
import { nextTarget } from './progression'
import { copyRoutine, defaultSlot, makeCustomExercise, newDay, routineFor, routineValid, usesRestTimer } from './routineMode'
import { generateRoutine } from './routine'
import type { Profile } from '../types'

const base: Profile = { id: 'p', createdAt: '', updatedAt: '', goal: 'hypertrophy', daysPerWeek: 3, level: 'beginner', equipment: ['dumbbell', 'machine'] }

describe('routine modes', () => {
  it('guided (or missing mode) uses the generated routine', () => {
    expect(routineFor(base)).toEqual(generateRoutine(base))
    expect(routineFor({ ...base, mode: 'guided' })).toEqual(generateRoutine(base))
  })

  it('own routine uses what the person wrote, including their own exercises', () => {
    const own = makeCustomExercise('Hip thrust en máquina', 'legs', 'machine')
    const day = { ...newDay(0), slots: [{ ...defaultSlot(own.id), startKg: 40 }] }
    const p: Profile = { ...base, mode: 'custom', customRoutine: [day], customExercises: [own] }
    expect(routineFor(p)).toEqual([day])
    expect(getExercise(own.id).name.es).toBe('Hip thrust en máquina')
    // Their starting weight is used the first time.
    expect(nextTarget(getExercise(own.id), day.slots[0], [], 'beginner').weightKg).toBe(40)
  })

  it('an own routine needs a named day with an exercise', () => {
    expect(routineValid([])).toBe(false)
    expect(routineValid([newDay(0)])).toBe(false)
    expect(routineValid([{ ...newDay(0), slots: [defaultSlot('bench-press')] }])).toBe(true)
  })

  it('copies a guided routine without sharing objects', () => {
    const g = generateRoutine(base)
    const c = copyRoutine(g)
    c[0].slots[0].sets = 99
    expect(g[0].slots[0].sets).not.toBe(99)
  })

  it('timer defaults: on when guided, off for an own routine, overridable', () => {
    expect(usesRestTimer(base)).toBe(true)
    expect(usesRestTimer({ ...base, mode: 'custom' })).toBe(false)
    expect(usesRestTimer({ ...base, mode: 'custom', restTimer: true })).toBe(true)
  })
})
