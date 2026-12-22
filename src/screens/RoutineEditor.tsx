import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { EXERCISES, getExercise, registerCustomExercises } from '../data/catalog'
import { GROUPS, PATTERN_GROUP, type Group } from '../data/groups'
import { loc } from '../i18n'
import { fmt } from '../lib/format'
import { mmss, slotSummary } from '../lib/routineText'
import { defaultSlot, makeCustomExercise, MAX_DAYS, newDay, routineValid } from '../lib/routineMode'
import type { Equipment, Exercise, RoutineDay, RoutineSlot } from '../types'
import { Sheet } from '../components/Sheet'
import { Stepper } from '../components/Stepper'
import { HelpTip } from '../components/HelpTip'
import { GROUP_COLOR, dayGroups, groupOf } from '../data/groupStyle'

const EQUIPMENT: Equipment[] = ['barbell', 'dumbbell', 'machine', 'cable', 'bodyweight']
const norm = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()

interface Props {
  title: string
  subtitle: string
  initial: RoutineDay[]
  initialCustom: Exercise[]
  saveLabel: string
  onSave: (days: RoutineDay[], customExercises: Exercise[]) => void
  onBack: () => void
  backLabel: string
}

type Editing =
  | { kind: 'pick'; day: number }
  | { kind: 'slot'; day: number; index: number; isNew: boolean }
  | null

/** Write your own routine: days, exercises, sets, reps, start weight and rest. */
export function RoutineEditor({ title, subtitle, initial, initialCustom, saveLabel, onSave, onBack, backLabel }: Props) {
  const { t } = useTranslation()
  const [days, setDays] = useState<RoutineDay[]>(() => (initial.length ? initial : [newDay(0)]))
  const [custom, setCustom] = useState<Exercise[]>(initialCustom)
  const [editing, setEditing] = useState<Editing>(null)

  const updateDay = (i: number, fn: (d: RoutineDay) => RoutineDay) => setDays(days.map((d, j) => (j === i ? fn(d) : d)))
  const move = (di: number, si: number, by: number) => updateDay(di, (d) => {
    const slots = [...d.slots]
    const [s] = slots.splice(si, 1)
    slots.splice(si + by, 0, s)
    return { ...d, slots }
  })

  const addExercise = (exerciseId: string) => {
    if (editing?.kind !== 'pick') return
    const day = editing.day
    updateDay(day, (d) => ({ ...d, slots: [...d.slots, defaultSlot(exerciseId)] }))
    setEditing({ kind: 'slot', day, index: days[day].slots.length, isNew: true })
  }

  const addCustom = (ex: Exercise) => {
    const next = [...custom, ex]
    setCustom(next)
    registerCustomExercises(next)
    addExercise(ex.id)
  }

  const valid = routineValid(days)

  return (
    <main className="screen screen-wide editor">
      <header className="topbar">
        <button type="button" className="btn btn-ghost btn-sm" onClick={onBack}>← {backLabel}</button>
        <span />
      </header>
      <div>
        <h1 className="h1" tabIndex={-1}>{title}</h1>
        <p className="muted small">{subtitle}</p>
      </div>

      <div className="editor-days">
      {days.map((day, di) => (
        <section key={day.id} className="card editor-day" aria-labelledby={`${day.id}-label`}>
          <div className="day-head">
            <label className="day-num" id={`${day.id}-label`} htmlFor={`${day.id}-name`}><span aria-hidden>{di + 1}</span>{t('editor.dayN', { n: di + 1 })}</label>
            {days.length > 1 && (
              <button type="button" className="link-btn link-danger" onClick={() => setDays(days.filter((_, j) => j !== di))}>
                {t('editor.removeDay')}
              </button>
            )}
          </div>
          <div className="field-box">
            <input id={`${day.id}-name`} type="text" value={day.name.es === day.name.en ? day.name.es : loc(day.name)} maxLength={32}
              placeholder={t('editor.dayPlaceholder')}
              onChange={(e) => updateDay(di, (d) => ({ ...d, name: { es: e.target.value, en: e.target.value } }))} />
          </div>

          {day.slots.length > 0 && (
            <div className="day-meta">
              <ul className="group-tags">
                {dayGroups(day.slots.map((s) => s.exerciseId)).map((g) => <li key={g}><i style={{ background: GROUP_COLOR[g] }} aria-hidden />{t(`groups.${g}`)}</li>)}
              </ul>
              <span className="muted tiny">{t('today.exercises', { count: day.slots.length, sets: day.slots.reduce((n, s) => n + s.sets, 0) })}</span>
            </div>
          )}
          {day.slots.length === 0 && <p className="empty-day muted small">{t('editor.emptyDay')}</p>}
          <ol className="slot-list">
            {day.slots.map((s, si) => {
              const ex = getExercise(s.exerciseId)
              const name = loc(ex.name)
              return (
                <li key={`${s.exerciseId}-${si}`} className="slot-row" style={{ '--g': GROUP_COLOR[groupOf(s.exerciseId)] } as React.CSSProperties}>
                  <button type="button" className="slot-main" onClick={() => setEditing({ kind: 'slot', day: di, index: si, isNew: false })}>
                    <span className="slot-name">{name}</span>
                    <span className="ex-sub">{slotSummary(s, ex)}</span>
                  </button>
                  <div className="slot-actions">
                    <button type="button" className="mini-btn" aria-label={t('editor.up', { name })} disabled={si === 0} onClick={() => move(di, si, -1)}>↑</button>
                    <button type="button" className="mini-btn" aria-label={t('editor.down', { name })} disabled={si === day.slots.length - 1} onClick={() => move(di, si, 1)}>↓</button>
                  </div>
                </li>
              )
            })}
          </ol>
          <button type="button" className="btn btn-secondary" onClick={() => setEditing({ kind: 'pick', day: di })}>+ {t('editor.addExercise')}</button>
        </section>
      ))}

      {days.length < MAX_DAYS && (
        <button type="button" className="add-day" onClick={() => setDays([...days, newDay(days.length)])}><span aria-hidden>+</span>{t('editor.addDay')}</button>
      )}
      </div>

      <div className="thumb-zone">
        {!valid && <p className="muted small" role="status">{t('editor.invalid')}</p>}
        <button type="button" className="btn btn-primary btn-xl" disabled={!valid} onClick={() => onSave(days, custom)}>{saveLabel}</button>
      </div>

      {editing?.kind === 'pick' && (
        <ExercisePicker onPick={addExercise} onCreate={addCustom} custom={custom} onClose={() => setEditing(null)} />
      )}
      {editing?.kind === 'slot' && days[editing.day]?.slots[editing.index] && (
        <SlotSheet
          slot={days[editing.day].slots[editing.index]}
          onSave={(slot) => { updateDay(editing.day, (d) => ({ ...d, slots: d.slots.map((s, j) => (j === editing.index ? slot : s)) })); setEditing(null) }}
          onRemove={() => { updateDay(editing.day, (d) => ({ ...d, slots: d.slots.filter((_, j) => j !== editing.index) })); setEditing(null) }}
          onClose={() => setEditing(null)}
        />
      )}
    </main>
  )
}

function ExercisePicker({ onPick, onCreate, custom, onClose }: { onPick: (id: string) => void; onCreate: (e: Exercise) => void; custom: Exercise[]; onClose: () => void }) {
  const { t } = useTranslation()
  const [q, setQ] = useState('')
  const [group, setGroup] = useState<Group | null>(null)
  const [eq, setEq] = useState<Equipment | null>(null)
  const [creating, setCreating] = useState(false)
  const [newGroup, setNewGroup] = useState<Group>('chest')
  const [newEq, setNewEq] = useState<Equipment>('machine')

  const list = useMemo(() => {
    const nq = norm(q.trim())
    return [...custom, ...EXERCISES].filter((e) =>
      (!group || PATTERN_GROUP[e.pattern] === group) && (!eq || e.equipment === eq) && nq.split(/\s+/).every((w) => norm(`${e.name.es} ${e.name.en}`).includes(w)),
    )
  }, [q, group, eq, custom])

  if (creating) {
    return (
      <Sheet title={t('editor.createTitle')} onClose={onClose}>
        <div className="field">
          <label className="field-label" htmlFor="new-ex-name">{t('editor.createName')}</label>
          <div className="field-box"><input id="new-ex-name" type="text" value={q} maxLength={40} onChange={(e) => setQ(e.target.value)} /></div>
        </div>
        <p className="field-label">{t('editor.createGroup')}</p>
        <div className="chips" role="radiogroup" aria-label={t('editor.createGroup')}>
          {GROUPS.map((g) => (
            <button key={g} type="button" role="radio" aria-checked={newGroup === g} className={`chip ${newGroup === g ? 'is-on' : ''}`} onClick={() => setNewGroup(g)}>{t(`groups.${g}`)}</button>
          ))}
        </div>
        <p className="field-label">{t('editor.createEquipment')}</p>
        <div className="chips" role="radiogroup" aria-label={t('editor.createEquipment')}>
          {EQUIPMENT.map((eq) => (
            <button key={eq} type="button" role="radio" aria-checked={newEq === eq} className={`chip ${newEq === eq ? 'is-on' : ''}`} onClick={() => setNewEq(eq)}>{t(`equipment.${eq}`)}</button>
          ))}
        </div>
        <div className="row-2">
          <button type="button" className="btn btn-ghost" onClick={() => setCreating(false)}>{t('onboarding.prev')}</button>
          <button type="button" className="btn btn-primary" disabled={!q.trim()} onClick={() => onCreate(makeCustomExercise(q, newGroup, newEq))}>{t('editor.createSave')}</button>
        </div>
      </Sheet>
    )
  }

  return (
    <Sheet title={t('editor.pickTitle')} onClose={onClose}>
      <input className="search" type="search" placeholder={t('library.search')} aria-label={t('library.search')} value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="chips chips-scroll">
        <button type="button" aria-pressed={!group} className={`chip ${!group ? 'is-on' : ''}`} onClick={() => setGroup(null)}>{t('library.all')}</button>
        {GROUPS.map((g) => (
          <button key={g} type="button" aria-pressed={group === g} className={`chip chip-dot ${group === g ? 'is-on' : ''}`} onClick={() => setGroup(group === g ? null : g)}>
            <i style={{ background: GROUP_COLOR[g] }} aria-hidden />{t(`groups.${g}`)}
          </button>
        ))}
      </div>
      <div className="chips chips-scroll chips-sm" role="group" aria-label={t('editor.createEquipment')}>
        {EQUIPMENT.map((x) => (
          <button key={x} type="button" aria-pressed={eq === x} className={`chip chip-sm ${eq === x ? 'is-on' : ''}`} onClick={() => setEq(eq === x ? null : x)}>{t(`equipment.${x}`)}</button>
        ))}
      </div>
      <button type="button" className="btn btn-ghost btn-dashed" onClick={() => setCreating(true)}>
        + {q.trim() ? t('editor.createNamed', { name: q.trim() }) : t('editor.create')}
      </button>
      <p className="muted tiny" role="status">{t('library.count', { count: list.length })}</p>
      <ul className="pick-list">
        {list.map((e) => {
          const g = PATTERN_GROUP[e.pattern]
          return (
            <li key={e.id}>
              <button type="button" className="pick-item" style={{ '--g': GROUP_COLOR[g] } as React.CSSProperties} onClick={() => onPick(e.id)}>
                <span className="pick-name">{loc(e.name)}</span>
                <span className="pick-meta">{t(`groups.${g}`)} · {t(`equipment.${e.equipment}`)}</span>
                <span className="pick-add" aria-hidden>+</span>
              </button>
            </li>
          )
        })}
      </ul>
      {list.length === 0 && <p className="muted">{t('library.empty')}</p>}
    </Sheet>
  )
}

function SlotSheet({ slot, onSave, onRemove, onClose }: { slot: RoutineSlot; onSave: (s: RoutineSlot) => void; onRemove: () => void; onClose: () => void }) {
  const { t } = useTranslation()
  const [s, setS] = useState(slot)
  const ex = getExercise(s.exerciseId)
  const step = ex.incrementKg || 2.5
  return (
    <Sheet title={loc(ex.name)} onClose={onClose}>
      <div className="grid-2">
        <Stepper label={t('editor.sets')} value={s.sets} step={1} min={1} max={10} display={String(s.sets)} onChange={(v) => setS({ ...s, sets: v })} help={<HelpTip term="set" />} />
        <Stepper label={t('editor.rest')} value={s.restSec} step={15} min={15} max={600} display={mmss(s.restSec)} onChange={(v) => setS({ ...s, restSec: v })} help={<HelpTip term="rest" />} />
        <Stepper label={t('editor.repMin')} value={s.repMin} step={1} min={1} max={50} display={String(s.repMin)}
          onChange={(v) => setS({ ...s, repMin: v, repMax: Math.max(v, s.repMax) })} help={<HelpTip term="range" />} />
        <Stepper label={t('editor.repMax')} value={s.repMax} step={1} min={1} max={50} display={String(s.repMax)}
          onChange={(v) => setS({ ...s, repMax: v, repMin: Math.min(v, s.repMin) })} />
      </div>
      {ex.incrementKg > 0 && (
        <Stepper label={t('editor.startKg')} value={s.startKg ?? 0} step={step} min={0} max={500}
          display={s.startKg ? `${fmt(s.startKg)} kg` : t('editor.startKgUnset')} onChange={(v) => setS({ ...s, startKg: v || undefined })} help={<HelpTip term="weight" />} />
      )}
      <p className="muted small">{t('editor.slotHint')}</p>
      <button type="button" className="btn btn-primary" onClick={() => onSave(s)}>{t('editor.slotSave')}</button>
      <button type="button" className="btn btn-ghost link-danger" onClick={onRemove}>{t('editor.slotRemove')}</button>
    </Sheet>
  )
}
