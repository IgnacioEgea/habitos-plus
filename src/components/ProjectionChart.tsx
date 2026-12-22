import { useId } from 'react'
import { currentLocale } from '../i18n'
import { localDate } from '../lib/dates'
import { fmt } from '../lib/format'
import { HORIZON, daysBetween, type Point, type Trend } from '../lib/goals'
import { niceTicks } from '../lib/scale'
import { useWidth } from './charts'

const PAD = { top: 18, right: 12, bottom: 26, left: 40 }

export const goalDate = (iso: string) => {
  const far = Math.abs(daysBetween(localDate(), iso)) > 300
  return new Date(`${iso}T12:00`).toLocaleDateString(currentLocale(), { day: 'numeric', month: 'short', ...(far && { year: 'numeric' }) })
}

interface Props {
  points: Point[]
  trend?: Trend
  target?: number
  deadline?: string
  early?: string
  late?: string
  ariaLabel: string
  todayLabel: string
  targetLabel?: string
  height?: number
}

/** What was logged, the trend through it, and where that trend may lead. */
export function ProjectionChart({ points, trend, target, deadline, early, late, ariaLabel, todayLabel, targetLabel, height = 200 }: Props) {
  const [ref, width] = useWidth<HTMLDivElement>()
  const clip = useId()
  const today = localDate()
  const day = (iso: string) => daysBetween(today, iso)
  const first = Math.min(-7, ...points.map((p) => day(p.date)))
  const ahead = target === undefined || !trend ? 0
    : Math.min(HORIZON, Math.max(28, ...[early, late, deadline].map((d) => (d ? day(d) : 0))) + 7)
  const vals = points.map((p) => p.value)
  if (target !== undefined) vals.push(target)
  if (trend) vals.push(trend.at(ahead))
  const span = Math.max(...vals) - Math.min(...vals) || 1
  const ticks = niceTicks(Math.min(...vals) - span * 0.08, Math.max(...vals) + span * 0.08)
  const lo = ticks[0], hi = ticks.at(-1)!
  const plotW = Math.max(0, width - PAD.left - PAD.right), plotH = height - PAD.top - PAD.bottom
  const x = (d: number) => PAD.left + ((d - first) / (ahead - first)) * plotW
  const y = (v: number) => PAD.top + plotH * (1 - (v - lo) / (hi - lo))
  const steps = Array.from({ length: 25 }, (_, i) => first + ((ahead - first) * i) / 24)
  const band = trend && [
    ...steps.map((d) => [d, trend.at(d) + trend.half(d)]),
    ...[...steps].reverse().map((d) => [d, trend.at(d) - trend.half(d)]),
  ].map(([d, v], i) => `${i ? 'L' : 'M'}${x(d).toFixed(1)},${y(v).toFixed(1)}`).join(' ') + ' Z'
  const seg = (a: number, b: number) => trend && <line x1={x(a)} y1={y(trend.at(a))} x2={x(b)} y2={y(trend.at(b))} className={a < 0 ? 'pj-trend' : 'pj-trend is-ahead'} />
  const bottom = PAD.top + plotH

  return (
    <div ref={ref} className="chart">
      <svg width={width} height={height} role="img" aria-label={ariaLabel}>
        <clipPath id={clip}><rect x={PAD.left} y={PAD.top} width={plotW} height={plotH} /></clipPath>
        {ticks.map((v) => (
          <g key={v}>
            <line x1={PAD.left} x2={width - PAD.right} y1={y(v)} y2={y(v)} className="grid" />
            <text x={PAD.left - 8} y={y(v)} className="tick" textAnchor="end" dominantBaseline="middle">{fmt(v)}</text>
          </g>
        ))}
        <g clipPath={`url(#${clip})`}>
          {band && <path d={band} className="pj-band" />}
          {seg(first, 0)}
          {ahead > 0 && seg(0, ahead)}
        </g>
        {ahead > 0 && <line x1={x(0)} x2={x(0)} y1={PAD.top} y2={bottom} className="crosshair" />}
        {deadline && day(deadline) > 0 && day(deadline) <= ahead && <line x1={x(day(deadline))} x2={x(day(deadline))} y1={PAD.top} y2={bottom} className="pj-deadline" />}
        {points.map((p) => <circle key={p.date} cx={x(day(p.date))} cy={y(p.value)} r={2.6} className="pj-point" />)}
        {target !== undefined && (
          <>
            <line x1={PAD.left} x2={width - PAD.right} y1={y(target)} y2={y(target)} className="pj-target" />
            <text x={PAD.left + 4} y={y(target) - 6} className="tick tick-sel">{targetLabel}</text>
          </>
        )}
        <text x={x(first)} y={height - 8} className="tick">{goalDate(points.length ? points[0].date : today)}</text>
        {ahead > 0 ? (
          <>
            {x(0) - PAD.left > 70 && width - PAD.right - x(0) > 70 && <text x={x(0)} y={height - 8} className="tick" textAnchor="middle">{todayLabel}</text>}
            <text x={width - PAD.right} y={height - 8} className="tick" textAnchor="end">{goalDate(dateAt(today, ahead))}</text>
          </>
        ) : <text x={width - PAD.right} y={height - 8} className="tick" textAnchor="end">{todayLabel}</text>}
      </svg>
    </div>
  )
}

const dateAt = (today: string, d: number) => {
  const x = new Date(`${today}T12:00`); x.setDate(x.getDate() + d)
  return localDate(x)
}
