import type { Pattern } from '../types'

/*
 * Own illustration system (no third-party art):
 * - MuscleMap: a stylised front and back figure whose regions light up from
 *   an exercise's muscle list (first = main muscle, the rest = secondary).
 * - Pictogram: one side-view drawing per movement pattern; the limbs that do
 *   the work are drawn in the muscle-group colour.
 */

type Side = 'F' | 'B'
const BASE = '#2a3142'

const FRONT: [string, string][] = [
  ['_', 'M48 19a12 12 0 1 0 24 0a12 12 0 1 0-24 0M54 30h12v9H54zM44 40q16-6 32 0l-4 6H48z'],
  ['delt', 'M25 52a10 11 0 1 0 20 0a10 11 0 1 0-20 0M75 52a10 11 0 1 0 20 0a10 11 0 1 0-20 0'],
  ['pec', 'M58.5 47v26q-11.5 6-19.5-3q-3-14 6-22zM61.5 47v26q11.5 6 19.5-3q3-14-6-22z'],
  ['biceps', 'M24 80a7 14 8 1 0 14 0a7 14 8 1 0-14 0M82 80a7 14-8 1 0 14 0a7 14-8 1 0-14 0'],
  ['forearm', 'M19 109a6 14 10 1 0 12 0a6 14 10 1 0-12 0M89 109a6 14-10 1 0 12 0a6 14-10 1 0-12 0'],
  ['_', 'M16 129a5 5 0 1 0 10 0a5 5 0 1 0-10 0M94 129a5 5 0 1 0 10 0a5 5 0 1 0-10 0'],
  ['abs', 'M51 77h8v11h-8zM61 77h8v11h-8zM51 90h8v11h-8zM61 90h8v11h-8zM51 103h8v13h-8zM61 103h8v13h-8z'],
  ['oblique', 'M48 78q-5 20-2 40h3.5V78zM72 78q5 20 2 40h-3.5V78z'],
  ['_', 'M45 120h30l-3 14-12 6-12-6z'],
  ['quad', 'M45 130q-8 30-1 60h12q4-30 2.5-50zM75 130q8 30 1 60H64q-4-30-2.5-50z'],
  ['_', 'M44.5 196a5.5 5.5 0 1 0 11 0a5.5 5.5 0 1 0-11 0M64.5 196a5.5 5.5 0 1 0 11 0a5.5 5.5 0 1 0-11 0'],
  ['calf', 'M42.5 219a5.5 15 0 1 0 11 0a5.5 15 0 1 0-11 0M66.5 219a5.5 15 0 1 0 11 0a5.5 15 0 1 0-11 0'],
]
const BACK: [string, string][] = [
  ['_', 'M48 19a12 12 0 1 0 24 0a12 12 0 1 0-24 0M54 30h12v9H54z'],
  ['delt', 'M25 52a10 11 0 1 0 20 0a10 11 0 1 0-20 0M75 52a10 11 0 1 0 20 0a10 11 0 1 0-20 0'],
  ['upperback', 'M60 34l22 11-10 17-12 18-12-18-10-17z'],
  ['lat', 'M41 58q-4 24 8 46l8-6-1-18-9-16zM79 58q4 24-8 46l-8-6 1-18 9-16z'],
  ['triceps', 'M24 80a7 14 8 1 0 14 0a7 14 8 1 0-14 0M82 80a7 14-8 1 0 14 0a7 14-8 1 0-14 0'],
  ['forearm', 'M19 109a6 14 10 1 0 12 0a6 14 10 1 0-12 0M89 109a6 14-10 1 0 12 0a6 14-10 1 0-12 0'],
  ['_', 'M16 129a5 5 0 1 0 10 0a5 5 0 1 0-10 0M94 129a5 5 0 1 0 10 0a5 5 0 1 0-10 0'],
  ['lowerback', 'M57 84h6a5 5 0 0 1 5 5v22a5 5 0 0 1-5 5h-6a5 5 0 0 1-5-5V89a5 5 0 0 1 5-5z'],
  ['glute', 'M40 131a10.5 10.5 0 1 0 21 0a10.5 10.5 0 1 0-21 0M59 131a10.5 10.5 0 1 0 21 0a10.5 10.5 0 1 0-21 0'],
  ['ham', 'M42 140q-5 25 3 50h11q3-25 2.5-46zM78 140q5 25-3 50H64q-3-25-2.5-46z'],
  ['_', 'M44.5 196a5.5 5.5 0 1 0 11 0a5.5 5.5 0 1 0-11 0M64.5 196a5.5 5.5 0 1 0 11 0a5.5 5.5 0 1 0-11 0'],
  ['calf', 'M41 218a7 15 0 1 0 14 0a7 15 0 1 0-14 0M65 218a7 15 0 1 0 14 0a7 15 0 1 0-14 0'],
]

/** Data muscle → figure regions. */
const REGIONS: Record<string, string[]> = {
  chest: ['F:pec'], 'upper-chest': ['F:pec'], 'front-delts': ['F:delt'], 'side-delts': ['F:delt', 'B:delt'],
  'rear-delts': ['B:delt'], biceps: ['F:biceps'], triceps: ['B:triceps'], forearms: ['F:forearm', 'B:forearm'],
  abs: ['F:abs'], core: ['F:abs', 'F:oblique', 'B:lowerback'], quads: ['F:quad'], glutes: ['B:glute'],
  hamstrings: ['B:ham'], calves: ['F:calf', 'B:calf'], lats: ['B:lat'], 'upper-back': ['B:upperback'], 'lower-back': ['B:lowerback'],
}

/** 1 = main muscle, 2 = secondary. The first `mainCount` muscles count as main. */
export function litRegions(muscles: string[], mainCount = 1): Record<string, 1 | 2> {
  const lit: Record<string, 1 | 2> = {}
  muscles.forEach((m, i) => (REGIONS[m] ?? []).forEach((k) => { if (i < mainCount) lit[k] = 1; else if (!lit[k]) lit[k] = 2 }))
  return lit
}

/** Which side shows more of the work, for places with room for one figure. */
export function bestSide(muscles: string[]): Side {
  const lit = litRegions(muscles)
  const main = Object.keys(lit).find((k) => lit[k] === 1)
  return main?.startsWith('B') ? 'B' : 'F'
}

function Figure({ side, lit, color, width }: { side: Side; lit: Record<string, 1 | 2>; color: string; width: number }) {
  const parts = side === 'F' ? FRONT : BACK
  return (
    <svg viewBox="0 0 120 240" width={width} height={width * 2} aria-hidden focusable="false" className="mmap-fig">
      {parts.map(([r, d], i) => {
        const role = lit[`${side}:${r}`]
        return <path key={i} d={d} fill={role ? color : BASE} fillOpacity={role === 2 ? 0.42 : 1} className={role === 1 ? 'mmap-main' : undefined} />
      })}
    </svg>
  )
}

export function MuscleMap({ muscles, color, width = 48, side, mainCount = 1 }: { muscles: string[]; color: string; width?: number; side?: Side; mainCount?: number }) {
  const lit = litRegions(muscles, mainCount)
  if (side) return <span className="mmap"><Figure side={side} lit={lit} color={color} width={width} /></span>
  return (
    <span className="mmap">
      <Figure side="F" lit={lit} color={color} width={width} />
      <Figure side="B" lit={lit} color={color} width={width} />
    </span>
  )
}

interface Picto { eq?: string; pl?: [number, number, number][]; hd: [number, number]; body?: string; on: string }

/** Side-view drawings, 160 × 120. "on" = the working limbs. */
const PICTOS: Record<Pattern, Picto> = {
  squat: { pl: [[70, 40, 12]], hd: [82, 22], body: 'M76 40L66 74M75 44L63 56L71 44', on: 'M66 74L96 76L88 104L100 104' },
  lunge: { hd: [70, 16], body: 'M70 28L70 64M70 34L66 60', on: 'M70 64L96 68L96 104L106 104M70 64L56 92L36 100' },
  hinge: { pl: [[96, 90, 12]], hd: [112, 40], body: 'M66 104L78 104M98 48L96 84', on: 'M66 104L70 82L62 60L100 46' },
  'knee-flexion': { eq: 'M20 70L110 70M40 70L40 104M96 70L96 104', hd: [26, 56], body: 'M36 62L84 66', on: 'M84 66L118 66L132 92' },
  'knee-extension': { eq: 'M56 88L92 88M60 88L60 108M64 88L56 40', hd: [64, 30], body: 'M64 42L68 86', on: 'M68 86L98 86L126 80' },
  calf: { eq: 'M58 102L98 102L98 110L58 110Z', hd: [78, 14], body: 'M78 26L78 62M78 32L72 56M78 32L84 56', on: 'M78 62L74 84L80 100M78 62L84 84L90 100' },
  'horizontal-push': { eq: 'M24 88L118 88M38 88L38 106M104 88L104 106', pl: [[54, 38, 12]], hd: [30, 74], body: 'M42 79L92 79L112 72L116 104', on: 'M52 78L54 46M44 79L90 79' },
  'chest-fly': { eq: 'M24 88L118 88M38 88L38 106M104 88L104 106', hd: [30, 74], body: 'M92 79L112 72L116 104', on: 'M44 79L92 79M54 78L40 52M58 78L74 52' },
  'vertical-push': { eq: 'M38 10L102 10', pl: [[38, 10, 9], [102, 10, 9]], hd: [70, 34], body: 'M70 46L70 80L62 108M70 80L78 108', on: 'M70 50L54 34L54 12M70 50L86 34L86 12' },
  'lateral-delt': { eq: 'M38 42L40 52M102 42L100 52', hd: [70, 16], body: 'M70 28L70 66L62 104M70 66L78 104', on: 'M70 34L42 46M70 34L98 46' },
  'rear-delt': { hd: [110, 40], body: 'M60 104L64 82L56 64M58 104L70 104', on: 'M56 64L98 50M90 52L72 40M90 52L110 62' },
  'horizontal-pull': { pl: [[86, 86, 12]], hd: [110, 42], body: 'M58 104L70 104M58 104L64 82L54 64', on: 'M54 64L98 50M96 52L80 66L86 80' },
  'vertical-pull': { eq: 'M38 14L102 14M70 14L70 2M54 92L98 92M64 92L64 108', hd: [70, 38], body: 'M70 90L98 90L98 108', on: 'M70 50L70 90M70 54L54 36L52 16M70 54L86 36L88 16' },
  biceps: { eq: 'M86 30L98 42', hd: [70, 16], body: 'M70 28L70 66L62 104M70 66L78 104', on: 'M72 32L74 56L92 36' },
  triceps: { eq: 'M70 0L70 30M62 30L78 30', hd: [92, 18], body: 'M92 30L92 66L84 104M92 66L100 104', on: 'M90 34L78 52L72 30M92 34L78 52' },
  core: { eq: 'M18 108L142 108', hd: [34, 58], body: 'M48 66L48 96L64 96M128 82L134 104', on: 'M44 64L128 82' },
}

export function Pictogram({ pattern, color, width = 160 }: { pattern: Pattern; color: string; width?: number }) {
  const p = PICTOS[pattern]
  return (
    <svg className="picto" viewBox="0 0 160 120" width={width} height={width * 0.75} aria-hidden focusable="false" style={{ '--on': color } as React.CSSProperties}>
      <path className="picto-floor" d="M14 112L146 112" />
      {p.eq && <path className="picto-eq" d={p.eq} />}
      {p.pl?.map(([x, y, r], i) => <circle key={i} className="picto-pl" cx={x} cy={y} r={r} />)}
      {p.body && <path className="picto-bd" d={p.body} />}
      <path className="picto-on" d={p.on} />
      <circle className="picto-hd" cx={p.hd[0]} cy={p.hd[1]} r={10} />
    </svg>
  )
}
