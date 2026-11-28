import { useEffect, useMemo, useState } from 'react'
import { finishSession, getProfile, isDemoMode, startSession } from './db/db'
import { exitDemo } from './lib/demoMode'
import { useTranslation } from 'react-i18next'
import { useFocusHeading } from './lib/useFocusHeading'
import { generateRoutine } from './lib/routine'
import type { Profile, RoutineDay, Session } from './types'
import { Today } from './screens/Today'
import { Workout } from './screens/Workout'
import { Summary } from './screens/Summary'
import { Settings } from './screens/Settings'
import { Onboarding } from './screens/Onboarding'
import { Library } from './screens/Library'
import { Dashboard } from './screens/Dashboard'
import { Insights } from './screens/Insights'

type Screen =
  | { name: 'today' }
  | { name: 'workout'; session: Session; day: RoutineDay }
  | { name: 'summary'; sessionId: string }
  | { name: 'settings' }
  | { name: 'profile' }
  | { name: 'library' }
  | { name: 'dashboard' }
  | { name: 'insights'; from: 'dashboard' | 'summary' | 'today' }

export default function App() {
  const { t } = useTranslation()
  const demo = isDemoMode()
  const view = <Screens />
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

function Screens() {
  const [profile, setProfile] = useState<Profile | null | undefined>(undefined)
  const [screen, setScreen] = useState<Screen>({ name: 'today' })
  const routine = useMemo(() => (profile ? generateRoutine(profile) : []), [profile])
  const go = (s: Screen) => { setScreen(s); window.scrollTo(0, 0) }

  useEffect(() => { getProfile().then((p) => setProfile(p ?? null)) }, [])
  useFocusHeading([screen, profile === null])

  if (profile === undefined) return <main className="screen" aria-busy />
  if (profile === null) return <Onboarding onDone={(p) => { setProfile(p); go({ name: 'today' }) }} />

  switch (screen.name) {
    case 'today':
      return (
        <Today
          routine={routine}
          onSettings={() => go({ name: 'settings' })}
          onLibrary={() => go({ name: 'library' })}
          onProgress={() => go({ name: 'dashboard' })}
          onStart={async (day) => go({ name: 'workout', session: await startSession(day.id), day })}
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
            go({ name: 'summary', sessionId: screen.session.id })
          }}
        />
      )
    case 'summary':
      return <Summary sessionId={screen.sessionId} routine={routine} onHome={() => go({ name: 'today' })} onInsights={() => go({ name: 'insights', from: 'today' })} />
    case 'settings':
      return <Settings onBack={() => go({ name: 'today' })} onProfile={() => go({ name: 'profile' })} />
    case 'profile':
      return (
        <Onboarding
          initial={profile}
          onCancel={() => go({ name: 'settings' })}
          onDone={(p) => { setProfile(p); go({ name: 'today' }) }}
        />
      )
    case 'dashboard':
      return <Dashboard profile={profile} onBack={() => go({ name: 'today' })} onInsights={() => go({ name: 'insights', from: 'dashboard' })} />
    case 'insights':
      return <Insights onBack={() => go({ name: screen.from === 'dashboard' ? 'dashboard' : 'today' })} />
    case 'library':
      return <Library profile={profile} onBack={() => go({ name: 'today' })} />
  }
}
