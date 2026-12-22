import type { Batch, EventName, UsageEvent } from '../../api/_usage'

/**
 * Anonymous, cookie-free usage counters (see api/_usage.ts).
 *
 * What leaves the device: event names from a fixed list ("set_logged"), the
 * language, the local hour and two yes/no flags (first visit ever, first visit
 * today). Never weights, habits, names or any id. Off when the person says no,
 * when the browser asks not to be tracked, and on the owner's own devices.
 */

const OPT_OUT = 'habitos-usage-off'
const OWNER = 'habitos-usage-owner'
const LAST_OPEN = 'habitos-last-open'
const ENDPOINT = '/api/e'

let queue: UsageEvent[] = []
let flags: Omit<Batch, 'e'> = {}
let timer: ReturnType<typeof setTimeout> | undefined

function store(): Storage | undefined {
  try { return globalThis.localStorage } catch { return undefined }
}

/** The browser sends Do Not Track or Global Privacy Control. */
export function browserSaysNo(): boolean {
  const nav = globalThis.navigator as (Navigator & { globalPrivacyControl?: boolean }) | undefined
  return nav?.globalPrivacyControl === true || nav?.doNotTrack === '1'
}

export function usageEnabled(): boolean {
  const s = store()
  return !browserSaysNo() && s?.getItem(OPT_OUT) !== '1' && s?.getItem(OWNER) !== '1'
}

export function setUsageEnabled(on: boolean): void {
  if (on) store()?.removeItem(OPT_OUT)
  else { store()?.setItem(OPT_OUT, '1'); queue = [] }
}

/** The owner's panel marks its device so its own visits don't count. */
export function isOwnerDevice(): boolean { return store()?.getItem(OWNER) === '1' }
export function setOwnerDevice(on: boolean): void {
  if (on) store()?.setItem(OWNER, '1')
  else store()?.removeItem(OWNER)
}

function canSend(): boolean {
  const loc = globalThis.location
  if (!loc || !globalThis.navigator) return false
  // Only the real site counts: no localhost, previews or tests.
  return import.meta.env.PROD && !/^(localhost|127\.|\[::1\])/.test(loc.hostname) && !loc.hostname.includes('-git-')
}

export function flush(): void {
  clearTimeout(timer)
  timer = undefined
  if (!queue.length) return
  const body = JSON.stringify({ ...flags, e: queue } satisfies Batch)
  queue = []
  flags = {}
  if (!canSend()) return
  const blob = new Blob([body], { type: 'application/json' })
  if (navigator.sendBeacon?.(ENDPOINT, blob)) return
  void fetch(ENDPOINT, { method: 'POST', body, keepalive: true, headers: { 'Content-Type': 'application/json' } }).catch(() => {})
}

/** Count one use of a feature. Cheap and fire-and-forget; batches are sent every few seconds. */
export function track(n: EventName, v?: string): void {
  if (!usageEnabled()) return
  queue.push(v ? { n, v } : { n })
  timer ??= setTimeout(flush, 5000)
}

/** Call once per app load: counts the visit, and whether this browser is new today. */
export function trackOpen(lang: string, demo: boolean, now = new Date()): void {
  if (!usageEnabled()) return
  const s = store()
  const today = `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`
  const last = s?.getItem(LAST_OPEN)
  s?.setItem(LAST_OPEN, today)
  flags = { first: !last, day: last !== today, hour: now.getHours(), lang, demo }
  track('open')
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush() })
  }
  globalThis.addEventListener?.('appinstalled', () => track('install'))
}

/** For tests. */
export function pending(): { flags: Omit<Batch, 'e'>; queue: UsageEvent[] } { return { flags, queue } }
