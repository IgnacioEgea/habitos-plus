import { useLayoutEffect, useRef, useState } from 'react'
import { niceTicks } from '../lib/scale'

export interface ForestRow { id: string; diff: number; low: number; high: number; strong: boolean }

/**
 * One shared % axis for every habit, so effects are comparable at a glance.
 * Dot = estimate, line = 95 % interval, vertical line = no difference.
 */
export function ForestPlot({ rows, ariaLabel, domain, rowHeight = 28 }: { rows: ForestRow[]; ariaLabel: string; domain?: [number, number]; rowHeight?: number }) {
  const ref = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(320)
  useLayoutEffect(() => {
    if (!ref.current) return
    const ro = new ResizeObserver(([e]) => setWidth(Math.round(e.contentRect.width)))
    ro.observe(ref.current)
    return () => ro.disconnect()
  }, [])
  const lo = domain?.[0] ?? Math.min(0, ...rows.map((r) => r.low * 100))
  const hi = domain?.[1] ?? Math.max(0, ...rows.map((r) => r.high * 100))
  const ticks = niceTicks(lo, hi, 4)
  const pad = 12
  const x = (v: number) => pad + ((v - ticks[0]) / (ticks.at(-1)! - ticks[0])) * (width - 2 * pad)
  const h = rows.length * rowHeight + 24

  return (
    <div ref={ref} className="chart">
      <svg width={width} height={h} role="img" aria-label={ariaLabel}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={x(t)} x2={x(t)} y1={0} y2={h - 20} className={t === 0 ? 'zero' : 'grid'} />
            <text x={x(t)} y={h - 4} className="tick" textAnchor="middle">{t > 0 ? `+${t}` : t} %</text>
          </g>
        ))}
        {rows.map((r, i) => {
          const cy = i * rowHeight + rowHeight / 2
          return (
            <g key={r.id} className={r.strong ? 'fp-strong' : 'fp-weak'}>
              <line x1={x(r.low * 100)} x2={x(r.high * 100)} y1={cy} y2={cy} className="fp-ci" />
              <circle cx={x(r.diff * 100)} cy={cy} r={5} className="fp-dot" />
            </g>
          )
        })}
      </svg>
    </div>
  )
}
