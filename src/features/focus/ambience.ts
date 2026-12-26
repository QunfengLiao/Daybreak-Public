import rain from '../../assets/ambience/rain.mp3'
import sea from '../../assets/ambience/sea.mp3'
import birds from '../../assets/ambience/birds.mp3'
import fire from '../../assets/ambience/fire.mp3'

export const sounds = { off: '关闭', rain: '细雨', sea: '海浪', birds: '鸟鸣', fire: '炉火' }
export type Sound = keyof typeof sounds
type Recording = Exclude<Sound, 'off'>
const files = { rain, sea, birds, fire } satisfies Record<Recording, string>
export type Mix = { sound: Sound; volume: number }
export const mixKey = 'daybreak.ambience.v1'
const quiet: Mix = { sound: 'off', volume: 30 }

export function loadMix(): Mix {
  try {
    const value = JSON.parse(localStorage.getItem(mixKey) || 'null')
    if (Number.isInteger(value?.volume) && value.volume >= 0 && value.volume <= 100) {
      // Retired synthetic tracks must not silently opt people into a new sound.
      if (value.sound === 'white' || value.sound === 'brown') return { sound: 'off', volume: value.volume }
      if (typeof value.sound === 'string' && Object.hasOwn(sounds, value.sound))
        return { sound: value.sound, volume: value.volume }
    }
  } catch { /* This device may not allow preferences. */ }
  return quiet
}

// Trim codec padding, then blend the last two seconds into the beginning.
// The sample following the blend is the first real sample of the loop. Work
// on decoded frames so this also holds after the device resamples the audio.
export function joinLoop(buffer: AudioBuffer) {
  const margin = Math.round(.12 * buffer.sampleRate)
  const blend = 2 * buffer.sampleRate
  const end = buffer.length - margin
  if (end - margin < 2 * blend) throw new Error('Incomplete recording')
  const channels = Array.from({ length: buffer.numberOfChannels }, (_, i) => buffer.getChannelData(i))
  for (let i = 0; i < blend; i++) {
    const phase = i * Math.PI / (2 * (blend - 1))
    const a = Math.cos(phase), b = Math.sin(phase)
    const frame = end - blend + i
    for (const channel of channels) channel[frame] = a * channel[frame] + b * channel[margin + i]
  }
  return { start: (margin + blend) / buffer.sampleRate, end: end / buffer.sampleRate }
}

function soundBed(ctx: AudioContext, sound: Recording, buffer: AudioBuffer) {
  const loop = joinLoop(buffer)
  const source = ctx.createBufferSource()
  source.buffer = buffer
  source.loop = true
  source.loopStart = loop.start
  source.loopEnd = loop.end
  const output = ctx.createGain()
  output.gain.value = 0
  source.connect(output).connect(ctx.destination)
  source.start(0, loop.start)
  return {
    sound,
    volume(percent: number) {
      output.gain.setTargetAtTime(.85 * (percent / 100) ** 1.25, ctx.currentTime, .05)
    },
    stop() {
      output.gain.setTargetAtTime(0, ctx.currentTime, .03)
      source.onended = () => output.disconnect()
      source.stop(ctx.currentTime + .2)
    },
  }
}

// The bell uses a separate player. Only the main window owns this audio graph.
export class Ambience {
  private context?: AudioContext
  private loading?: { sound: Recording; controller: AbortController }
  private level = 0
  private bed?: ReturnType<typeof soundBed>
  private closing?: number

  prepare(blocked: () => void) {
    window.clearTimeout(this.closing)
    const ctx = this.context ??= new AudioContext()
    const failed = () => { if (this.context === ctx && ctx.state !== 'running') blocked() }
    const check = window.setTimeout(failed, 1800)
    void ctx.resume().catch(failed).finally(() => window.clearTimeout(check))
    if (!this.bed && !this.loading) this.closing = window.setTimeout(() => this.dispose(), 5000)
  }

  play({ sound, volume }: Mix, ready: (sound: Sound) => void, failed: () => void) {
    if (sound === 'off' || !volume) { this.stop(); return }
    const ctx = this.context
    if (!ctx) { failed(); return }
    window.clearTimeout(this.closing)
    this.level = volume
    if (this.bed?.sound === sound) {
      this.bed.volume(volume)
      ready(sound)
      return
    }
    if (this.loading?.sound === sound) return
    this.clearTrack()
    const controller = new AbortController()
    this.loading = { sound, controller }
    // Vite embeds only local URLs. Load one recording, and never let a stale
    // decode restart a paused timer or override a more recent selection.
    const { signal } = controller
    const timeout = window.setTimeout(() => {
      if (this.loading?.controller === controller) { this.clearTrack(); failed() }
    }, 10000)
    void fetch(files[sound], { signal }).then(async response => {
      if (!response.ok) throw new Error('Recording unavailable')
      const bytes = await response.arrayBuffer()
      if (signal.aborted) return
      const buffer = await ctx.decodeAudioData(bytes)
      if (signal.aborted) return
      this.bed = soundBed(ctx, sound, buffer)
      this.bed.volume(this.level)
      ready(sound)
    }).catch(() => { if (!signal.aborted) failed() }).finally(() => {
      window.clearTimeout(timeout)
      if (this.loading?.controller === controller) this.loading = undefined
    })
  }

  private clearTrack() {
    this.loading?.controller.abort()
    this.loading = undefined
    this.bed?.stop()
    this.bed = undefined
  }

  stop() {
    if (!this.context) return
    this.clearTrack()
    window.clearTimeout(this.closing)
    this.closing = window.setTimeout(() => this.dispose(), 260)
  }

  dispose() {
    window.clearTimeout(this.closing)
    this.clearTrack()
    void this.context?.close().catch(() => {})
    this.context = undefined
  }
}
