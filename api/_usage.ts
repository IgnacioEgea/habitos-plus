/**
 * Anonymous usage counters, shared by /api/e (collect) and /api/stats (read).
 *
 * Privacy by construction: the server only ever increments aggregated counters
 * per day ("set_logged: 412"). No IP, no user agent string, no ids and no
 * cookies are stored, so nothing can be tied back to a person or a device.
 */

/** Every event the app may send, with the values it may carry ('' = none). */
export const EVENTS = {
  open: [''],
  view: ['today', 'plan', 'food', 'workout', 'summary', 'settings', 'profile', 'library', 'editRoutine', 'dashboard', 'insights'],
  welcome_start: [''],
  onboarding_done: [''],
  mode: ['guided', 'custom'],
  routine_saved: [''],
  workout_start: [''],
  workout_resume: [''],
  set_logged: [''],
  machine_busy: [''],
  workout_finish: ['', 'first'],
  checkin: [''],
  food_logged: [''],
  dish_saved: [''],
  weight_logged: [''],
  goal_set: [''],
  profile_added: [''],
  lang: ['es', 'en'],
  demo: [''],
  export: [''],
  import: [''],
  install: [''],
} as const satisfies Record<string, readonly string[]>

export type EventName = keyof typeof EVENTS
export interface UsageEvent { n: EventName; v?: string }

/** What the browser posts. `first`/`day` are computed on the device and sent as plain flags. */
export interface Batch {
  e: UsageEvent[]
  /** First time this browser opens the app. */
  first?: boolean
  /** First open today on this browser (lets us count daily devices without ids). */
  day?: boolean
  /** Local hour 0–23 of the open, to see when people train. */
  hour?: number
  lang?: string
  demo?: boolean
}

export const MAX_EVENTS = 60
export const KEEP_SECONDS = 400 * 24 * 3600
export const PREFIX = 'hp:d:'

type Device = 'mobile' | 'tablet' | 'desktop'
const LANGS = ['es', 'en']

export function deviceFrom(ua: string | null): Device {
  const s = (ua ?? '').toLowerCase()
  if (/ipad|tablet|(android(?!.*mobile))/.test(s)) return 'tablet'
  if (/mobi|iphone|android/.test(s)) return 'mobile'
  return 'desktop'
}

function isEvent(x: unknown): x is UsageEvent {
  if (!x || typeof x !== 'object') return false
  const { n, v } = x as { n?: unknown; v?: unknown }
  if (typeof n !== 'string' || !(n in EVENTS)) return false
  const allowed = EVENTS[n as EventName] as readonly string[]
  return allowed.includes(typeof v === 'string' ? v : '')
}

/**
 * Turn a posted batch into counter fields for today's hash.
 * Unknown events or values are dropped silently, so the endpoint can't be used
 * to store free text.
 */
export function fieldsFor(body: unknown, ua: string | null, country: string | null): string[] {
  if (!body || typeof body !== 'object') return []
  const b = body as Partial<Batch>
  const events = Array.isArray(b.e) ? b.e.slice(0, MAX_EVENTS).filter(isEvent) : []
  const fields = events.map((ev) => (ev.v ? `${ev.n}:${ev.v}` : ev.n))
  const opened = events.some((ev) => ev.n === 'open')
  if (opened) {
    if (b.first === true) fields.push('dev_new')
    if (b.day === true || b.first === true) {
      // One "daily device" per browser per day: the breakdowns hang off this.
      fields.push('dev_day', `device:${deviceFrom(ua)}`)
      if (typeof b.lang === 'string' && LANGS.includes(b.lang)) fields.push(`lang_dev:${b.lang}`)
      const cc = (country ?? '').toUpperCase()
      fields.push(`country:${/^[A-Z]{2}$/.test(cc) ? cc : 'XX'}`)
    }
    if (Number.isInteger(b.hour) && b.hour! >= 0 && b.hour! < 24) fields.push(`hour:${b.hour}`)
    if (b.demo === true) fields.push('demo_open')
  }
  return fields
}

/** Upstash REST pipeline: one HINCRBY per field, then refresh the expiry. */
export function commandsFor(fields: string[], date: string): (string | number)[][] {
  if (!fields.length) return []
  const key = PREFIX + date
  const counts = new Map<string, number>()
  for (const f of fields) counts.set(f, (counts.get(f) ?? 0) + 1)
  return [...[...counts].map(([f, c]) => ['HINCRBY', key, f, c]), ['EXPIRE', key, KEEP_SECONDS]]
}

/** UTC calendar dates from `days - 1` days ago up to today. */
export function lastDates(days: number, now = new Date()): string[] {
  const out: string[] = []
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - i))
    out.push(d.toISOString().slice(0, 10))
  }
  return out
}

export interface DayCounts { date: string; counts: Record<string, number> }

/** HGETALL over REST answers a flat [field, value, field, value…] list. */
export function parseHash(flat: unknown): Record<string, number> {
  const out: Record<string, number> = {}
  if (!Array.isArray(flat)) return out
  for (let i = 0; i + 1 < flat.length; i += 2) out[String(flat[i])] = Number(flat[i + 1]) || 0
  return out
}

/** Compare two secrets without leaking where they differ. */
export async function sameSecret(a: string, b: string): Promise<boolean> {
  if (!a || !b) return false
  const enc = new TextEncoder()
  const [x, y] = await Promise.all([a, b].map((s) => crypto.subtle.digest('SHA-256', enc.encode(s))))
  const u = new Uint8Array(x), v = new Uint8Array(y)
  let diff = 0
  for (let i = 0; i < u.length; i++) diff |= u[i] ^ v[i]
  return diff === 0
}

export interface Store { url: string; token: string }

/** Upstash for Redis (Vercel Marketplace) sets KV_* or UPSTASH_* variables. */
export function storeFrom(env: Record<string, string | undefined>): Store | null {
  const url = env.KV_REST_API_URL ?? env.UPSTASH_REDIS_REST_URL
  const token = env.KV_REST_API_TOKEN ?? env.UPSTASH_REDIS_REST_TOKEN
  return url && token ? { url: url.replace(/\/$/, ''), token } : null
}

export async function pipeline(store: Store, commands: (string | number)[][]): Promise<unknown[]> {
  const res = await fetch(`${store.url}/pipeline`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${store.token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(commands),
  })
  if (!res.ok) throw new Error(`store ${res.status}`)
  const out = (await res.json()) as { result?: unknown; error?: string }[]
  return out.map((r) => r.result)
}
