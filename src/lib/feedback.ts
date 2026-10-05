/**
 * Small synthesised sounds and haptics. No audio files: a couple of oscillators with short
 * envelopes. Preferences are pushed in from settings by the app shell.
 */
export type Cue = 'log' | 'level' | 'quest' | 'achievement' | 'check'

const prefs = { sounds: true, haptics: true }

export function setFeedbackPrefs(next: { sounds: boolean; haptics: boolean }) {
  Object.assign(prefs, next)
}

let ctx: AudioContext | null = null

function audio(): AudioContext | null {
  if (typeof window === 'undefined' || !('AudioContext' in window)) return null
  ctx ??= new AudioContext()
  if (ctx.state === 'suspended') void ctx.resume()
  return ctx
}

/** Each cue is a few notes: [frequency Hz, start s, length s]. */
const NOTES: Record<Cue, [number, number, number][]> = {
  check: [[660, 0, 0.08]],
  log: [
    [523.25, 0, 0.09],
    [783.99, 0.07, 0.14],
  ],
  quest: [
    [587.33, 0, 0.09],
    [739.99, 0.08, 0.09],
    [880, 0.16, 0.2],
  ],
  achievement: [
    [659.25, 0, 0.1],
    [987.77, 0.1, 0.28],
  ],
  level: [
    [523.25, 0, 0.12],
    [659.25, 0.11, 0.12],
    [783.99, 0.22, 0.12],
    [1046.5, 0.33, 0.4],
  ],
}

const VIBRATE: Record<Cue, number | number[]> = {
  check: 10,
  log: 15,
  quest: [15, 40, 15],
  achievement: [20, 50, 20],
  level: [30, 60, 30, 60, 50],
}

export function cue(kind: Cue) {
  if (prefs.haptics && 'vibrate' in navigator) navigator.vibrate(VIBRATE[kind])
  if (!prefs.sounds) return
  const a = audio()
  if (!a) return
  const t0 = a.currentTime + 0.01
  for (const [freq, start, len] of NOTES[kind]) {
    const osc = a.createOscillator()
    const gain = a.createGain()
    osc.type = 'triangle'
    osc.frequency.value = freq
    gain.gain.setValueAtTime(0, t0 + start)
    gain.gain.linearRampToValueAtTime(0.08, t0 + start + 0.012)
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + start + len)
    osc.connect(gain).connect(a.destination)
    osc.start(t0 + start)
    osc.stop(t0 + start + len + 0.02)
  }
}
