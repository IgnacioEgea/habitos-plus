import { useCallback, useEffect, useRef, useState } from 'react'
import { track } from '../lib/usage'
import { useTranslation } from 'react-i18next'
import { getExercise } from '../data/catalog'
import { addSet, deleteSet, lastSetsForExercise, setsForSession } from '../db/db'
import { loc } from '../i18n'
import { nextTarget, type SetTarget } from '../lib/progression'
import type { Profile, RoutineDay, Session, SetEntry } from '../types'
import { Stepper } from '../components/Stepper'
import { Pictogram } from '../components/illustrations'
import { positionFrom } from '../lib/resume'
import { unlockSound, useWakeLock } from '../lib/gymDevice'
import { Rest } from './Rest'
import { Sheet } from '../components/Sheet'
import { HelpTip } from '../components/HelpTip'
import { GROUP_COLOR, groupOf } from '../data/groupStyle'
import { fmt } from '../lib/format'
import { useFocusHeading } from '../lib/useFocusHeading'
import { usesRestTimer } from '../lib/routineMode'
import { mmss } from '../lib/routineText'

interface Props {
  session: Session
  day: RoutineDay
  profile: Profile
  /** Sets already logged, when picking up a workout that was left open. */
  logged?: SetEntry[]
  /** Leave without finishing; Today offers to carry on. */
  onPause: () => void
  onFinish: () => void
}

type Phase = 'set' | 'rest' | 'swap' | 'confirm-finish'

export function Workout({ session, day, profile, logged, onPause, onFinish }: Props) {
  const { t } = useTranslation()
  const [start] = useState(() => positionFrom(day, logged ?? []))
  const [exIndex, setExIndex] = useState(start.exIndex)
  const [setIndex, setSetIndex] = useState(start.setIndex)
  // "Machine busy" swaps, by slot index → exercise id actually used.
  const [swaps, setSwaps] = useState<Record<number, string>>(start.swaps)
  const [weight, setWeight] = useState(0)
  const [reps, setReps] = useState(0)
  const [target, setTarget] = useState<SetTarget | null>(null)
  const [previous, setPrevious] = useState<SetEntry[]>([])
  const [phase, setPhase] = useState<Phase>('set')
  const [showTech, setShowTech] = useState(false)
  // Own-routine users can turn the automatic timer off and start it by hand.
  const autoRest = usesRestTimer(profile)
  const [manualRest, setManualRest] = useState(false)
  const [savedNote, setSavedNote] = useState<string | null>(null)

  // Weight and reps to restore instead of the prescription (resuming mid-exercise, or after an undo).
  const carry = useRef<{ weight: number; reps: number } | null>(
    start.setIndex > 0 && logged?.length ? { weight: logged[logged.length - 1].weightKg, reps: logged[logged.length - 1].reps } : null,
  )
  const lastTap = useRef(0)
  useWakeLock()

  const slot = day.slots[exIndex]
  const exerciseId = swaps[exIndex] ?? slot.exerciseId
  const ex = getExercise(exerciseId)
  const isBodyweight = ex.incrementKg === 0
  const isLastSet = setIndex === slot.sets - 1
  const isLastExercise = exIndex === day.slots.length - 1

  // Load the prescription whenever the exercise changes (new slot or a swap).
  useEffect(() => {
    let alive = true
    lastSetsForExercise(exerciseId, session.id).then((last) => {
      if (!alive) return
      const tg = nextTarget(ex, slot, last, profile.level)
      setPrevious(last)
      setTarget(tg)
      setWeight(carry.current?.weight ?? tg.weightKg)
      setReps(carry.current?.reps ?? tg.reps)
      carry.current = null
    })
    return () => { alive = false }
  }, [exerciseId, exIndex]) // eslint-disable-line react-hooks/exhaustive-deps

  useFocusHeading([phase === 'rest', exIndex, setIndex])

  const closeSheet = useCallback(() => setPhase('set'), [])

  const undoLast = async () => {
    const sets = await setsForSession(session.id)
    const last = sets.at(-1)
    if (!last) return
    await deleteSet(last.id)
    const pos = positionFrom(day, sets.slice(0, -1))
    const used = last.exerciseId !== day.slots[pos.exIndex].exerciseId ? { ...pos.swaps, [pos.exIndex]: last.exerciseId } : pos.swaps
    // Changing exercise reloads the prescription, so hand the undone values over to that load.
    if (pos.exIndex !== exIndex || last.exerciseId !== exerciseId) carry.current = { weight: last.weightKg, reps: last.reps }
    setSwaps(used)
    setExIndex(pos.exIndex)
    setSetIndex(pos.setIndex)
    setWeight(last.weightKg)
    setReps(last.reps)
    setSavedNote(null)
    setManualRest(false)
    setPhase('set')
  }

  const confirmSet = async () => {
    // A double tap must not log the set twice.
    if (Date.now() - lastTap.current < 600) return
    lastTap.current = Date.now()
    unlockSound()
    await addSet({
      sessionId: session.id,
      exerciseId,
      plannedExerciseId: exerciseId !== slot.exerciseId ? slot.exerciseId : undefined,
      setIndex,
      weightKg: isBodyweight ? 0 : weight,
      reps,
    })
    track('set_logged')
    navigator.vibrate?.(30)
    if (isLastSet && isLastExercise) return onFinish()
    if (autoRest) return setPhase('rest')
    setSavedNote(t('workout.setSaved', { n: setIndex + 1 }))
    afterRest()
  }

  const afterRest = useCallback(() => {
    if (isLastSet) {
      setExIndex((i) => i + 1)
      setSetIndex(0)
      setShowTech(false)
    } else {
      // Keep any weight/reps adjustment for the next set of the same exercise.
      setSetIndex((i) => i + 1)
    }
    setPhase('set')
  }, [isLastSet])

  if (phase === 'rest' && manualRest) {
    return (
      <main className="screen screen-center">
        <Rest seconds={slot.restSec} nextLabel={t('rest.nextSet', { n: setIndex + 1 })} onDone={() => { setManualRest(false); setPhase('set') }} />
      </main>
    )
  }

  if (phase === 'rest') {
    const nextLabel = isLastSet
      ? t('rest.next', { name: loc(getExercise(swaps[exIndex + 1] ?? day.slots[exIndex + 1].exerciseId).name) })
      : t('rest.nextSet', { n: setIndex + 2 })
    return (
      <main className="screen screen-center">
        <Rest seconds={slot.restSec} nextLabel={nextLabel} onDone={afterRest} onUndo={undoLast} />
      </main>
    )
  }

  const prevSummary = previous.length
    ? previous.map((s) => (s.weightKg ? `${fmt(s.weightKg)}×${s.reps}` : `${s.reps}`)).join(' · ')
    : null

  return (
    <main className="screen screen-wide workout" style={{ '--g': GROUP_COLOR[groupOf(exerciseId)] } as React.CSSProperties}>
      <header className="topbar">
        <p className="muted small">{t('workout.exerciseOf', { current: exIndex + 1, total: day.slots.length })}</p>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setPhase('confirm-finish')}>
          {t('workout.finishEarly')}
        </button>
      </header>

      <div className="progress" aria-hidden>
        {day.slots.map((_, i) => (
          <span key={i} className={i < exIndex ? 'is-done' : i === exIndex ? 'is-now' : ''} />
        ))}
      </div>

      <div className="workout-grid">
      <section className="exercise">
        <div className="ex-title">
        <div className="ex-title-text">
        <p className="ex-group-tag"><i aria-hidden />{t(`groups.${groupOf(exerciseId)}`)} · {t(`equipment.${ex.equipment}`)}</p>
        <h1 className="h1">{loc(ex.name)}</h1>
        {exerciseId !== slot.exerciseId && (
          <p className="muted small">{t('workout.swappedFrom', { name: loc(getExercise(slot.exerciseId).name) })}</p>
        )}
        </div>
        <span className="ex-title-pic"><Pictogram pattern={ex.pattern} color={GROUP_COLOR[groupOf(exerciseId)]} width={104} /></span>
        </div>
        <div className="plan-card">
          <p className="plan-big">
            {isBodyweight
              ? t('workout.planBw', { sets: slot.sets, reps: target?.reps ?? slot.repMin })
              : t('workout.plan', { sets: slot.sets, reps: target?.reps ?? slot.repMin })}
            <HelpTip term="set" />
          </p>
          <p className="small muted with-help">
            {isBodyweight
              ? t('workout.planWithBw', { min: slot.repMin, max: slot.repMax })
              : t('workout.planWith', { weight: fmt(target?.weightKg ?? weight), min: slot.repMin, max: slot.repMax })}
            <HelpTip term="range" />
          </p>
          {target && setIndex === 0 && (
            <p className="muted small with-help">{t(`workout.reason.${target.reason}`)}<HelpTip term="progression" /></p>
          )}
        </div>
        <div className="set-row">
          <p className="eyebrow">{t('workout.setOf', { current: setIndex + 1, total: slot.sets })}</p>
          <div className="set-pills" aria-hidden>
            {Array.from({ length: slot.sets }, (_, i) => (
              <span key={i} className={i < setIndex ? 'is-done' : i === setIndex ? 'is-now' : ''}>{i < setIndex ? '✓' : i + 1}</span>
            ))}
          </div>
        </div>
        {prevSummary && <p className="muted small">{t('workout.previous', { summary: prevSummary })}</p>}
        {!autoRest && savedNote && <p className="notice" role="status">✓ {savedNote}</p>}

        <div className="link-row">
          <button type="button" className="link-btn" aria-expanded={showTech} onClick={() => setShowTech((s) => !s)}>
            {t('workout.technique')} {showTech ? '▴' : '▾'}
          </button>
          <button type="button" className="link-btn" onClick={() => { track('machine_busy'); setPhase('swap') }}>
            ⇄ {t('workout.machineBusy')}
          </button>
          {(exIndex > 0 || setIndex > 0) && (
            <button type="button" className="link-btn" onClick={undoLast}>↶ {t('workout.undo')}</button>
          )}
          {!autoRest && (exIndex > 0 || setIndex > 0) && (
            <button type="button" className="link-btn" onClick={() => { unlockSound(); setManualRest(true); setPhase('rest') }}>
              ⏱ {t('workout.startRest', { time: mmss(slot.restSec) })}
            </button>
          )}
        </div>
        {showTech && <p className="technique">{loc(ex.technique)}</p>}
        {day.slots[exIndex + 1] && (
          <p className="up-next muted small">{t('workout.upNext')} <strong>{loc(getExercise(day.slots[exIndex + 1].exerciseId).name)}</strong></p>
        )}
      </section>

      <div className="workout-side">

      <section className="controls">
        {isBodyweight ? (
          <div className="stepper stepper-lg"><span className="stepper-label with-help">{t('workout.weight')}<HelpTip term="weight" /></span><p className="stepper-value stepper-value-sm">{t('workout.bodyweight')}</p></div>
        ) : (
          <Stepper size="lg" label={t('workout.weight')} value={weight} step={ex.incrementKg} display={`${fmt(weight)} kg`} onChange={setWeight} help={<HelpTip term="weight" />} />
        )}
        <Stepper size="lg" label={t('workout.reps')} value={reps} step={1} min={1} max={50} display={String(reps)} onChange={setReps} help={<HelpTip term="rep" />} />
      </section>

      <div className="thumb-zone">
        <button type="button" className="btn btn-primary btn-xl" disabled={!target} onClick={confirmSet}>
          {t('workout.done')} ✓
        </button>
      </div>
      </div>
      </div>

      {phase === 'swap' && (
        <Sheet title={t('workout.chooseAlternative')} onClose={closeSheet}>
          {alternativesFor(slot.exerciseId, exerciseId, profile).length === 0 && <p className="muted">{t('workout.noAlternatives')}</p>}
          <ul className="alt-list">
            {alternativesFor(slot.exerciseId, exerciseId, profile).map((id) => {
              const alt = getExercise(id)
              return (
                <li key={id}>
                  <button type="button" className="alt-btn" onClick={() => { setSwaps({ ...swaps, [exIndex]: id }); setPhase('set') }}>
                    <span>{loc(alt.name)}</span>
                    <span className="muted small">{t(`equipment.${alt.equipment}`)}</span>
                  </button>
                </li>
              )
            })}
          </ul>
          <button type="button" className="btn btn-ghost" onClick={() => setPhase('set')}>{t('workout.cancel')}</button>
        </Sheet>
      )}

      {phase === 'confirm-finish' && (
        <Sheet title={t('workout.confirmFinish')} onClose={closeSheet}>
          <div className="row-2">
            <button type="button" className="btn btn-ghost" onClick={() => setPhase('set')}>{t('workout.no')}</button>
            <button type="button" className="btn btn-primary" onClick={onFinish}>{t('workout.yes')}</button>
          </div>
          <button type="button" className="btn btn-ghost" onClick={onPause}>{t('workout.pause')}</button>
        </Sheet>
      )}
    </main>
  )
}

/** Alternatives of the planned exercise you have equipment for, plus the planned one if we already swapped away. */
function alternativesFor(plannedId: string, currentId: string, profile: Profile): string[] {
  const ids = [plannedId, ...getExercise(plannedId).alternatives]
  return ids.filter((id) => id !== currentId && profile.equipment.includes(getExercise(id).equipment))
}

