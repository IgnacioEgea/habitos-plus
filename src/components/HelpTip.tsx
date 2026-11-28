import { useCallback, useState } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { Sheet } from './Sheet'

export type Term = 'set' | 'rep' | 'range' | 'rest' | 'weight' | 'progression' | 'volume' | 'oneRm' | 'record' | 'streak' | 'checkin' | 'ci'

/**
 * A small "?" next to a term that opens a plain-language explanation with an
 * example. The visible circle is small but the tap area is 44 × 44 px.
 */
export function HelpTip({ term }: { term: Term }) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const close = useCallback(() => setOpen(false), [])
  const title = t(`glossary.terms.${term}.title`)
  return (
    <>
      <button type="button" className="help-tip" aria-label={`${t('glossary.help')} ${title}`} onClick={(e) => { e.stopPropagation(); setOpen(true) }}>
        <span aria-hidden>?</span>
      </button>
      {open && createPortal(
        <Sheet title={title} onClose={close}>
          <p className="help-body">{t(`glossary.terms.${term}.body`)}</p>
          <p className="help-example"><strong>{t('glossary.example')}:</strong> {t(`glossary.terms.${term}.example`)}</p>
          <button type="button" className="btn btn-primary" onClick={close}>{t('glossary.close')}</button>
        </Sheet>,
        document.body,
      )}
    </>
  )
}
