export const sounds = { off: '关闭', white: '白噪音', brown: '棕噪音', rain: '细雨', sea: '海浪' }
export type Sound = keyof typeof sounds
export type Mix = { sound: Sound; volume: number }
export const mixKey = 'daybreak.ambience.v1'
const quiet: Mix = { sound: 'off', volume: 30 }

export function loadMix(): Mix {
  try {
    const value = JSON.parse(localStorage.getItem(mixKey) || 'null')
    if (typeof value?.sound === 'string' && Object.hasOwn(sounds, value.sound) &&
      Number.isInteger(value.volume) && value.volume >= 0 && value.volume <= 100) {
      return { sound: value.sound, volume: value.volume }
    }
  } catch { /* This device may not allow preferences. */ }
  return quiet
}

// A short buffer of uncorrelated samples has no tonal seam. All filters and
// slow envelopes run continuously on the audio thread, across buffer loops.
function noise(ctx: BaseAudioContext) {
  const buffer = ctx.createBuffer(2, Math.round(ctx.sampleRate * 6.7), ctx.sampleRate)
  for (let i = 0; i < buffer.numberOfChannels; i++) {
    const samples = buffer.getChannelData(i)
    for (let j = 0; j < samples.length; j++) samples[j] = Math.random() * 2 - 1
  }
  return buffer
}

export function soundBed(ctx: BaseAudioContext, sound: Exclude<Sound, 'off'>, buffer = noise(ctx)) {
  const source = ctx.createBufferSource()
  source.buffer = buffer
  source.loop = true
  const output = ctx.createGain()
  output.gain.value = 0
  output.connect(ctx.destination)
  const nodes: AudioScheduledSourceNode[] = [source]

  function band(type: BiquadFilterType, hz: number, level: number) {
    const filter = ctx.createBiquadFilter()
    filter.type = type
    filter.frequency.value = hz
    filter.Q.value = .62
    const gain = ctx.createGain()
    gain.gain.value = level
    source.connect(filter).connect(gain).connect(output)
    return gain.gain
  }
  function swell(target: AudioParam, period: number, depth: number) {
    const lfo = ctx.createOscillator()
    lfo.frequency.value = 1 / period
    const gain = ctx.createGain()
    gain.gain.value = depth
    lfo.connect(gain).connect(target)
    nodes.push(lfo)
  }

  if (sound === 'white') source.connect(output)
  if (sound === 'brown') {
    // A leaky integrator bounds the low end. Normalize for different devices.
    const pole = Math.exp(-2 * Math.PI * 48 / ctx.sampleRate)
    source.connect(ctx.createIIRFilter([Math.sqrt(1 - pole * pole) * 1.45], [1, -pole])).connect(output)
  }
  if (sound === 'sea') {
    const surf = band('bandpass', 640, 2.3)
    swell(surf, 9.4, 1.35)
    swell(surf, 13.7, .58)
    const foam = band('bandpass', 2600, .48)
    swell(foam, 9.4, .38)
    swell(band('lowpass', 210, 3.6), 7.3, 1.5)
  }
  if (sound === 'rain') {
    swell(band('bandpass', 3100, .81), 17, .11)
    band('lowpass', 840, 2.15)
    // Short, irregular impacts above a constant distant wash.
    const drops = ctx.createBufferSource()
    const taps = ctx.createBuffer(2, Math.round(ctx.sampleRate * 9.1), ctx.sampleRate)
    for (let c = 0; c < 2; c++) {
      const samples = taps.getChannelData(c)
      for (let k = 0; k < 680; k++) {
        const start = Math.floor(Math.random() * samples.length)
        const length = Math.ceil(ctx.sampleRate * (.006 + .025 * Math.random()))
        const strength = .1 + Math.random() ** 3 * .85
        for (let j = 0; j < length; j++) {
          samples[(start + j) % samples.length] += (Math.random() * 2 - 1) * strength * (1 - j / length) ** 3
        }
      }
    }
    drops.buffer = taps
    drops.loop = true
    const surface = ctx.createBiquadFilter()
    surface.type = 'bandpass'
    surface.frequency.value = 4600
    drops.connect(surface).connect(output)
    nodes.push(drops)
  }
  for (const node of nodes) node.start()
  return {
    sound,
    volume(percent: number) {
      output.gain.setTargetAtTime(.17 * (percent / 100) ** 1.4, ctx.currentTime, .027)
    },
    stop() {
      output.gain.setTargetAtTime(0, ctx.currentTime, .025)
      source.onended = () => output.disconnect()
      for (const node of nodes) node.stop(ctx.currentTime + .16)
    },
  }
}

// The bell uses a separate player. Only the main window owns this audio graph.
export class Ambience {
  private context?: AudioContext
  private buffer?: AudioBuffer
  private bed?: ReturnType<typeof soundBed>
  private closing?: number

  prepare(blocked: () => void) {
    window.clearTimeout(this.closing)
    const ctx = this.context ??= new AudioContext()
    const failed = () => { if (this.context === ctx && ctx.state !== 'running') blocked() }
    // Some WebViews leave resume pending when audio is blocked.
    const check = window.setTimeout(failed, 1800)
    void ctx.resume().catch(failed).finally(() => window.clearTimeout(check))
    // A failed or interrupted timer write may never request playback.
    if (!this.bed) this.closing = window.setTimeout(() => this.dispose(), 5000)
  }

  play({ sound, volume }: Mix) {
    if (!this.context) throw new Error('Audio is not active')
    if (sound === 'off') return
    window.clearTimeout(this.closing)
    if (this.bed?.sound !== sound) {
      this.bed?.stop()
      this.buffer ??= noise(this.context)
      this.bed = soundBed(this.context, sound, this.buffer)
    }
    this.bed.volume(volume)
  }

  stop() {
    if (!this.context) return
    this.bed?.stop()
    this.bed = undefined
    window.clearTimeout(this.closing)
    this.closing = window.setTimeout(() => this.dispose(), 220)
  }

  dispose() {
    window.clearTimeout(this.closing)
    void this.context?.close().catch(() => {})
    this.context = undefined
    this.bed = undefined
    this.buffer = undefined
  }
}
