// Sound effects made with WebAudio, so the package ships no recordings.

/** [kind, from Hz, to Hz, seconds, volume, seconds to wait]. `air` is filtered noise, `bell` rings, the others are waves that slide. */
type Note = [kind: 'sine' | 'triangle' | 'square' | 'sawtooth' | 'air' | 'bell', from: number, to: number, length: number, volume: number, wait?: number]

const chord = (notes: number[], step: number, length: number, volume: number): Note[] => notes.map((hz, i) => ['bell', hz, hz, length, volume, i * step])

/** One entry for every `cue` in engine.js. */
export const cues: Record<string, Note[]> = {
  // Blue
  stride: [['air', 500, 1100, 0.16, 0.1]],
  'beam-in': [...chord([784, 988, 1319, 1568], 0.06, 0.5, 0.12), ['air', 600, 3500, 0.5, 0.1]],
  'beam-out': [...chord([1568, 1319, 988, 784], 0.06, 0.5, 0.1), ['air', 3500, 600, 0.5, 0.1]],
  cool: chord([1760, 2217], 0.09, 0.6, 0.06),
  // Pink
  hop: [['sine', 260, 420, 0.1, 0.07]],
  'meow-in': [['triangle', 620, 980, 0.12, 0.2], ['triangle', 980, 560, 0.26, 0.2, 0.12]],
  'meow-out': [['triangle', 560, 860, 0.18, 0.18], ['triangle', 860, 430, 0.36, 0.18, 0.18]],
  mew: [['triangle', 760, 1040, 0.08, 0.1], ['triangle', 1040, 720, 0.16, 0.1, 0.08]],
  // Astronaut
  'portal-in': [['sawtooth', 90, 620, 0.8, 0.07], ['air', 300, 2600, 0.8, 0.18], ['sine', 900, 120, 0.7, 0.14, 0.85]],
  'portal-out': [['sawtooth', 70, 500, 0.8, 0.07], ['air', 300, 2200, 0.8, 0.18], ['sine', 760, 100, 0.7, 0.14, 0.85]],
  moon: [['sine', 180, 330, 1, 0.09], ['air', 300, 700, 1, 0.05]],
  // Green
  leap: [['square', 240, 960, 0.28, 0.07]],
  umbrella: [['air', 400, 1500, 0.2, 0.25], ['sine', 300, 180, 0.1, 0.18]],
  fold: [['air', 1500, 400, 0.2, 0.18]],
  sparkle: chord([1319, 1760, 2093], 0.05, 0.4, 0.09),
  sink: [['air', 900, 300, 2.2, 0.09]],
  sail: [['air', 350, 800, 0.4, 0.14], ['bell', 520, 520, 0.18, 0.1]],
  // Black
  smoke: [['air', 1400, 250, 0.45, 0.3], ['sine', 160, 60, 0.2, 0.25]],
  steel: [['bell', 2637, 2637, 0.5, 0.08], ['air', 3000, 6000, 0.18, 0.12]],
  throw: [['air', 2200, 4600, 0.12, 0.12]],
  whirl: [['air', 700, 2000, 0.3, 0.13], ['air', 700, 2000, 0.3, 0.1, 0.25]],
  // Purple
  dash: [['sine', 320, 1250, 0.3, 0.13], ['air', 600, 2600, 0.35, 0.14]],
  flutter: [['air', 900, 2200, 0.6, 0.12], ...chord([988, 1319], 0.12, 0.4, 0.08)],
  flap: [['air', 500, 1000, 0.12, 0.07]],
  // Orange
  crack: [['air', 3200, 900, 0.05, 0.24]],
  pop: [['sine', 220, 760, 0.09, 0.35]],
  clack: [['bell', 640, 640, 0.12, 0.25]],
  tok: [['bell', 780, 780, 0.07, 0.09]],
  tik: [['bell', 1080, 1080, 0.06, 0.07]],
  zip: [['sine', 420, 1500, 0.18, 0.12]],
  merge: chord([523, 659, 784, 1047], 0.07, 0.5, 0.12),
  // Mikan
  plop: [['sine', 180, 520, 0.12, 0.28]],
  bob: [['sine', 320, 460, 0.07, 0.07]],
  toss: [['sine', 700, 1700, 0.5, 0.09]],
  header: [['triangle', 160, 420, 0.16, 0.28], ['triangle', 420, 200, 0.25, 0.16, 0.16]],
  // Gold
  charge: [['sawtooth', 110, 880, 1.9, 0.05], ['air', 300, 3000, 1.9, 0.12]],
  gold: chord([523, 659, 784, 1047, 1319], 0.09, 1.1, 0.15),
  ting: [['bell', 2093, 2093, 0.4, 0.03]],
  shimmer: chord([1568, 1976, 2349], 0.06, 0.4, 0.05),
  shed: chord([2349, 1976, 1568, 1175], 0.08, 0.5, 0.08),
  // Ghost
  haunt: [['sine', 240, 470, 1.4, 0.1], ['sine', 247, 484, 1.4, 0.08], ['air', 300, 900, 1.4, 0.08]],
  possess: chord([1175, 1397, 1661], 0.05, 0.8, 0.1),
  float: [['sine', 262, 262, 7, 0.035], ['sine', 311, 311, 7, 0.03], ['sine', 392, 392, 7, 0.025]],
  leave: [['sine', 470, 1250, 1.2, 0.09], ['air', 700, 3000, 1.2, 0.07]],
}

/** The first six pokes knock higher and higher, the seventh is a drum. */
const poke = (count: number): Note[] => (count === 7 ? [['sine', 130, 48, 0.6, 0.6], ['air', 300, 120, 0.12, 0.25]] : [['bell', 392 * 2 ** ((count - 1) / 12), 392, 0.13, 0.3]])

export function createSound() {
  let ctx: AudioContext | undefined, out: GainNode, noise: AudioBuffer, idle: ReturnType<typeof setTimeout>
  const playing = new Set<AudioScheduledSourceNode>()

  function wake() {
    // Browsers refuse sound before the first press, and log a warning when it is tried.
    if (typeof AudioContext === 'undefined' || document.hidden || navigator.userActivation?.hasBeenActive === false) return
    if (!ctx) {
      ctx = new AudioContext()
      out = ctx.createGain()
      out.connect(ctx.createDynamicsCompressor()).connect(ctx.destination)
      noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
      const data = noise.getChannelData(0)
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
    }
    if (ctx.state !== 'running') void ctx.resume().catch(() => {})
    // Asleep when nothing has played for a while, to save battery.
    clearTimeout(idle)
    idle = setTimeout(() => void ctx?.suspend().catch(() => {}), 20000)
    return ctx
  }

  function ring(notes: Note[], volume: number) {
    const ctx = wake()
    if (!ctx) return
    out.gain.cancelScheduledValues(0)
    out.gain.value = Math.min(1, Math.max(0, volume))
    for (const [kind, from, to, length, loud, wait = 0] of notes) {
      const start = ctx.currentTime + wait, end = start + length, gain = ctx.createGain()
      // A bell is struck and fades; the rest swells for a moment, so nothing clicks.
      const attack = kind === 'bell' ? 0.004 : Math.min(0.08, length * 0.25)
      gain.gain.setValueAtTime(0.0001, start)
      gain.gain.exponentialRampToValueAtTime(loud, start + attack)
      gain.gain.exponentialRampToValueAtTime(0.0001, end)
      gain.connect(out)
      const slide = (hz: AudioParam) => {
        hz.setValueAtTime(from, start)
        hz.exponentialRampToValueAtTime(to, end)
      }
      let source: AudioScheduledSourceNode
      if (kind === 'air') {
        const filter = ctx.createBiquadFilter(), buffer = ctx.createBufferSource()
        filter.type = 'bandpass'
        slide(filter.frequency)
        buffer.buffer = noise
        buffer.loop = true
        buffer.connect(filter).connect(gain)
        source = buffer
      } else {
        const wave = ctx.createOscillator()
        wave.type = kind === 'bell' ? 'sine' : kind
        slide(wave.frequency)
        wave.connect(gain)
        source = wave
      }
      source.start(start)
      source.stop(end)
      playing.add(source)
      source.onended = () => playing.delete(source)
    }
  }
  return {
    wake: () => void wake(),
    cue: (name: string, volume: number) => ring(cues[name] ?? [], volume),
    poke: (count: number, volume: number) => ring(poke(count), volume),
    /** Fades out whatever still plays, and stops it, or the next sound would bring it back. */
    hush() {
      if (!ctx) return
      out.gain.setTargetAtTime(0, ctx.currentTime, 0.03)
      for (const source of playing) source.stop(ctx.currentTime + 0.15)
      playing.clear()
    },
    close() {
      clearTimeout(idle)
      void ctx?.close().catch(() => {})
      ctx = undefined
    },
  }
}
