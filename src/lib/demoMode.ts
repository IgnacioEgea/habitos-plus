import { clearAll, importAll, setDemoMode } from '../db/db'
import { flush, track } from './usage'
import { generateDemo } from './demo'

/** Switch to the demo database, (re)fill it and reload the app. */
export async function enterDemo(): Promise<void> {
  track('demo')
  flush()
  setDemoMode(true)
  await clearAll()
  await importAll(generateDemo())
  location.reload()
}

const START = 'habitos-start-now'

/** Leave the demo. `create` goes straight to the first question instead of the welcome screen. */
export function exitDemo(create = false): void {
  try { if (create) sessionStorage.setItem(START, '1') } catch { /* private mode */ }
  setDemoMode(false)
  location.reload()
}

export function shouldStartNow(): boolean {
  try { return sessionStorage.getItem(START) === '1' } catch { return false }
}
export function clearStartNow(): void {
  try { sessionStorage.removeItem(START) } catch { /* private mode */ }
}
