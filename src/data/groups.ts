import type { Pattern } from '../types'

export type Group = 'chest' | 'back' | 'shoulders' | 'legs' | 'arms' | 'core'
export const GROUPS: Group[] = ['chest', 'back', 'shoulders', 'legs', 'arms', 'core']

export const PATTERN_GROUP: Record<Pattern, Group> = {
  'horizontal-push': 'chest', 'chest-fly': 'chest',
  'horizontal-pull': 'back', 'vertical-pull': 'back',
  'vertical-push': 'shoulders', 'lateral-delt': 'shoulders', 'rear-delt': 'shoulders',
  squat: 'legs', hinge: 'legs', lunge: 'legs', 'knee-flexion': 'legs', 'knee-extension': 'legs', calf: 'legs',
  biceps: 'arms', triceps: 'arms',
  core: 'core',
}
