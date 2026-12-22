import { useEffect, useMemo, useState } from 'react'
import { finishSession, finishedSessions, getProfile, isDemoMode, resetDbConnection, saveProfile, startSession } from './db/db'
import {
  activeProfile, addProfileEntry, bootstrapProfiles, listProfiles, pickedThisSession,
  removeProfileEntry, renameProfileEntry, setActiveProfile, type ProfileEntry,
} from './db/profiles'
import { WhoTrains } from './screens/WhoTrains'
import { exitDemo } from './lib/demoMode'
import { useTranslation } from 'react-i18next'
import { useFocusHeading } from './lib/useFocusHeading'
import { copyRoutine, isCustom, routineFor } from './lib/routineMode'
import { generateRoutine } from './lib/routine'
import { RoutineEditor } from './screens/RoutineEditor'
import type { Profile, RoutineDay, Session } from './types'
import { Today } from './screens/Today'
import { Workout } from './screens/Workout'
import { Summary } from './screens/Summary'
import { Settings } from './screens/Settings'
import { Onboarding } from './screens/Onboarding'
import { Library } from './screens/Library'
import { Dashboard } from './screens/Dashboard'
import { Insights } from './screens/Insights'
import { track } from './lib/usage'
import { AppShell, type Tab } from './components/AppShell'

type Screen =
  | { name: 'today' }
  | { name: 'workout'; session: Session; day: RoutineDay }
  | { name: 'summary'; sessionId: string }
  | { name: 'settings' }
  | { name: 'profile' }
  | { name: 'library' }
  | { name: 'editRoutine'; from: 'today' | 'settings' }
  | { name: 'dashboard' }
  | { name: 'insights'; from: 'dashboard' | 'summary' | 'today' }

export default function App() {
  const { t } = useTranslation()
  const demo = isDemoMode()
  const view = demo ? <Screens key="demo" /> : <People />
  return (
    <>
      {demo && (
        <div className="demo-banner" role="status">
          {t('demo.banner')}
          <button type="button" onClick={exitDemo}>{t('demo.exit')}</button>
        </div>
      )}
      {view}
    </>
  )
}

export interface PeopleApi {
  entries: ProfileEntry[]
  activeId: string
  onSwitch: () => void
  onAdd: () => void
  onDelete: () => Promise<void>
}

type PeopleMode = { name: 'app' } | { name: 'pick'; canGoBack: boolean } | { name: 'add'; from: 'app' | 'pick' }

/** Chooses whose database is open; everything below it works on one person. */
function People() {
  const [entries, setEntries] = useState<ProfileEntry[] | null>(null)
  const [activeId, setActiveId] = useState<string | undefined>()
  const [mode, setModeRaw] = useState<PeopleMode>({ name: 'app' })
  const setMode = (m: PeopleMode) => { setModeRaw(m); window.scrollTo(0, 0) }
  useFocusHeading([mode.name])

  const refresh = () => {
    const list = listProfiles()
    setEntries(list)
    setActiveId(activeProfile()?.id)
    return list
  }

  useEffect(() => {
    bootstrapProfiles().then(() => {
      const list = refresh()
      if (list.length > 1 && !pickedThisSession()) setModeRaw({ name: 'pick', canGoBack: false })
    })
  }, [])

  const switchTo = async (id: string) => {
    setActiveProfile(id)
    await resetDbConnection()
    refresh()
    setMode({ name: 'app' })
  }

  if (entries === null) return <main className="screen" aria-busy />

  if (entries.length === 0 || mode.name === 'add') {
    const cancel = mode.name === 'add' ? () => setMode(mode.from === 'pick' ? { name: 'pick', canGoBack: false } : { name: 'app' }) : undefined
    return (
      <Onboarding
        key={`new-${entries.length}`}
        hideDemo={entries.length > 0}
        onCancel={cancel}
        save={async (answers) => {
          track(entries.length ? 'profile_added' : 'onboarding_done')
          track('mode', answers.mode ?? 'guided')
          const entry = addProfileEntry(answers.name?.trim() ?? '')
          setActiveProfile(entry.id)
          await resetDbConnection()
          return saveProfile(answers)
        }}
        onDone={() => { refresh(); setMode({ name: 'app' }) }}
      />
    )
  }

  if (mode.name === 'pick') {
    return (
      <WhoTrains
        profiles={entries}
        activeId={activeId}
        onPick={switchTo}
        onAdd={() => setMode({ name: 'add', from: 'pick' })}
        onBack={mode.canGoBack ? () => setMode({ name: 'app' }) : undefined}
      />
    )
  }

  const api: PeopleApi = {
    entries,
    activeId: activeId ?? entries[0].id,
    onSwitch: () => setMode({ name: 'pick', canGoBack: true }),
    onAdd: () => setMode({ name: 'add', from: 'app' }),
    onDelete: async () => {
      await resetDbConnection()
      await removeProfileEntry(activeId ?? entries[0].id)
      const rest = refresh()
      if (rest.length === 1) await switchTo(rest[0].id)
      else if (rest.length > 1) setMode({ name: 'pick', canGoBack: false })
    },
  }
  return <Screens key={api.activeId} people={api} />
}

function Screens({ people }: { people?: PeopleApi }) {
  const { t } = useTranslation()
  const [profile, setProfile] = useState<Profile | null | undefined>(undefined)
  const [screen, setScreen] = useState<Screen>({ name: 'today' })
  const routine = useMemo(() => (profile ? routineFor(profile) : []), [profile])
  const go = (s: Screen) => { setScreen(s); window.scrollTo(0, 0) }

  useEffect(() => { getProfile().then((p) => setProfile(p ?? null)) }, [])
  useFocusHeading([screen, profile === null])
  useEffect(() => { if (profile) track('view', screen.name) }, [screen.name, profile?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  if (profile === undefined) return <main className="screen" aria-busy />
  const saved = (p: Profile) => {
    setProfile(p)
    if (people && p.name) renameProfileEntry(people.activeId, p.name)
    go({ name: 'today' })
  }
  if (profile === null) return <Onboarding onDone={saved} />
  // Profiles from before names existed: ask for the personal details once.
  if (!profile.name) return <Onboarding initial={profile} onDone={saved} />
  const multi = people && people.entries.length > 1 ? people : undefined

  const tabOf: Partial<Record<Screen['name'], Tab>> = { today: 'today', dashboard: 'progress', insights: 'progress', library: 'library', settings: 'settings' }
  const tab = tabOf[screen.name]
  const page = pageFor()
  if (!tab) return page
  const toTab = (k: Tab) => go({ name: k === 'progress' ? 'dashboard' : k })
  const me = { name: profile.name, index: Math.max(0, people?.entries.findIndex((e) => e.id === people.activeId) ?? 0) }
  return <AppShell tab={tab} onTab={toTab} me={me}>{page}</AppShell>

  function pageFor() {
  if (!profile) return null
  switch (screen.name) {
    case 'today':
      return (
        <Today
          routine={routine}
          name={profile.name}
          mode={profile.mode ?? 'guided'}
          daysPerWeek={profile.daysPerWeek}
          onEditRoutine={() => go({ name: 'editRoutine', from: 'today' })}
          onSwitchPerson={multi?.onSwitch}
          onStart={async (day) => { track('workout_start'); go({ name: 'workout', session: await startSession(day.id), day }) }}
        />
      )
    case 'workout':
      return (
        <Workout
          key={screen.session.id}
          session={screen.session}
          day={screen.day}
          profile={profile}
          onFinish={async () => {
            await finishSession(screen.session.id)
            track('workout_finish', (await finishedSessions()).length === 1 ? 'first' : undefined)
            go({ name: 'summary', sessionId: screen.session.id })
          }}
        />
      )
    case 'summary':
      return <Summary sessionId={screen.sessionId} routine={routine} onHome={() => go({ name: 'today' })} onInsights={() => go({ name: 'insights', from: 'today' })} />
    case 'settings':
      return (
        <Settings people={people} profile={profile} onProfile={() => go({ name: 'profile' })}
          onEditRoutine={() => go({ name: 'editRoutine', from: 'settings' })}
          onProfileChange={setProfile} />
      )
    case 'editRoutine': {
      const fromGuided = !isCustom(profile)
      const back = () => go({ name: screen.from })
      return (
        <RoutineEditor
          title={t('editor.title')}
          subtitle={fromGuided ? t('editor.subtitleFromGuided') : t('editor.subtitle')}
          initial={fromGuided ? copyRoutine(generateRoutine(profile)) : profile.customRoutine ?? []}
          initialCustom={profile.customExercises ?? []}
          backLabel={t('settings.back')}
          onBack={back}
          saveLabel={fromGuided ? t('editor.saveSwitch') : t('onboarding.save')}
          onSave={async (days, customExercises) => {
            const { id: _id, createdAt: _c, updatedAt: _u, ...rest } = profile
            void _id; void _c; void _u
            track('routine_saved')
            if (fromGuided) track('mode', 'custom')
            setProfile(await saveProfile({ ...rest, mode: 'custom', customRoutine: days, customExercises, daysPerWeek: Math.min(7, days.length) }))
            go({ name: 'today' })
          }}
        />
      )
    }
    case 'profile':
      return (
        <Onboarding
          initial={profile}
          onCancel={() => go({ name: 'settings' })}
          onDone={saved}
        />
      )
    case 'dashboard':
      return <Dashboard profile={profile} onInsights={() => go({ name: 'insights', from: 'dashboard' })} />
    case 'insights':
      return <Insights onBack={() => go({ name: screen.from === 'dashboard' ? 'dashboard' : 'today' })} />
    case 'library':
      return <Library profile={profile} />
  }
  }
}
