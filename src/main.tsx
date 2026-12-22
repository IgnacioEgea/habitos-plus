import { StrictMode, lazy, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/inter'
import '@fontsource-variable/bricolage-grotesque'
import './i18n'
import './index.css'
import App from './App.tsx'
import { keepFresh } from './pwa'

keepFresh()
import { currentLocale } from './i18n'
import { isDemoMode } from './db/db'
import { trackOpen } from './lib/usage'

// The owner's private usage panel lives at /#kpis and loads as its own chunk.
const StatsPanel = lazy(() => import('./stats/StatsPanel'))
const isPanel = () => location.hash === '#kpis'
window.addEventListener('hashchange', (e) => {
  if (isPanel() !== new URL(e.oldURL).hash.startsWith('#kpis')) location.reload()
})
if (!isPanel()) trackOpen(currentLocale(), isDemoMode())

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {isPanel() ? <Suspense fallback={null}><StatsPanel /></Suspense> : <App />}
  </StrictMode>,
)
