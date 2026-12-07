import { commandsFor, fieldsFor, pipeline, storeFrom } from './_usage.js'

declare const process: { env: Record<string, string | undefined> }

/** Collect a batch of anonymous usage events. Always answers 204: analytics must never break the app. */
export async function POST(request: Request): Promise<Response> {
  try {
    const store = storeFrom(process.env)
    const text = await request.text()
    if (store && text.length < 8000) {
      const fields = fieldsFor(JSON.parse(text), request.headers.get('user-agent'), request.headers.get('x-vercel-ip-country'))
      const commands = commandsFor(fields, new Date().toISOString().slice(0, 10))
      if (commands.length) await pipeline(store, commands)
    }
  } catch { /* bad JSON or store down: drop the batch */ }
  return new Response(null, { status: 204, headers: { 'Cache-Control': 'no-store' } })
}
