import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { HelpTip } from '../components/HelpTip'

interface Props {
  seconds: number
  nextLabel: string
  onDone: () => void
}

/** Counts down from a fixed end time so it stays correct if the tab is backgrounded. */
export function Rest({ seconds, nextLabel, onDone }: Props) {
  const { t } = useTranslation()
  const [startAt] = useState(() => Date.now())
  const [endAt, setEndAt] = useState(() => startAt + seconds * 1000)
  const [now, setNow] = useState(Date.now())
  const fired = useRef(false)
  const left = Math.max(0, Math.ceil((endAt - now) / 1000))

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 250)
    return () => clearInterval(id)
  }, [])

  useEffect(() => {
    if (left === 0 && !fired.current) {
      fired.current = true
      navigator.vibrate?.([200, 100, 200])
      onDone()
    }
  }, [left, onDone])

  const pct = Math.min(1, (endAt - now) / (endAt - startAt))
  const mm = Math.floor(left / 60)
  const ss = String(left % 60).padStart(2, '0')
  const r = 120
  const c = 2 * Math.PI * r

  return (
    <div className="rest" role="timer" aria-live="off">
      <div className="with-help"><h1 className="eyebrow" tabIndex={-1} data-autofocus>{t('rest.title')}</h1><HelpTip term="rest" /></div>
      <div className="ring">
        <svg viewBox="0 0 280 280" aria-hidden>
          <circle cx="140" cy="140" r={r} className="ring-track" />
          <circle cx="140" cy="140" r={r} className="ring-fill" strokeDasharray={c} strokeDashoffset={c * (1 - pct)} />
        </svg>
        <span className="ring-time tabular" aria-label={t('rest.remaining', { mm, ss })}>{mm}:{ss}</span>
      </div>
      <p className="muted">{nextLabel}</p>
      <div className="thumb-zone row-2">
        <button type="button" className="btn btn-ghost" onClick={() => setEndAt((e) => e + 15000)}>{t('rest.add15')}</button>
        <button type="button" className="btn btn-primary" onClick={() => { fired.current = true; onDone() }}>{t('rest.skip')}</button>
      </div>
    </div>
  )
}
