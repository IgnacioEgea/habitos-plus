import { registerSW } from 'virtual:pwa-register'

/**
 * Keep installed copies current: when a new version is deployed, the new
 * service worker takes over and the page reloads once, instead of showing the
 * old cached app until the next cold start. Also checks every hour and when
 * the app comes back to the foreground.
 */
export function keepFresh() {
  if (!('serviceWorker' in navigator)) return
  const update = registerSW({
    immediate: true,
    onRegisteredSW(_url, reg) {
      if (!reg) return
      const check = () => { if (navigator.onLine) void reg.update() }
      setInterval(check, 60 * 60 * 1000)
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') check() })
    },
  })
  void update
}
