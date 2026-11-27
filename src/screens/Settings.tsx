import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { exportAll, importAll } from '../db/db'
import { LOCALES, currentLocale } from '../i18n'
import { localDate } from '../lib/dates'

export function Settings({ onBack, onProfile }: { onBack: () => void; onProfile: () => void }) {
  const { t, i18n } = useTranslation()
  const fileRef = useRef<HTMLInputElement>(null)
  const [msg, setMsg] = useState<string | null>(null)

  const doExport = async () => {
    const data = await exportAll()
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `habitos-plus-${localDate()}.json`
    a.click()
    URL.revokeObjectURL(a.href)
  }

  const doImport = async (file: File) => {
    try {
      const r = await importAll(JSON.parse(await file.text()))
      setMsg(t('settings.imported', { ...r }))
    } catch (e) {
      setMsg(e instanceof Error && e.message === 'newer-version' ? t('settings.importNewer') : t('settings.importError'))
    }
  }

  return (
    <main className="screen">
      <header className="topbar">
        <button type="button" className="btn btn-ghost btn-sm" onClick={onBack}>← {t('settings.back')}</button>
        <h1 className="h2">{t('settings.title')}</h1>
        <span />
      </header>

      <section className="card">
        <h2 className="card-title">{t('settings.profile')}</h2>
        <button type="button" className="btn btn-secondary" onClick={onProfile}>{t('settings.editProfile')}</button>
      </section>

      <section className="card">
        <h2 className="card-title">{t('settings.language')}</h2>
        <div className="row-2">
          {LOCALES.map((l) => (
            <button key={l} type="button" aria-pressed={currentLocale() === l}
              className={`btn ${currentLocale() === l ? 'btn-secondary' : 'btn-ghost'}`} onClick={() => i18n.changeLanguage(l)}>
              {l === 'es' ? 'Español' : 'English'}
            </button>
          ))}
        </div>
      </section>

      <section className="card">
        <h2 className="card-title">{t('settings.data')}</h2>
        <p className="muted small">{t('settings.dataHint')}</p>
        <button type="button" className="btn btn-secondary" onClick={doExport}>{t('settings.export')}</button>
        <button type="button" className="btn btn-ghost" onClick={() => fileRef.current?.click()}>{t('settings.import')}</button>
        <input ref={fileRef} type="file" accept="application/json,.json" hidden
          onChange={(e) => { const f = e.target.files?.[0]; if (f) doImport(f); e.target.value = '' }} />
        {msg && <p className="notice" role="status">{msg}</p>}
      </section>

      <p className="disclaimer">{t('settings.disclaimer')}</p>
    </main>
  )
}
