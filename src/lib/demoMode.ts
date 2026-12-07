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

export function exitDemo(): void {
  setDemoMode(false)
  location.reload()
}
