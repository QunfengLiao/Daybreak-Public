import { useEffect, useState } from 'react'
import { Ambience, loadMix, mixKey, type Mix, type Sound } from './ambience'

export function useAmbience(running: boolean) {
  const [player] = useState(() => new Ambience())
  const [mix, setMix] = useState(loadMix)
  const [preview, setPreview] = useState(false)
  const [armed, setArmed] = useState(false)
  const [failed, setFailed] = useState(false)
  const [loaded, setLoaded] = useState<Sound>('off')
  const [temporary, setTemporary] = useState(false)
  const audible = mix.sound !== 'off' && mix.volume > 0
  const requested = audible && armed && !failed && (running || preview)
  const playing = requested && loaded === mix.sound

  // Resume inside the initiating gesture, before the timer's SQLite write.
  // A session restored on launch stays quiet until the user opts in.
  function enable() {
    setFailed(false)
    try {
      player.prepare(() => setFailed(true))
      setArmed(true)
    } catch { setFailed(true) }
  }

  function change(next: Mix) {
    if (next.sound !== mix.sound) {
      setLoaded('off')
      setFailed(false)
    }
    if (next.sound === 'off' || !next.volume) setPreview(false)
    else if ((running || preview) && (!armed || !audible || failed)) enable()
    setMix(next)
    try {
      localStorage.setItem(mixKey, JSON.stringify(next))
      setTemporary(false)
    } catch { setTemporary(true) }
  }

  useEffect(() => () => player.dispose(), [player])
  useEffect(() => {
    if (!preview) return
    if (running) { setPreview(false); return }
    if (!playing) return
    const timeout = window.setTimeout(() => setPreview(false), 6000)
    return () => window.clearTimeout(timeout)
  }, [preview, running, playing, mix.sound])

  useEffect(() => {
    if (!requested) { player.stop(); setLoaded('off'); return }
    try {
      player.play(mix, setLoaded, () => setFailed(true))
    } catch { setFailed(true) }
  }, [requested, mix, player])

  return {
    mix, playing, loading: requested && !playing, preview, running, failed, temporary, change,
    prepare() { if (audible) enable() },
    listen() {
      if (!audible) return
      if (preview && !failed) setPreview(false)
      else {
        enable()
        if (!running) setPreview(true)
      }
    },
    stopPreview() { setPreview(false) },
  }
}
