import type { DayCounts } from '../../api/_usage'

/** 95 % Wilson interval for a proportion: honest even with small n. */
export function wilson(k: number, n: number, z = 1.96): { p: number; lo: number; hi: number } | null {
  if (n <= 0) return null
  const kk = Math.min(k, n)
  const p = kk / n
  const den = 1 + (z * z) / n
  const mid = (p + (z * z) / (2 * n)) / den
  const half = (z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))) / den
  return { p, lo: Math.max(0, mid - half), hi: Math.min(1, mid + half) }
}

export function sumCounts(days: DayCounts[]): Record<string, number> {
  const out: Record<string, number> = {}
  for (const d of days) for (const [k, v] of Object.entries(d.counts)) out[k] = (out[k] ?? 0) + v
  return out
}

/** Fields that share a prefix ("device:mobile") as a sorted breakdown. */
export function breakdown(totals: Record<string, number>, prefix: string): { key: string; value: number }[] {
  return Object.entries(totals)
    .filter(([k]) => k.startsWith(prefix + ':'))
    .map(([k, value]) => ({ key: k.slice(prefix.length + 1), value }))
    .sort((a, b) => b.value - a.value)
}

export const FEATURES = [
  'set_logged', 'checkin', 'workout_start', 'workout_finish', 'view:plan', 'view:food', 'food_logged', 'weight_logged', 'goal_set', 'view:dashboard', 'view:insights', 'view:library',
  'view:settings', 'machine_busy', 'workout_resume', 'routine_saved', 'export', 'import', 'demo', 'profile_added', 'install',
] as const

export interface Kpis {
  dailyDevices: number
  newDevices: number
  returningDevices: number
  opens: number
  avgDailyDevices: number
  workouts: number
  sets: number
  checkins: number
  setsPerWorkout: number | null
  completion: ReturnType<typeof wilson>
  funnel: { key: 'new' | 'onboarded' | 'firstWorkout'; value: number; rate: ReturnType<typeof wilson> }[]
  features: { key: string; value: number }[]
  modes: { key: string; value: number }[]
}

export function kpisFor(days: DayCounts[]): Kpis {
  const t = sumCounts(days)
  const g = (k: string) => t[k] ?? 0
  const workoutsDone = g('workout_finish') + g('workout_finish:first')
  const newDevices = g('dev_new')
  const onboarded = g('onboarding_done')
  const first = g('workout_finish:first')
  return {
    dailyDevices: g('dev_day'),
    newDevices,
    returningDevices: Math.max(0, g('dev_day') - newDevices),
    opens: g('open'),
    avgDailyDevices: days.length ? g('dev_day') / days.length : 0,
    workouts: workoutsDone,
    sets: g('set_logged'),
    checkins: g('checkin'),
    setsPerWorkout: workoutsDone ? g('set_logged') / workoutsDone : null,
    completion: wilson(workoutsDone, g('workout_start')),
    funnel: [
      { key: 'new', value: newDevices, rate: null },
      { key: 'onboarded', value: onboarded, rate: wilson(onboarded, newDevices) },
      { key: 'firstWorkout', value: first, rate: wilson(first, onboarded) },
    ],
    features: FEATURES.map((key) => ({ key, value: key === 'workout_finish' ? workoutsDone : g(key) }))
      .filter((f) => f.value > 0).sort((a, b) => b.value - a.value),
    modes: breakdown(t, 'mode'),
  }
}

/** Relative change, or null when there is nothing to compare with. */
export function change(now: number, before: number): number | null {
  return before > 0 ? (now - before) / before : null
}

/** Deterministic made-up counters so the panel can be shown without real data. */
export function sampleDays(n: number, end = new Date()): DayCounts[] {
  let seed = 7
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
  const out: DayCounts[] = []
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), end.getUTCDate() - i))
    const growth = 1 + (n - i) / n
    const weekend = [0, 6].includes(d.getUTCDay()) ? 0.7 : 1
    const devices = Math.round((8 + rnd() * 10) * growth * weekend)
    const fresh = Math.round(devices * (0.25 + rnd() * 0.2))
    const onb = Math.round(fresh * (0.55 + rnd() * 0.2))
    const starts = Math.round(devices * (0.35 + rnd() * 0.15))
    const done = Math.round(starts * (0.75 + rnd() * 0.15))
    const firstDone = Math.min(done, Math.round(onb * (0.3 + rnd() * 0.2)))
    const c: Record<string, number> = {
      dev_day: devices, dev_new: fresh, open: Math.round(devices * 1.6), onboarding_done: onb,
      workout_start: starts, workout_finish: done - firstDone, 'workout_finish:first': firstDone,
      set_logged: Math.round(done * (14 + rnd() * 6)), checkin: Math.round(devices * 0.5),
      'view:plan': Math.round(devices * 0.4), 'view:dashboard': Math.round(devices * 0.6), 'view:insights': Math.round(devices * 0.2),
      'view:library': Math.round(devices * 0.3), 'view:settings': Math.round(devices * 0.25),
      machine_busy: Math.round(done * 0.4), routine_saved: Math.round(fresh * 0.15), demo: Math.round(fresh * 0.3),
      'mode:guided': Math.round(onb * 0.7), 'mode:custom': Math.round(onb * 0.3),
      'device:mobile': Math.round(devices * 0.72), 'device:desktop': Math.round(devices * 0.24), 'device:tablet': 0,
      'lang_dev:es': Math.round(devices * 0.8), 'lang_dev:en': Math.round(devices * 0.2),
      'country:ES': Math.round(devices * 0.7), 'country:MX': Math.round(devices * 0.1), 'country:US': Math.round(devices * 0.08), 'country:AR': Math.round(devices * 0.05),
    }
    c['device:tablet'] = devices - c['device:mobile'] - c['device:desktop']
    for (const h of [7, 8, 13, 18, 19, 20, 21]) c[`hour:${h}`] = Math.round(devices * (0.1 + rnd() * 0.2))
    out.push({ date: d.toISOString().slice(0, 10), counts: c })
  }
  return out
}
