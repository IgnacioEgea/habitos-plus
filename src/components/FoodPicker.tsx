import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { addOwnFood, deleteOwnFood } from '../db/db'
import { FOODS, searchFoods, type Food } from '../data/foods'
import { loc } from '../i18n'
import { fmt } from '../lib/format'
import { nutrientsFor, recentFoodIds } from '../lib/nutrition'
import { parseNum } from '../lib/personal'
import type { FoodEntry, Meal, OwnFood } from '../types'
import { Sheet } from './Sheet'
import { Stepper } from './Stepper'
import { r10 } from './FoodToday'

/** An own food in the shape of the built-in ones. */
export function ownToFood(o: OwnFood): Food {
  const k = 100 / o.servingG
  return {
    id: o.id,
    name: { es: o.name, en: o.name },
    serving: { g: o.servingG, es: '1 ración', en: '1 serving' },
    per100: [o.serving.kcal * k, o.serving.protein * k, o.serving.carbs * k, o.serving.fat * k],
  }
}

type Tab = 'recent' | 'favorites' | 'mine' | 'all'

interface Props {
  meal: Meal
  history: FoodEntry[]
  own: OwnFood[]
  favorites: string[]
  hideNumbers?: boolean
  onFavorite: (id: string) => void
  onAdd: (food: Food, grams: number) => Promise<void>
  onOwnChanged: () => Promise<unknown>
  onClose: () => void
}

/** Search or browse foods; "+" adds a normal serving, tapping the name lets you change it. */
export function FoodPicker({ meal, history, own, favorites, hideNumbers, onFavorite, onAdd, onOwnChanged, onClose }: Props) {
  const { t } = useTranslation()
  const all = useMemo(() => [...own.map(ownToFood), ...FOODS], [own])
  // Read once, so rows don't jump around while adding several things.
  const [recent] = useState(() => recentFoodIds(history))
  const [tab, setTab] = useState<Tab>(recent.length ? 'recent' : 'all')
  const [q, setQ] = useState('')
  const [picked, setPicked] = useState<Food | null>(null)
  const [creating, setCreating] = useState(false)
  const [added, setAdded] = useState<{ name: string; n: number } | null>(null)

  const pick = (ids: string[]) => ids.map((id) => all.find((f) => f.id === id)).filter((f): f is Food => !!f)
  const list = q.trim() ? searchFoods(all, q) : tab === 'recent' ? pick(recent) : tab === 'favorites' ? pick(favorites) : tab === 'mine' ? own.map(ownToFood) : FOODS
  const add = async (f: Food, grams: number) => {
    await onAdd(f, grams)
    setAdded((a) => ({ name: loc(f.name), n: (a?.n ?? 0) + 1 }))
  }

  if (picked) {
    return (
      <Sheet key="qty" title={loc(picked.name)} onClose={onClose}>
        <Quantity food={picked} hideNumbers={hideNumbers} initial={picked.serving.g} label={t(`food.addTitle.${meal}`)}
          favorite={favorites.includes(picked.id)} onFavorite={() => onFavorite(picked.id)}
          onDone={async (g) => { await add(picked, g); setPicked(null) }} onBack={() => setPicked(null)}
          onDelete={own.some((o) => o.id === picked.id) ? async () => { await deleteOwnFood(picked.id); await onOwnChanged(); setPicked(null) } : undefined}
          deleteLabel={t('food.deleteOwn')} />
      </Sheet>
    )
  }
  if (creating) {
    return (
      <Sheet key="new" title={t('food.newTitle')} onClose={onClose}>
        <NewFood name={q.trim()} onBack={() => setCreating(false)} onSave={async (v) => {
          const o = await addOwnFood(v)
          await onOwnChanged()
          await add(ownToFood(o), o.servingG)
          setCreating(false); setQ('')
        }} />
      </Sheet>
    )
  }

  return (
    <Sheet key="list" title={t(`food.addTitle.${meal}`)} onClose={onClose}>
      <input type="search" className="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('food.search')} aria-label={t('food.search')} enterKeyHint="search" />
      {!q.trim() && (
        <div className="chips food-tabs" role="radiogroup" aria-label={t('food.show')}>
          {(['recent', 'favorites', 'mine', 'all'] as Tab[]).map((k) => (
            <button key={k} type="button" role="radio" aria-checked={tab === k} className={`chip chip-sm ${tab === k ? 'is-on' : ''}`} onClick={() => setTab(k)}>{t(`food.tabs.${k}`)}</button>
          ))}
        </div>
      )}
      <p className={added ? 'notice food-added' : 'sr-only'} role="status">{added ? `✓ ${t('food.added', { name: added.name })}` : ''}</p>
      {list.length === 0 && <p className="muted">{q.trim() ? t('food.none', { q: q.trim() }) : t(`food.empty.${tab}`)}</p>}
      <ul className="food-list">
        {list.map((f) => (
          <li key={f.id}>
            <button type="button" className="food-row" onClick={() => setPicked(f)}>
              <span className="food-name">{loc(f.name)}</span>
              <span className="muted small">{loc(f.serving)}{hideNumbers ? '' : ` · ${fmt(f.serving.g)} g`}</span>
            </button>
            {!hideNumbers && <span className="food-kcal tabular">{r10(nutrientsFor(f, f.serving.g).kcal)} kcal</span>}
            <button type="button" className="food-plus" aria-label={t('food.addOne', { name: loc(f.name), serving: loc(f.serving) })} onClick={() => add(f, f.serving.g)}>+</button>
          </li>
        ))}
      </ul>
      <button type="button" className="btn btn-ghost" onClick={() => setCreating(true)}>{t('food.create')}</button>
      <p className="muted tiny">{t('food.source')}</p>
      {added && <div className="sheet-foot"><button type="button" className="btn btn-primary" onClick={onClose}>{t('food.finish', { count: added.n })}</button></div>}
    </Sheet>
  )
}

interface QtyProps {
  food: Food
  initial: number
  label: string
  hideNumbers?: boolean
  favorite?: boolean
  onFavorite?: () => void
  onDone: (grams: number) => void
  onBack?: () => void
  onDelete?: () => void
  deleteLabel?: string
}

/** Half-serving steps, with the grams editable for anyone who weighs their food. */
export function Quantity({ food, initial, label, hideNumbers, favorite, onFavorite, onDone, onBack, onDelete, deleteLabel }: QtyProps) {
  const { t } = useTranslation()
  const [grams, setGrams] = useState(initial)
  const [raw, setRaw] = useState(() => fmt(Math.round(initial)))
  const set = (g: number) => { setGrams(g); setRaw(String(Math.round(g))) }
  const servings = grams / food.serving.g
  const n = nutrientsFor(food, grams)
  const valid = grams > 0 && grams <= 3000
  return (
    <>
      <Stepper label={t('food.servings', { serving: loc(food.serving) })} value={Math.round(servings * 100) / 100} step={0.5} min={0.5} max={10} display={`× ${fmt(servings)}`} onChange={(v) => set(v * food.serving.g)} />
      {!hideNumbers && (
        <>
          <label className="field">
            <span className="field-label">{t('food.grams')}</span>
            <span className={`field-box ${valid ? '' : 'is-invalid'}`}>
              <input type="text" inputMode="decimal" value={raw} aria-invalid={!valid} onChange={(e) => { setRaw(e.target.value); setGrams(parseNum(e.target.value) ?? 0) }} />
              <span className="field-unit" aria-hidden>g</span>
            </span>
          </label>
          <dl className="food-facts">
            <div><dt>{t('food.energy')}</dt><dd>~{r10(n.kcal)} kcal</dd></div>
            <div><dt>{t('food.protein')}</dt><dd>{fmt(Math.round(n.protein))} g</dd></div>
            <div><dt>{t('food.carbs')}</dt><dd>{fmt(Math.round(n.carbs))} g</dd></div>
            <div><dt>{t('food.fat')}</dt><dd>{fmt(Math.round(n.fat))} g</dd></div>
          </dl>
        </>
      )}
      <button type="button" className="btn btn-primary" disabled={!valid} onClick={() => onDone(grams)}>{label}</button>
      <div className="link-row">
        {onBack && <button type="button" className="link-btn" onClick={onBack}>← {t('settings.back')}</button>}
        {onFavorite && <button type="button" className="link-btn" aria-pressed={favorite} onClick={onFavorite}>{favorite ? '★' : '☆'} {t('food.favorite')}</button>}
        {onDelete && <button type="button" className="link-btn link-danger" onClick={onDelete}>{deleteLabel}</button>}
      </div>
    </>
  )
}

/** The numbers on a food label, for one serving. */
function NewFood({ name: initial, onSave, onBack }: { name: string; onSave: (v: { name: string; servingG: number; serving: { kcal: number; protein: number; carbs: number; fat: number }; kind: 'food' }) => Promise<void>; onBack: () => void }) {
  const { t } = useTranslation()
  const [name, setName] = useState(initial)
  const [v, setV] = useState({ g: '100', kcal: '', protein: '', carbs: '', fat: '' })
  const [busy, setBusy] = useState(false)
  const n = (k: keyof typeof v) => parseNum(v[k]) ?? 0
  // A gram of food can't hold more than a gram of nutrients or 9 kcal.
  const g = n('g')
  const typed = Object.values(v).every((s) => s.trim() === '' || (parseNum(s) ?? -1) >= 0)
  const possible = n('protein') + n('carbs') + n('fat') <= g * 1.02 && n('kcal') <= g * 9.1
  const ok = name.trim() !== '' && typed && g > 0 && g <= 3000 && v.kcal.trim() !== '' && possible
  const box = (k: keyof typeof v, label: string, unit: string) => (
    <label className="field">
      <span className="field-label">{label}</span>
      <span className="field-box"><input type="text" inputMode="decimal" value={v[k]} onChange={(e) => setV({ ...v, [k]: e.target.value })} /><span className="field-unit" aria-hidden>{unit}</span></span>
    </label>
  )
  return (
    <div className="form">
      <label className="field">
        <span className="field-label">{t('about.name')}</span>
        <span className="field-box"><input type="text" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} /></span>
      </label>
      <p className="muted small">{t('food.newHint')}</p>
      <div className="form-row-2">{box('g', t('food.servingSize'), 'g')}{box('kcal', t('food.energy'), 'kcal')}</div>
      <div className="form-row-3">{box('protein', t('food.protein'), 'g')}{box('carbs', t('food.carbs'), 'g')}{box('fat', t('food.fat'), 'g')}</div>
      {!possible && <p className="field-error" role="alert">{t('food.impossible')}</p>}
      <div className="row-2">
        <button type="button" className="btn btn-ghost" onClick={onBack}>{t('settings.back')}</button>
        <button type="button" className="btn btn-primary" disabled={!ok || busy} onClick={async () => { setBusy(true); await onSave({ name: name.trim(), servingG: g, serving: { kcal: n('kcal'), protein: n('protein'), carbs: n('carbs'), fat: n('fat') }, kind: 'food' }) }}>{t('food.saveAndAdd')}</button>
      </div>
    </div>
  )
}
