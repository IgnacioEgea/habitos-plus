import { describe, expect, it } from 'vitest'
import { commandsFor, deviceFrom, fieldsFor, lastDates, parseHash, sameSecret, storeFrom } from './_usage'

describe('usage collection', () => {
  it('keeps only known events and values', () => {
    const f = fieldsFor({ e: [{ n: 'set_logged' }, { n: 'view', v: 'dashboard' }, { n: 'view', v: '<script>' }, { n: 'email', v: 'a@b.c' }, { n: 'mode', v: 'custom' }] }, null, null)
    expect(f).toEqual(['set_logged', 'view:dashboard', 'mode:custom'])
  })

  it('adds device, country and language once per browser per day', () => {
    const ua = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Mobile'
    const first = fieldsFor({ e: [{ n: 'open' }], first: true, day: true, hour: 19, lang: 'es' }, ua, 'es')
    expect(first).toEqual(['open', 'dev_new', 'dev_day', 'device:mobile', 'lang_dev:es', 'country:ES', 'hour:19'])
    const again = fieldsFor({ e: [{ n: 'open' }], first: false, day: false, hour: 21, lang: 'es' }, ua, 'ES')
    expect(again).toEqual(['open', 'hour:21'])
  })

  it('ignores flags without an open, bad hours and odd countries', () => {
    expect(fieldsFor({ e: [{ n: 'checkin' }], first: true, day: true }, null, 'ES')).toEqual(['checkin'])
    expect(fieldsFor({ e: [{ n: 'open' }], day: true, hour: 99, lang: 'fr' }, '', 'evil')).toEqual(['open', 'dev_day', 'device:desktop', 'country:XX'])
  })

  it('caps the batch size and survives garbage', () => {
    expect(fieldsFor({ e: Array.from({ length: 500 }, () => ({ n: 'set_logged' })) }, null, null)).toHaveLength(60)
    expect(fieldsFor('nope', null, null)).toEqual([])
    expect(fieldsFor({ e: 'x' }, null, null)).toEqual([])
  })

  it('groups increments into one pipeline per day with an expiry', () => {
    const c = commandsFor(['set_logged', 'set_logged', 'open'], '2026-12-07')
    expect(c).toEqual([['HINCRBY', 'hp:d:2026-12-07', 'set_logged', 2], ['HINCRBY', 'hp:d:2026-12-07', 'open', 1], ['EXPIRE', 'hp:d:2026-12-07', 34560000]])
    expect(commandsFor([], '2026-12-07')).toEqual([])
  })

  it('tells device types apart', () => {
    expect(deviceFrom('Mozilla/5.0 (Linux; Android 14; Pixel 8) Mobile Safari')).toBe('mobile')
    expect(deviceFrom('Mozilla/5.0 (iPad; CPU OS 17_0)')).toBe('tablet')
    expect(deviceFrom('Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0)')).toBe('desktop')
  })
})

describe('usage reading', () => {
  it('lists the last N UTC dates ending today', () => {
    expect(lastDates(3, new Date('2026-03-01T10:00:00Z'))).toEqual(['2026-02-27', '2026-02-28', '2026-03-01'])
  })

  it('parses HGETALL answers', () => {
    expect(parseHash(['open', '4', 'set_logged', '30'])).toEqual({ open: 4, set_logged: 30 })
    expect(parseHash(null)).toEqual({})
  })

  it('compares secrets exactly', async () => {
    expect(await sameSecret('abc', 'abc')).toBe(true)
    expect(await sameSecret('abc', 'abd')).toBe(false)
    expect(await sameSecret('', '')).toBe(false)
  })

  it('finds the store from either naming of the variables', () => {
    expect(storeFrom({ KV_REST_API_URL: 'https://x.upstash.io/', KV_REST_API_TOKEN: 't' })).toEqual({ url: 'https://x.upstash.io', token: 't' })
    expect(storeFrom({ UPSTASH_REDIS_REST_URL: 'https://y', UPSTASH_REDIS_REST_TOKEN: 'u' })).toEqual({ url: 'https://y', token: 'u' })
    expect(storeFrom({})).toBeNull()
  })
})
