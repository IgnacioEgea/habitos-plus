import { useEffect } from 'react'

/** Keep the screen on while training, so nobody has to unlock the phone between sets. */
export function useWakeLock(): void {
  useEffect(() => {
    let lock: WakeLockSentinel | undefined
    let gone = false
    const ask = async () => {
      if (document.visibilityState !== 'visible') return
      try {
        const l = await navigator.wakeLock?.request('screen')
        if (gone) void l?.release()
        else lock = l
      } catch { /* low battery or unsupported */ }
    }
    void ask()
    document.addEventListener('visibilitychange', ask)
    return () => { gone = true; document.removeEventListener('visibilitychange', ask); void lock?.release() }
  }, [])
}

const SOUND = 'habitos-rest-sound'
export function restSoundOn(): boolean {
  try { return localStorage.getItem(SOUND) !== '0' } catch { return true }
}
export function setRestSound(on: boolean): void {
  try { localStorage.setItem(SOUND, on ? '1' : '0') } catch { /* private mode */ }
}

let audio: AudioContext | undefined
/** Browsers only allow sound after a tap, so call this from the button that starts the rest. */
export function unlockSound(): void {
  try { audio ??= new AudioContext(); if (audio.state === 'suspended') void audio.resume() } catch { /* no audio */ }
}

/** Two short beeps when the rest is over. */
export function beep(): void {
  if (!audio || !restSoundOn()) return
  for (const at of [0, 0.22]) {
    const osc = audio.createOscillator(), gain = audio.createGain()
    const t = audio.currentTime + at
    osc.frequency.value = 880
    gain.gain.setValueAtTime(0.0001, t)
    gain.gain.exponentialRampToValueAtTime(0.25, t + 0.02)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.16)
    osc.connect(gain).connect(audio.destination)
    osc.start(t); osc.stop(t + 0.18)
  }
}
