import { useEffect } from 'react'

/**
 * When the view changes, move focus to its heading so screen readers announce
 * the new screen instead of staying on a button that no longer exists.
 * Skips the very first render so opening the app doesn't jump.
 */
let firstRender = true
export function useFocusHeading(deps: unknown[]): void {
  useEffect(() => {
    if (firstRender) { firstRender = false; return }
    const el = document.querySelector<HTMLElement>('[data-autofocus]') ?? document.querySelector<HTMLElement>('main h1')
    if (!el) return
    if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '-1')
    el.focus({ preventScroll: true })
  }, deps) // eslint-disable-line react-hooks/exhaustive-deps
}
