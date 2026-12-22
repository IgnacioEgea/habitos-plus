import { useRef, useState } from 'react'
import { browserSaysNo, setUsageEnabled, track, usageEnabled } from '../lib/usage'
import { useTranslation } from 'react-i18next'
import { exportAll, importAll, isDemoMode, saveProfile } from '../db/db'
import { ModeChoice } from '../components/ModeChoice'
import { isCustom, usesRestTimer } from '../lib/routineMode'
import type { RoutineMode } from '../types'
import { enterDemo, exitDemo } from '../lib/demoMode'
import { LOCALES, currentLocale } from '../i18n'
import { localDate } from '../lib/dates'
import { fmt } from '../lib/format'
import { ageFrom, MAX_PROFILES } from '../db/profiles'
import { Avatar } from '../components/Avatar'
import type { PeopleApi } from '../App'
import type { Profile } from '../types'

interface Props {
  profile: Profile
  people?: PeopleApi
  onBack: () => void
  onProfile: () => void
  onEditRoutine: () => void
  onProfileChange: (p: Profile) => void
}

export function Settings({ profile, people, onBack, onProfile, onEditRoutine, onProfileChange }: Props) {
  const { t, i18n } = useTranslation()
  const [confirmDelete, setConfirmDelete] = useState(false)
  const age = ageFrom(profile.birthYear)
  const update = async (values: Partial<Profile>) => {
    const { id: _i, createdAt: _c, updatedAt: _u, ...rest } = profile
    void _i; void _c; void _u
    onProfileChange(await saveProfile({ ...rest, ...values }))
  }
  const chooseMode = (mode: RoutineMode) => {
    if (mode === (profile.mode ?? 'guided')) return
    track('mode', mode)
    // First time on an own routine: open the editor, starting from the guided one.
    if (mode === 'custom' && !profile.customRoutine?.length) return onEditRoutine()
    void update({ mode })
  }
  const timerOn = usesRestTimer(profile)
  const facts = [
    age !== undefined && t('about.ageValue', { count: age }),
    profile.heightCm && `${profile.heightCm} cm`,
    profile.weightKg && `${fmt(profile.weightKg)} kg`,
  ].filter(Boolean).join(' · ')
  const fileRef = useRef<HTMLInputElement>(null)
  const [msg, setMsg] = useState<string | null>(null)
  const [usageOn, setUsageOn] = useState(usageEnabled)

  const doExport = async () => {
    track('export')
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
      track('import')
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
        <div className="profile-row">
          <Avatar entry={{ name: profile.name ?? '' }} index={Math.max(0, people?.entries.findIndex((e) => e.id === people.activeId) ?? 0)} />
          <p className="grow">{profile.name}<span className="muted small" style={{ display: 'block', fontWeight: 500 }}>{facts}</span></p>
        </div>
        <button type="button" className="btn btn-secondary" onClick={onProfile}>{t('settings.editProfile')}</button>
      </section>

      <section className="card">
        <h2 className="card-title">{t('mode.settingsTitle')}</h2>
        <ModeChoice value={profile.mode ?? 'guided'} onChange={chooseMode} />
        {isCustom(profile) && <button type="button" className="btn btn-secondary" onClick={onEditRoutine}>✎ {t('today.editRoutine')}</button>}
        <button type="button" className="btn btn-ghost toggle-row" role="switch" aria-checked={timerOn} onClick={() => update({ restTimer: !timerOn })}>
          <span>{t('mode.timer')}<span className="muted small" style={{ display: 'block', fontWeight: 500 }}>{t('mode.timerHint')}</span></span>
          <span className={`switch ${timerOn ? 'is-on' : ''}`} aria-hidden />
        </button>
      </section>

      {people && (
        <section className="card">
          <h2 className="card-title">{t('profiles.title')}</h2>
          <p className="muted small">{t('profiles.hint', { max: MAX_PROFILES })}</p>
          <ul className="who-list" role="list">
            {people.entries.map((e, i) => (
              <li key={e.id} className="profile-row">
                <Avatar entry={e} index={i} small />
                <span className="grow">{e.name || t('profiles.unnamed')}{e.id === people.activeId && <span className="muted"> · {t('profiles.you')}</span>}</span>
              </li>
            ))}
          </ul>
          {people.entries.length > 1 && <button type="button" className="btn btn-ghost" onClick={people.onSwitch}>{t('profiles.switch')}</button>}
          {people.entries.length < MAX_PROFILES && <button type="button" className="btn btn-ghost" onClick={people.onAdd}>{t('profiles.add')}</button>}
          {!confirmDelete
            ? <button type="button" className="btn btn-ghost" onClick={() => setConfirmDelete(true)}>{t('profiles.delete', { name: profile.name })}</button>
            : (
              <div className="notice" role="alert">
                <p>{t('profiles.deleteConfirm', { name: profile.name })}</p>
                <div className="row-2" style={{ marginTop: 10 }}>
                  <button type="button" className="btn btn-ghost" onClick={() => setConfirmDelete(false)}>{t('profiles.keep')}</button>
                  <button type="button" className="btn btn-danger" onClick={people.onDelete}>{t('profiles.deleteYes')}</button>
                </div>
              </div>
            )}
        </section>
      )}

      <section className="card">
        <h2 className="card-title">{t('settings.language')}</h2>
        <div className="row-2">
          {LOCALES.map((l) => (
            <button key={l} type="button" aria-pressed={currentLocale() === l}
              className={`btn ${currentLocale() === l ? 'btn-secondary' : 'btn-ghost'}`} onClick={() => { track('lang', l); i18n.changeLanguage(l) }}>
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

      <section className="card">
        <h2 className="card-title">{t('usage.title')}</h2>
        <p className="muted small">{t('usage.hint')}</p>
        {browserSaysNo()
          ? <p className="notice">{t('usage.browserNo')}</p>
          : (
            <button type="button" className="btn btn-ghost toggle-row" role="switch" aria-checked={usageOn}
              onClick={() => { setUsageEnabled(!usageOn); setUsageOn(usageEnabled()) }}>
              <span>{t('usage.toggle')}</span>
              <span className={`switch ${usageOn ? 'is-on' : ''}`} aria-hidden />
            </button>
          )}
      </section>

      <section className="card">
        <h2 className="card-title">{t('demo.settingsTitle')}</h2>
        <p className="muted small">{t('demo.settingsHint')}</p>
        <button type="button" className="btn btn-ghost" onClick={enterDemo}>{isDemoMode() ? t('demo.reload') : t('demo.enter')}</button>
        {isDemoMode() && <button type="button" className="btn btn-ghost" onClick={exitDemo}>{t('demo.exit')}</button>}
      </section>

      <p className="disclaimer">{t('settings.disclaimer')}</p>
    </main>
  )
}
