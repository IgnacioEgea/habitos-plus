import i18n from 'i18next'
import { fmt } from './format'
import type { Exercise, RoutineSlot } from '../types'

export const mmss = (sec: number) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`

/** "3 × 8–12 · 60 kg · rest 1:30" */
export function slotSummary(s: RoutineSlot, ex: Exercise): string {
  const reps = s.repMin === s.repMax ? String(s.repMin) : `${s.repMin}–${s.repMax}`
  const parts = [i18n.t('editor.summary', { sets: s.sets, reps })]
  if (s.startKg && ex.incrementKg > 0) parts.push(`${fmt(s.startKg)} kg`)
  parts.push(i18n.t('editor.restShort', { time: mmss(s.restSec) }))
  return parts.join(' · ')
}
