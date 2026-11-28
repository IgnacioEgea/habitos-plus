import type { ProfileEntry } from '../db/profiles'

/** Initial on a colour that follows the person's slot (1st, 2nd, 3rd). */
export function Avatar({ entry, index, small }: { entry: Pick<ProfileEntry, 'name'>; index: number; small?: boolean }) {
  const initial = entry.name.trim().charAt(0).toUpperCase() || '?'
  return <span className={`avatar avatar-${index % 3} ${small ? 'avatar-sm' : ''}`} aria-hidden>{initial}</span>
}
