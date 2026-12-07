import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { POST } from './e'
import { GET } from './stats'

declare const process: { env: Record<string, string | undefined> }

describe('api handlers', () => {
  const calls: unknown[] = []
  beforeEach(() => {
    calls.length = 0
    process.env.KV_REST_API_URL = 'https://redis.test'
    process.env.KV_REST_API_TOKEN = 'tok'
    process.env.STATS_KEY = 'secret'
    vi.stubGlobal('fetch', vi.fn(async (_url: string, init: RequestInit) => {
      const cmds = JSON.parse(String(init.body)) as unknown[][]
      calls.push(cmds)
      return new Response(JSON.stringify(cmds.map((c) => ({ result: c[0] === 'HGETALL' ? ['open', '3'] : 1 }))))
    }))
  })
  afterEach(() => { vi.unstubAllGlobals(); delete process.env.STATS_KEY })

  it('collects a batch and answers 204', async () => {
    const res = await POST(new Request('https://x/api/e', { method: 'POST', body: JSON.stringify({ e: [{ n: 'set_logged' }] }) }))
    expect(res.status).toBe(204)
    expect((calls[0] as unknown[][])[0]).toEqual(['HINCRBY', expect.stringMatching(/^hp:d:/), 'set_logged', 1])
  })

  it('answers 204 even for garbage, and stores nothing', async () => {
    const res = await POST(new Request('https://x/api/e', { method: 'POST', body: 'not json' }))
    expect(res.status).toBe(204)
    expect(calls).toHaveLength(0)
  })

  it('refuses stats without the key', async () => {
    expect((await GET(new Request('https://x/api/stats'))).status).toBe(401)
    expect((await GET(new Request('https://x/api/stats', { headers: { Authorization: 'Bearer nope' } }))).status).toBe(401)
    expect(calls).toHaveLength(0)
  })

  it('returns daily counters with the key', async () => {
    const res = await GET(new Request('https://x/api/stats?days=3', { headers: { Authorization: 'Bearer secret' } }))
    const body = await res.json()
    expect(res.status).toBe(200)
    expect(body.days).toHaveLength(3)
    expect(body.days[2].counts).toEqual({ open: 3 })
  })

  it('says when the key is not configured', async () => {
    delete process.env.STATS_KEY
    expect((await GET(new Request('https://x/api/stats', { headers: { Authorization: 'Bearer secret' } }))).status).toBe(503)
  })
})
