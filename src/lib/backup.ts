import { currentDbName, exportAll } from '../db/db'
import { localDate } from './dates'
import { track } from './usage'

const DAY = 864e5
const key = (what: 'last' | 'snooze') => `habitos-backup-${what}:${currentDbName()}`
const read = (what: 'last' | 'snooze') => { try { return Number(localStorage.getItem(key(what))) || 0 } catch { return 0 } }
const write = (what: 'last' | 'snooze', now: number) => { try { localStorage.setItem(key(what), String(now)) } catch { /* private mode */ } }

/** Data only lives on this device, so nudge for a copy once there is something to lose. */
export function backupDue(sessions: number, last: number, snoozed: number, now = Date.now()): boolean {
  return sessions >= 6 && now - last > 30 * DAY && now - snoozed > 14 * DAY
}
export const needsBackup = (sessions: number) => backupDue(sessions, read('last'), read('snooze'))
export const snoozeBackup = () => write('snooze', Date.now())

export async function downloadBackup(): Promise<void> {
  track('export')
  const data = await exportAll()
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }))
  a.download = `habitos-plus-${localDate()}.json`
  a.click()
  URL.revokeObjectURL(a.href)
  write('last', Date.now())
}
