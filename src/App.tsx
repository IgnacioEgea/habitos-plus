import { useState } from 'react'
import { finishSession, startSession } from './db/db'
import type { RoutineDay, Session } from './types'
import { Today } from './screens/Today'
import { Workout } from './screens/Workout'
import { Summary } from './screens/Summary'
import { Settings } from './screens/Settings'

type Screen =
  | { name: 'today' }
  | { name: 'workout'; session: Session; day: RoutineDay }
  | { name: 'summary'; sessionId: string }
  | { name: 'settings' }

export default function App() {
  const [screen, setScreen] = useState<Screen>({ name: 'today' })
  const go = (s: Screen) => { setScreen(s); window.scrollTo(0, 0) }

  switch (screen.name) {
    case 'today':
      return (
        <Today
          onSettings={() => go({ name: 'settings' })}
          onStart={async (day) => go({ name: 'workout', session: await startSession(day.id), day })}
        />
      )
    case 'workout':
      return (
        <Workout
          key={screen.session.id}
          session={screen.session}
          day={screen.day}
          onFinish={async () => {
            await finishSession(screen.session.id)
            go({ name: 'summary', sessionId: screen.session.id })
          }}
        />
      )
    case 'summary':
      return <Summary sessionId={screen.sessionId} onHome={() => go({ name: 'today' })} />
    case 'settings':
      return <Settings onBack={() => go({ name: 'today' })} />
  }
}
