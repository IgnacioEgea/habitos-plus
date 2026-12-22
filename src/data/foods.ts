import raw from './foods.json'
import type { Localized } from '../types'

/** kcal, protein, carbohydrate (without fibre) and fat, in that order. */
export type Per100 = [number, number, number, number]

export interface Food {
  id: string
  name: Localized
  serving: { g: number } & Localized
  per100: Per100
  /** Extra Spanish search words. */
  tags?: string
}

export const FOODS = raw as unknown as Food[]
const byId = new Map(FOODS.map((f) => [f.id, f]))
export const findFood = (id: string): Food | undefined => byId.get(id)

const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

/** Every word typed must appear; names that start with the query come first. */
export function searchFoods(list: Food[], query: string): Food[] {
  const words = plain(query).split(/\s+/).filter(Boolean)
  if (!words.length) return list
  const q = words.join(' ')
  return list
    .filter((f) => { const hay = plain(`${f.name.es} ${f.name.en} ${f.tags ?? ''}`); return words.every((w) => hay.includes(w)) })
    .map((f, i) => ({ f, i, rank: plain(f.name.es).startsWith(q) || plain(f.name.en).startsWith(q) ? 0 : 1 }))
    .sort((a, b) => a.rank - b.rank || a.i - b.i)
    .map((x) => x.f)
}
