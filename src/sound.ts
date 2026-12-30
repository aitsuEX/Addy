// Plucked strings (Karplus-Strong): a burst of noise, fed round a loop as long as one wave and softened each time.
const NOTES = [82.41, 110, 146.83, 196, 246.94, 329.63]
let ctx: AudioContext | null = null, out: GainNode, strings: AudioBuffer[] = [], on = false

export function pluckSamples(freq: number, rate: number, seconds = 2.6) {
  const n = Math.round(rate / freq), a = new Float32Array(Math.round(rate * seconds))
  for (let i = 0; i < n; i++) a[i] = Math.random() * 2 - 1
  for (let i = n; i < a.length; i++) a[i] = 0.4985 * (a[i - n] + (i > n ? a[i - n - 1] : 0))
  return a
}

/** Only ever called from a click, so nothing plays by itself. */
export async function setSound(want: boolean) {
  on = want
  if (!on) { await ctx?.suspend(); return }
  if (!ctx) {
    ctx = new AudioContext(); out = ctx.createGain(); out.gain.value = 0.35; out.connect(ctx.destination)
    strings = NOTES.map(f => { const s = pluckSamples(f, ctx!.sampleRate), b = ctx!.createBuffer(1, s.length, ctx!.sampleRate); b.getChannelData(0).set(s); return b })
  }
  await ctx.resume()
}

export function play(i: number, loud = 1) {
  if (!on || !ctx) return
  const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = strings[i]; g.gain.value = loud
  s.connect(g).connect(out); s.start()
}
