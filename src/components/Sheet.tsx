import { useEffect, useId, useRef } from 'react'
import { useTranslation } from 'react-i18next'

/**
 * Bottom sheet dialog: named by its title, focus moves in on open, Tab stays
 * inside, Escape or a tap outside closes it, and focus returns to the opener.
 */
export function Sheet({ title, children, onClose }: { title: React.ReactNode; children: React.ReactNode; onClose: () => void }) {
  const { t } = useTranslation()
  const id = useId()
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null
    const focusables = () => [...(ref.current?.querySelectorAll<HTMLElement>('button:not([disabled]), [href], input, [tabindex]:not([tabindex="-1"])') ?? [])]
    // Focus the first control after the close button, so typing can start at once.
    // On touch, a text box would pop the keyboard over the content, so stay on close.
    const els = focusables()
    const typing = els[1] instanceof HTMLInputElement && matchMedia('(pointer: coarse)').matches
    ;(typing ? els[0] : els[1] ?? els[0])?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); onClose() }
      if (e.key === 'Tab') {
        const els = focusables()
        if (!els.length) return
        const first = els[0], last = els[els.length - 1]
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus() }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus() }
      }
    }
    document.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('keydown', onKey); opener?.focus?.() }
  }, [onClose])

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div ref={ref} className="sheet" role="dialog" aria-modal="true" aria-labelledby={id} onClick={(e) => e.stopPropagation()}>
        <div className="sheet-head">
          <h2 id={id} className="h2">{title}</h2>
          <button type="button" className="icon-btn sheet-close" aria-label={t('nav.close')} onClick={onClose}>
            <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden><path d="M6 6l12 12M18 6 6 18" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" /></svg>
          </button>
        </div>
        <div className="sheet-body">{children}</div>
      </div>
    </div>
  )
}
