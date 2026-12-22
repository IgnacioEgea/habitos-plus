import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { allIntake, finishedSessions, getDb } from '../db/db'
import { liftPoints, project, weightPoints, type Projection } from '../lib/goals'
import { goalName, goalVerdict, kg1 } from '../lib/goalText'
import type { GoalItem, Profile } from '../types'

/** How the goals are going, at a glance; opens Progress. */
export function GoalsToday({ profile, onOpen }: { profile: Profile; onOpen: () => void }) {
  const { t } = useTranslation()
  const [rows, setRows] = useState<{ goal: GoalItem; p: Projection }[] | null>(null)
  const goals = profile.goals
  useEffect(() => {
    ;(async () => {
      if (!goals?.length) return setRows([])
      const [intake, sessions, sets] = await Promise.all([allIntake(), finishedSessions(), getDb().then((db) => db.getAll('sets'))])
      setRows(goals.map((goal) => ({ goal, p: project(goal, goal.kind === 'weight' ? weightPoints(intake) : liftPoints(goal.exerciseId!, sessions, sets)) })))
    })()
  }, [goals])
  if (!rows) return null
  return (
    <button type="button" className="card goals-today" onClick={onOpen}>
      <b className="card-title">{t('goals.title')}</b>
      {rows.length === 0 && <span className="muted small">{t('goals.todayEmpty')}</span>}
      {rows.map(({ goal, p }) => {
        const v = goalVerdict(p, t)
        return (
          <span key={goal.id} className="goal-line">
            <span><b>{goalName(goal, t)}</b><span className="muted small tabular">{p.current !== undefined ? `${kg1(p.current)} → ` : ''}{kg1(goal.target)} kg</span></span>
            <span className={`goal-badge is-${v.tone}`}>{v.text}</span>
          </span>
        )
      })}
    </button>
  )
}
