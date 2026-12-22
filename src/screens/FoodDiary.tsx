import { useCallback, useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { addFood, addOwnFood, allFood, allIntake, changeIntake, deleteFood, ownFoods, updateFood } from '../db/db'
import { findFood, type Food } from '../data/foods'
import { FoodPicker, Quantity, ownToFood } from '../components/FoodPicker'
import { r10 } from '../components/FoodToday'
import { Sheet } from '../components/Sheet'
import { loc } from '../i18n'
import { localDate } from '../lib/dates'
import { fmt } from '../lib/format'
import { GLASS_ML, MEALS, dayTotals, nutrientsFor, sum, targetsFor, waterGoal, type Range } from '../lib/nutrition'
import { addDays } from '../lib/plan'
import { track } from '../lib/usage'
import type { FoodEntry, IntakeDay, Meal, OwnFood, Profile } from '../types'

const ICON: Record<Meal, string> = { breakfast: '🥣', lunch: '🍝', snack: '🍎', dinner: '🍲' }
const SHAKE = 'whey'

interface Props {
  profile: Profile
  onChange: (values: Partial<Profile>) => Promise<void>
  onProfile: () => void
}

type Open = { kind: 'add'; meal: Meal } | { kind: 'edit'; entry: FoodEntry } | { kind: 'dish'; meal: Meal } | null

export function FoodDiary({ profile, onChange, onProfile }: Props) {
  const { t, i18n } = useTranslation()
  const today = localDate()
  const [date, setDate] = useState(today)
  const [all, setAll] = useState<FoodEntry[] | null>(null)
  const [own, setOwn] = useState<OwnFood[]>([])
  const [intake, setIntake] = useState<IntakeDay[]>([])
  const [open, setOpen] = useState<Open>(null)
  const [dishName, setDishName] = useState('')
  const [saved, setSaved] = useState<string | null>(null)
  const close = useCallback(() => setOpen(null), [])
  const reload = useCallback(async () => setAll(await allFood()), [])
  const reloadOwn = useCallback(async () => setOwn(await ownFoods()), [])
  useEffect(() => { void reload(); void reloadOwn(); allIntake().then(setIntake) }, [reload, reloadOwn])

  const mine = useMemo(() => (all ?? []).filter((e) => e.date === date).sort((a, b) => a.createdAt.localeCompare(b.createdAt)), [all, date])
  if (!all) return <main className="screen screen-wide" aria-busy />

  const hide = !!profile.hideFoodNumbers
  const total = sum(mine)
  const res = targetsFor(profile)
  const goal = res.ok && !hide ? res.targets : null
  const yesterday = addDays(date, -1)
  const dayLabel = date === today ? t('week.todayShort') : date === addDays(today, -1) ? t('food.yesterday')
    : new Date(`${date}T12:00`).toLocaleDateString(i18n.language, { weekday: 'short', day: 'numeric' })
  const go = (d: string) => { setDate(d); setSaved(null) }

  const log = async (meal: Meal, f: Food, grams: number) => {
    await addFood({ date, meal, foodId: f.id, name: f.name, grams, servingG: f.serving.g, ...nutrientsFor(f, grams) })
    track('food_logged')
    await reload()
  }
  const copyFrom = async (list: FoodEntry[]) => {
    for (const { id: _i, createdAt: _c, updatedAt: _u, ...rest } of list) { void _i; void _c; void _u; await addFood({ ...rest, date }) }
    track('food_logged')
    await reload()
  }
  const setDay = (next: IntakeDay) => setIntake((l) => [...l.filter((x) => x.date !== next.date), next])

  // ---- water and supplements
  const day = intake.find((x) => x.date === date)
  const water = day?.waterMl ?? 0
  const wg = waterGoal(profile.sex)
  const glasses = Math.round((wg[1] * 1000) / GLASS_ML)
  const addWater = async (ml: number) => setDay(await changeIntake(date, (d) => ({ waterMl: Math.max(0, d.waterMl + ml) })))
  const since = addDays(today, -27)
  const creatineDays = intake.filter((x) => x.creatine && x.date >= since && x.date <= today).length
  const shakes = mine.filter((e) => e.foodId === SHAKE)
  const toggleShake = async () => {
    if (shakes.length) { for (const s of shakes) await deleteFood(s.id); await reload() }
    else { const f = findFood(SHAKE)!; await log('snack', f, f.serving.g) }
  }

  const dishItems = open?.kind === 'dish' ? mine.filter((e) => e.meal === open.meal) : []
  const saveDish = async () => {
    const s = sum(dishItems)
    await addOwnFood({ name: dishName.trim(), servingG: dishItems.reduce((n, e) => n + e.grams, 0), serving: s, kind: 'dish' })
    track('dish_saved')
    await reloadOwn()
    setSaved(dishName.trim())
    setOpen(null)
  }

  return (
    <main className="screen screen-wide food">
      <header className="page-head">
        <h1 className="h1">{t('food.title')}</h1>
        <div className="food-day" role="group" aria-label={t('food.day')}>
          <button type="button" className="icon-btn" aria-label={t('food.prevDay')} onClick={() => go(yesterday)}>‹</button>
          <span className="cap" aria-live="polite">{dayLabel}</span>
          <button type="button" className="icon-btn" aria-label={t('food.nextDay')} disabled={date >= today} onClick={() => go(addDays(date, 1))}>›</button>
        </div>
      </header>

      <div className="food-grid">
        <div className="food-main">
          {!hide && (
            <section className="card food-sum" aria-label={t('food.summary')}>
              <Ring value={total.kcal} range={goal?.kcal} />
              <div className="food-macros">
                <Macro label={t('food.protein')} value={total.protein} range={goal?.protein} color="var(--c-food)" />
                <Macro label={t('food.carbs')} value={total.carbs} range={goal?.carbs} color="#ffd166" />
                <Macro label={t('food.fat')} value={total.fat} range={goal?.fat} color="var(--c-habits)" />
              </div>
            </section>
          )}
          {!hide && !res.ok && (
            <section className="card">
              <p className="muted">{res.why === 'minor' ? t('food.minor') : t('food.missing')}</p>
              {res.why === 'missing' && <button type="button" className="btn btn-secondary" onClick={onProfile}>{t('food.complete')}</button>}
            </section>
          )}

          <section className="card meals" aria-label={t('food.mealsTitle')}>
            {saved && <p className="notice" role="status">✓ {t('food.dishSaved', { name: saved })}</p>}
            {MEALS.map((m) => {
              const items = mine.filter((e) => e.meal === m)
              const before = items.length ? [] : all.filter((e) => e.date === yesterday && e.meal === m)
              return (
                <div key={m} className="meal">
                  <div className="meal-head">
                    <span className="meal-icon" aria-hidden>{ICON[m]}</span>
                    <h2 className="card-title">{t(`food.meals.${m}`)}</h2>
                    {!hide && items.length > 0 && <span className="meal-kcal tabular">{r10(sum(items).kcal)} kcal</span>}
                    <button type="button" className="food-plus" aria-label={t(`food.addTitle.${m}`)} onClick={() => setOpen({ kind: 'add', meal: m })}>+</button>
                  </div>
                  {items.length > 0 && (
                    <ul className="meal-items">
                      {items.map((e) => (
                        <li key={e.id}>
                          <button type="button" onClick={() => setOpen({ kind: 'edit', entry: e })} aria-label={t('food.editItem', { name: loc(e.name) })}>
                            <span>{loc(e.name)}{hide ? '' : <span className="muted"> · {fmt(Math.round(e.grams))} g</span>}</span>
                            {!hide && <span className="muted tabular">{r10(e.kcal)}</span>}
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                  {before.length > 0 && <button type="button" className="link-btn" onClick={() => copyFrom(before)}>{t(`food.same.${m}`)}</button>}
                  {items.length > 1 && <button type="button" className="link-btn" onClick={() => { setDishName(''); setSaved(null); setOpen({ kind: 'dish', meal: m }) }}>{t('food.saveDish')}</button>}
                </div>
              )
            })}
          </section>
        </div>

        <div className="food-side">
          <div className="food-pair">
            <section className="card" aria-labelledby="water-title">
              <h2 id="water-title" className="eyebrow water">{t('food.water')}</h2>
              <p><span className="stat-value tabular">{fmt(water / 1000)}</span> <span className="muted small">{t('food.waterOf', { goal: wg[0] === wg[1] ? fmt(wg[0]) : `${fmt(wg[0])}–${fmt(wg[1])}` })}</span></p>
              <div className="glasses" aria-hidden>{Array.from({ length: Math.max(glasses, Math.min(12, Math.ceil(water / GLASS_ML))) }, (_, i) => <i key={i} className={i < Math.round(water / GLASS_ML) ? 'is-on' : ''} />)}</div>
              <div className="row-2">
                <button type="button" className="btn btn-ghost btn-sm" aria-label={t('food.lessWater')} disabled={water === 0} onClick={() => addWater(-GLASS_ML)}>−</button>
                <button type="button" className="btn btn-ghost btn-sm" aria-label={t('food.moreWater')} onClick={() => addWater(GLASS_ML)}>+</button>
              </div>
            </section>
            <section className="card" aria-labelledby="sup-title">
              <h2 id="sup-title" className="eyebrow sup">{t('food.supplements')}</h2>
              <Check on={!!day?.creatine} label={t('food.creatine')} hint={t('food.creatineDays', { count: creatineDays })}
                onClick={async () => setDay(await changeIntake(date, (d) => ({ creatine: !d.creatine })))} />
              <Check on={shakes.length > 0} label={t('food.shake')} hint={t('food.shakeHint')} onClick={toggleShake} />
            </section>
          </div>

          {!hide && all.length > 0 && <Week entries={all} today={today} selected={date} range={goal?.kcal} onPick={go} />}

          <section className="card" aria-labelledby="guide-title">
            <h2 id="guide-title" className="card-title">{t(goal ? 'food.guideTitle' : 'food.optionsTitle')}</h2>
            {!hide && res.ok && (
              <>
                <p className="muted small">{t('food.activityHint')}</p>
                <div className="options" role="radiogroup" aria-labelledby="guide-title">
                  {(['low', 'medium', 'high'] as const).map((a) => (
                    <button key={a} type="button" role="radio" aria-checked={profile.activity === a} className={`option option-sm ${profile.activity === a ? 'is-on' : ''}`} onClick={() => onChange({ activity: a })}>
                      <span className="option-label">{t(`food.activity.${a}`)}</span>
                    </button>
                  ))}
                </div>
                <p className="muted small">{res.cautious ? t('food.cautious') : t('food.guideBody')}</p>
              </>
            )}
            <button type="button" className="btn btn-ghost toggle-row" role="switch" aria-checked={!hide} onClick={() => onChange({ hideFoodNumbers: !hide })}>
              <span>{t('food.showNumbers')}<span className="muted small" style={{ display: 'block', fontWeight: 500 }}>{t('food.showNumbersHint')}</span></span>
              <span className={`switch ${hide ? '' : 'is-on'}`} aria-hidden />
            </button>
          </section>
        </div>
      </div>
      <p className="disclaimer">{t('food.disclaimer')}</p>

      {open?.kind === 'add' && (
        <FoodPicker meal={open.meal} history={all} own={own} favorites={profile.favoriteFoods ?? []} hideNumbers={hide}
          onFavorite={(id) => { const f = profile.favoriteFoods ?? []; void onChange({ favoriteFoods: f.includes(id) ? f.filter((x) => x !== id) : [...f, id] }) }}
          onAdd={(f, g) => log(open.meal, f, g)} onOwnChanged={reloadOwn} onClose={close} />
      )}
      {open?.kind === 'edit' && (
        <Sheet title={loc(open.entry.name)} onClose={close}>
          <Quantity food={foodOf(open.entry, own)} initial={open.entry.grams} hideNumbers={hide} label={t('onboarding.save')}
            onDone={async (g) => { const e = open.entry, k = g / e.grams; await updateFood({ ...e, grams: g, kcal: e.kcal * k, protein: e.protein * k, carbs: e.carbs * k, fat: e.fat * k }); await reload(); close() }}
            onDelete={async () => { await deleteFood(open.entry.id); await reload(); close() }} deleteLabel={t('food.remove')} />
        </Sheet>
      )}
      {open?.kind === 'dish' && (
        <Sheet title={t('food.saveDish')} onClose={close}>
          <p className="muted">{t('food.dishHint', { items: dishItems.map((e) => loc(e.name)).join(', ') })}</p>
          <label className="field">
            <span className="field-label">{t('food.dishName')}</span>
            <span className="field-box"><input type="text" value={dishName} maxLength={60} onChange={(e) => setDishName(e.target.value)} /></span>
          </label>
          <button type="button" className="btn btn-primary" disabled={!dishName.trim()} onClick={saveDish}>{t('food.saveDishYes')}</button>
        </Sheet>
      )}
    </main>
  )
}

/** The logged entry as a food, using what was stored with it (the original may be gone). */
function foodOf(e: FoodEntry, own: OwnFood[]): Food {
  const k = 100 / e.grams
  const known = findFood(e.foodId) ?? own.filter((o) => o.id === e.foodId).map(ownToFood)[0]
  return { id: e.foodId, name: e.name, serving: known?.serving ?? { g: e.servingG, es: '1 ración', en: '1 serving' }, per100: [e.kcal * k, e.protein * k, e.carbs * k, e.fat * k] }
}

function Check({ on, label, hint, onClick }: { on: boolean; label: string; hint: string; onClick: () => void }) {
  return (
    <button type="button" className={`check ${on ? 'is-on' : ''}`} role="checkbox" aria-checked={on} onClick={onClick}>
      <span className="check-box" aria-hidden>{on ? '✓' : ''}</span>
      <span>{label}<span className="muted tiny">{hint}</span></span>
    </button>
  )
}

/** Calories so far. The lighter arc is the range: anywhere inside it is on target. */
function Ring({ value, range }: { value: number; range?: Range }) {
  const { t } = useTranslation()
  const R = 62, C = 2 * Math.PI * R
  const max = range ? range[1] * 1.1 : Math.max(value, 1)
  const at = (v: number) => Math.min(1, v / max) * C
  return (
    <div className="food-ring" role="img" aria-label={range ? t('food.ringAria', { kcal: r10(value), lo: fmt(range[0]), hi: fmt(range[1]) }) : t('food.ringAriaPlain', { kcal: r10(value) })}>
      <svg viewBox="0 0 150 150" aria-hidden>
        <circle cx="75" cy="75" r={R} className="fr-track" />
        {range && <circle cx="75" cy="75" r={R} className="fr-range" strokeDasharray={`${at(range[1]) - at(range[0])} ${C}`} strokeDashoffset={-at(range[0])} />}
        {range && value > 0 && <circle cx="75" cy="75" r={R} className="fr-fill" strokeDasharray={`${at(value)} ${C}`} />}
      </svg>
      <span className="fr-text"><b className="tabular">{r10(value)}</b><span className="muted tiny">{range ? t('food.ofRange', { lo: fmt(range[0]), hi: fmt(range[1]) }) : 'kcal'}</span></span>
    </div>
  )
}

function Macro({ label, value, range, color }: { label: string; value: number; range?: Range; color: string }) {
  const max = range ? range[1] * 1.1 : 0
  const pct = (v: number) => `${Math.min(100, (v / max) * 100)}%`
  return (
    <div className="macro">
      <p><b>{label}</b><span className="tabular"><b>{fmt(Math.round(value))}</b><span className="muted">{range ? ` / ${fmt(range[0])}–${fmt(range[1])} g` : ' g'}</span></span></p>
      {range && (
        <span className="macro-bar" style={{ '--m': color } as React.CSSProperties} aria-hidden>
          <i className="macro-range" style={{ left: pct(range[0]), width: `calc(${pct(range[1])} - ${pct(range[0])})` }} />
          <i className="macro-fill" style={{ width: pct(value) }} />
        </span>
      )}
    </div>
  )
}

/** Last 7 days as bars over the target band. Averages leave out half-logged days. */
function Week({ entries, today, selected, range, onPick }: { entries: FoodEntry[]; today: string; selected: string; range?: Range; onPick: (d: string) => void }) {
  const { t, i18n } = useTranslation()
  const days = dayTotals(entries, Array.from({ length: 7 }, (_, i) => addDays(today, i - 6)))
  const full = days.filter((d) => d.full && d.date !== today)
  const max = Math.max(1, ...days.map((d) => d.total.kcal), range ? range[1] : 0) * 1.05
  const avg = sum(full.map((d) => d.total))
  const name = (d: string, o: Intl.DateTimeFormatOptions) => new Date(`${d}T12:00`).toLocaleDateString(i18n.language, o)
  return (
    <section className="card" aria-labelledby="fw-title">
      <div>
        <h2 id="fw-title" className="card-title">{t('food.weekTitle')}</h2>
        <p className="muted small">{full.length >= 3 ? t('food.weekAvg', { kcal: r10(avg.kcal / full.length), protein: Math.round(avg.protein / full.length), count: full.length }) : t('food.weekFew')}</p>
      </div>
      <div className="fw">
        {range && <span className="fw-band" aria-hidden style={{ bottom: `${(range[0] / max) * 100}%`, height: `${((range[1] - range[0]) / max) * 100}%` }} />}
        {days.map((d) => (
          <button key={d.date} type="button" className={d.date === selected ? 'is-sel' : ''} aria-pressed={d.date === selected} onClick={() => onPick(d.date)}
            aria-label={`${name(d.date, { weekday: 'long', day: 'numeric' })}: ${r10(d.total.kcal)} kcal`}>
            <i className={d.full && d.date !== today ? '' : 'is-part'} style={{ height: `${(d.total.kcal / max) * 100}%` }} />
          </button>
        ))}
      </div>
      <div className="fw-labels muted tiny" aria-hidden>{days.map((d) => <span key={d.date}>{name(d.date, { weekday: 'narrow' })}</span>)}</div>
      {range && <p className="muted tiny">{t('food.weekKey')}</p>}
    </section>
  )
}
