import { useLayoutEffect, useRef, useState } from 'react'
import { compact, niceTicks } from '../lib/scale'

/** Track an element's width so SVG text renders at 1:1 instead of being scaled. */
export function useWidth<T extends HTMLElement>(): [React.RefObject<T | null>, number] {
  const ref = useRef<T>(null)
  const [w, setW] = useState(320)
  useLayoutEffect(() => {
    if (!ref.current) return
    const ro = new ResizeObserver(([e]) => setW(Math.round(e.contentRect.width)))
    ro.observe(ref.current)
    return () => ro.disconnect()
  }, [])
  return [ref, w]
}

/** Left/right arrows (and Home/End) move the selection, so charts work without touch. */
function arrowSelect(e: React.KeyboardEvent, selected: number, n: number, onSelect: (i: number) => void) {
  const next = e.key === 'ArrowLeft' ? selected - 1 : e.key === 'ArrowRight' ? selected + 1 : e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : null
  if (next === null) return
  e.preventDefault()
  onSelect(Math.max(0, Math.min(n - 1, next)))
}

const PAD = { top: 12, right: 8, bottom: 26, left: 40 }

interface ColumnProps {
  data: { label: string; value: number; muted?: boolean }[]
  selected: number
  onSelect: (i: number) => void
  height?: number
  ariaLabel: string
}

export function ColumnChart({ data, selected, onSelect, height = 180, ariaLabel }: ColumnProps) {
  const [ref, width] = useWidth<HTMLDivElement>()
  const ticks = niceTicks(0, Math.max(1, ...data.map((d) => d.value)))
  const top = ticks.at(-1)!
  const plotW = Math.max(0, width - PAD.left - PAD.right)
  const plotH = height - PAD.top - PAD.bottom
  const band = plotW / data.length
  const barW = Math.min(24, band * 0.6)
  const y = (v: number) => PAD.top + plotH * (1 - v / top)

  return (
    <div ref={ref} className="chart">
      <svg width={width} height={height} role="img" aria-label={ariaLabel} tabIndex={0}
        onKeyDown={(e) => arrowSelect(e, selected, data.length, onSelect)}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={PAD.left} x2={width - PAD.right} y1={y(t)} y2={y(t)} className="grid" />
            <text x={PAD.left - 8} y={y(t)} className="tick" textAnchor="end" dominantBaseline="middle">{compact(t)}</text>
          </g>
        ))}
        {data.map((d, i) => {
          const cx = PAD.left + band * i + band / 2
          const h = Math.max(0, plotH * (d.value / top))
          const x = cx - barW / 2
          const by = PAD.top + plotH - h
          const r = Math.min(4, h)
          return (
            <g key={i} className={`col ${i === selected ? 'is-sel' : ''}`} onPointerDown={() => onSelect(i)}>
              <rect x={cx - band / 2} y={PAD.top} width={band} height={plotH} fill="transparent" />
              {h > 0 && (
                <path className={d.muted ? 'bar bar-muted' : 'bar'}
                  d={`M${x},${by + h} V${by + r} Q${x},${by} ${x + r},${by} H${x + barW - r} Q${x + barW},${by} ${x + barW},${by + r} V${by + h} Z`} />
              )}
              <text x={cx} y={height - 8} className={`tick ${i === selected ? 'tick-sel' : ''}`} textAnchor="middle">{d.label}</text>
            </g>
          )
        })}
      </svg>
    </div>
  )
}

interface LineProps {
  data: { label: string; value: number; mark?: boolean }[]
  selected: number
  onSelect: (i: number) => void
  height?: number
  ariaLabel: string
  unit?: string
}

export function LineChart({ data, selected, onSelect, height = 180, ariaLabel }: LineProps) {
  const [ref, width] = useWidth<HTMLDivElement>()
  const vals = data.map((d) => d.value)
  const ticks = niceTicks(Math.min(...vals) * 0.97, Math.max(...vals) * 1.02)
  const lo = ticks[0], hi = ticks.at(-1)!
  const plotW = width - PAD.left - PAD.right - 8
  const plotH = height - PAD.top - PAD.bottom
  const x = (i: number) => PAD.left + 4 + (data.length === 1 ? plotW / 2 : (plotW * i) / (data.length - 1))
  const y = (v: number) => PAD.top + plotH * (1 - (v - lo) / (hi - lo))
  const line = data.map((d, i) => `${i ? 'L' : 'M'}${x(i)},${y(d.value)}`).join(' ')
  const area = `${line} L${x(data.length - 1)},${PAD.top + plotH} L${x(0)},${PAD.top + plotH} Z`

  // Pick the nearest point to the finger; drag to scrub.
  const pick = (e: React.PointerEvent<SVGSVGElement>) => {
    const px = e.clientX - e.currentTarget.getBoundingClientRect().left
    let best = 0
    for (let i = 1; i < data.length; i++) if (Math.abs(x(i) - px) < Math.abs(x(best) - px)) best = i
    onSelect(best)
  }
  // Only label first and last dates to avoid collisions.
  const labelIdx = data.length > 1 ? [0, data.length - 1] : [0]

  return (
    <div ref={ref} className="chart">
      <svg width={width} height={height} role="img" aria-label={ariaLabel} tabIndex={0}
        onKeyDown={(e) => arrowSelect(e, selected, data.length, onSelect)}
        onPointerDown={pick} onPointerMove={(e) => e.buttons && pick(e)} style={{ touchAction: 'pan-y' }}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={PAD.left} x2={width - PAD.right} y1={y(t)} y2={y(t)} className="grid" />
            <text x={PAD.left - 8} y={y(t)} className="tick" textAnchor="end" dominantBaseline="middle">{compact(t)}</text>
          </g>
        ))}
        <path d={area} className="area" />
        <path d={line} className="line" />
        <line x1={x(selected)} x2={x(selected)} y1={PAD.top} y2={PAD.top + plotH} className="crosshair" />
        {data.map((d, i) => d.mark && i !== selected && <circle key={i} cx={x(i)} cy={y(d.value)} r={3.5} className="dot-pr" />)}
        <circle cx={x(selected)} cy={y(data[selected].value)} r={5} className="dot" />
        {labelIdx.map((i) => (
          <text key={i} x={x(i)} y={height - 8} className="tick" textAnchor={i === 0 && data.length > 1 ? 'start' : 'end'}>{data[i].label}</text>
        ))}
      </svg>
    </div>
  )
}
