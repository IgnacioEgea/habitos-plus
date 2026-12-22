import type { TFunction } from 'i18next'
import { goalDate } from '../components/ProjectionChart'
import { getExercise } from '../data/catalog'
import { loc } from '../i18n'
import type { GoalItem } from '../types'
import { fmt } from './format'
import { MAX_RATE, type Projection } from './goals'

export const kg1 = (n: number) => fmt(Math.round(n * 10) / 10)
export const perWeek = (n: number) => {
  const v = Math.round(n * 100) / 100
  return `${v > 0 ? '+' : v < 0 ? '−' : ''}${fmt(Math.abs(v))}`
}

export const goalName = (g: GoalItem, t: TFunction) => (g.kind === 'weight' ? t('goals.weight') : loc(getExercise(g.exerciseId!).name))

/** Short verdict for the badge. */
export function goalVerdict(p: Projection, t: TFunction): { text: string; tone: 'good' | 'warn' | 'plain' } {
  if (p.state === 'reached') return { text: t('goals.badge.reached'), tone: 'good' }
  if (p.state === 'few' || p.state === 'stale') return { text: t(`goals.badge.${p.state}`), tone: 'plain' }
  if (p.state === 'away') return { text: t('goals.badge.away'), tone: 'warn' }
  if (p.deadline) return { text: t(`goals.badge.${p.deadline}`), tone: p.deadline === 'ok' ? 'good' : p.deadline === 'late' ? 'warn' : 'plain' }
  return { text: t(`goals.badge.${p.state}`), tone: p.state === 'dated' ? 'good' : 'plain' }
}

/** The projection in words: when, how sure, and what the deadline asks for. */
export function goalSentences(g: GoalItem, p: Projection, t: TFunction): string[] {
  const out: string[] = []
  switch (p.state) {
    case 'few':
      out.push([p.missing!.points > 0 && t(`goals.few.${g.kind}`, { count: p.missing!.points }), p.missing!.days > 0 && t('goals.fewDays', { count: p.missing!.days })].filter(Boolean).join(' ') || t('goals.fewAny'))
      break
    case 'dated':
      out.push(p.early === p.late ? t('goals.say.date', { date: goalDate(p.early!) }) : t('goals.say.dated', { early: goalDate(p.early!), late: goalDate(p.late!) }))
      break
    case 'unclear':
      out.push(t('goals.say.unclear', { early: goalDate(p.early!) }))
      break
    default:
      out.push(t(`goals.say.${p.state}`))
  }
  if (g.deadline && p.needed !== undefined && p.trend && p.state !== 'reached') {
    out.push(t('goals.needed', { date: goalDate(g.deadline), needed: perWeek(p.needed), now: perWeek(p.trend.perWeek) }))
    if (g.kind === 'weight' && p.current && Math.abs(p.needed) / p.current > (p.needed < 0 ? MAX_RATE.lose : MAX_RATE.gain)) out.push(t('goals.tooFast'))
  }
  return out
}
