import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { foodForDate } from '../db/db'
import { fmt } from '../lib/format'
import { sum, targetsFor } from '../lib/nutrition'
import type { FoodEntry, Profile } from '../types'

export const r10 = (n: number) => fmt(Math.round(n / 10) * 10)

/** Today's food in one line, and the way into the diary. */
export function FoodToday({ profile, onOpen }: { profile: Profile; onOpen: () => void }) {
  const { t } = useTranslation()
  const [list, setList] = useState<FoodEntry[] | null>(null)
  useEffect(() => { foodForDate().then(setList) }, [])
  if (!list) return null
  const total = sum(list)
  const res = targetsFor(profile)
  const text = list.length === 0 ? t('food.todayEmpty')
    : profile.hideFoodNumbers ? t('food.itemsLogged', { count: list.length })
      : res.ok ? t('food.todayOf', { kcal: r10(total.kcal), lo: fmt(res.targets.kcal[0]), hi: fmt(res.targets.kcal[1]), protein: Math.round(total.protein) })
        : t('food.todayPlain', { kcal: r10(total.kcal), protein: Math.round(total.protein) })
  return (
    <button type="button" className="card food-today" onClick={onOpen}>
      <span><b className="card-title">{t('food.title')}</b><span className="muted small">{text}</span></span>
      <span className="food-plus" aria-hidden>+</span>
    </button>
  )
}
