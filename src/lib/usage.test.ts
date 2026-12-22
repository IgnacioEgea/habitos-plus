import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { flush, isOwnerDevice, pending, setOwnerDevice, setUsageEnabled, track, trackOpen, usageEnabled } from './usage'

class MemStorage {
  m = new Map<string, string>()
  getItem(k: string) { return this.m.get(k) ?? null }
  setItem(k: string, v: string) { this.m.set(k, v) }
  removeItem(k: string) { this.m.delete(k) }
}

describe('usage tracking on the device', () => {
  beforeEach(() => { (globalThis as { localStorage?: unknown }).localStorage = new MemStorage() })
  afterEach(() => { flush(); delete (globalThis as { localStorage?: unknown }).localStorage })

  it('flags the first visit ever and the first visit of each day', () => {
    trackOpen('es', false, new Date(2026, 11, 7, 19))
    expect(pending().flags).toMatchObject({ first: true, day: true, hour: 19, lang: 'es' })
    flush()
    trackOpen('es', false, new Date(2026, 11, 7, 21))
    expect(pending().flags).toMatchObject({ first: false, day: false })
    flush()
    trackOpen('en', false, new Date(2026, 11, 8, 8))
    expect(pending().flags).toMatchObject({ first: false, day: true, lang: 'en' })
  })

  it('queues only names, never data', () => {
    track('set_logged')
    track('view', 'dashboard')
    expect(pending().queue).toEqual([{ n: 'set_logged' }, { n: 'view', v: 'dashboard' }])
  })

  it('sends nothing after opting out or on the owner device', () => {
    setUsageEnabled(false)
    expect(usageEnabled()).toBe(false)
    track('checkin')
    expect(pending().queue).toEqual([])
    setUsageEnabled(true)
    setOwnerDevice(true)
    expect(isOwnerDevice()).toBe(true)
    track('checkin')
    expect(pending().queue).toEqual([])
  })
})
