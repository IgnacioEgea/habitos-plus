import { lastDates, parseHash, pipeline, PREFIX, sameSecret, storeFrom, type DayCounts } from './_usage.js'

declare const process: { env: Record<string, string | undefined> }

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } })

/** Daily counters for the owner's panel. Needs `Authorization: Bearer <STATS_KEY>`. */
export async function GET(request: Request): Promise<Response> {
  const key = (request.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '')
  const secret = process.env.STATS_KEY ?? ''
  if (!secret) return json({ error: 'no-key-configured' }, 503)
  if (!(await sameSecret(key, secret))) return json({ error: 'unauthorized' }, 401)
  const store = storeFrom(process.env)
  if (!store) return json({ error: 'no-store' }, 503)

  const daysParam = Number(new URL(request.url).searchParams.get('days'))
  const days = Math.min(400, Math.max(1, Number.isFinite(daysParam) && daysParam > 0 ? Math.round(daysParam) : 60))
  const dates = lastDates(days)
  try {
    const results = await pipeline(store, dates.map((d) => ['HGETALL', PREFIX + d]))
    const out: DayCounts[] = dates.map((date, i) => ({ date, counts: parseHash(results[i]) }))
    return json({ days: out, generatedAt: new Date().toISOString() })
  } catch {
    return json({ error: 'store-error' }, 502)
  }
}
