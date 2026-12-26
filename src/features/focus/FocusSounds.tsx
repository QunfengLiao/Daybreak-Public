import { useEffect, type CSSProperties } from 'react'
import { Bird, CloudRain, Flame, Headphones, Square, Volume1, VolumeX, Waves } from 'lucide-react'
import { sounds, type Sound } from './ambience'
import type { useAmbience } from './useAmbience'
import './sounds.css'

const options = [
  ['off', VolumeX], ['rain', CloudRain], ['sea', Waves], ['birds', Bird], ['fire', Flame],
] as const

export function FocusSounds({ audio, visible }: { audio: ReturnType<typeof useAmbience>; visible: boolean }) {
  const { mix, preview, running, playing, change, failed, temporary } = audio
  const { sound, volume } = mix
  const off = sound === 'off'
  const canListen = !off && volume > 0
  const listenLabel = failed ? '重试播放' : running ? '播放环境声' : preview ? '停止试听' : '试听 6 秒'
  useEffect(() => {
    if (!visible && preview) audio.stopPreview()
  }, [visible, preview, audio])

  function pick(value: Sound) {
    if (value !== sound) change({ ...mix, sound: value })
  }

  return <section className="focus-sounds" aria-label="专注环境声" data-playing={playing}>
    <div className="sound-choices" role="group" aria-label="选择环境声">
      {options.map(([value, Icon]) => (
        <button key={value} type="button" aria-pressed={sound === value} onClick={() => pick(value)}
          aria-label={value === 'off' ? '关闭环境声' : sounds[value]}>
          <Icon aria-hidden />{sounds[value]}
        </button>
      ))}
    </div>
    <div className="sound-level">
      <span className="sound-state" role="status">
        {off ? '选择自然录音试听，开始专注时播放' : !volume ? '环境声已静音' : audio.loading ? '正在载入…' : playing ? (preview ? '试听中' : '播放中') :
          failed ? '无法播放' : running ? '环境声未播放' : '随专注播放'}
      </span>
      {!off && <>
        <Volume1 aria-hidden />
        <input type="range" min="0" max="100" step="1" value={volume} aria-label="环境声音量"
          aria-valuetext={volume + '%'} style={{ '--level': volume + '%' } as CSSProperties}
          onChange={e => change({ ...mix, volume: Number(e.currentTarget.value) })} />
        <span className="volume-value">{volume}%</span>
        {(!running || (!playing && !audio.loading)) && <button type="button" className="listen-bed" onClick={audio.listen}
          disabled={!canListen} aria-label={listenLabel}>
          {preview && !failed ? <Square fill="currentColor" /> : <Headphones />}{listenLabel}
        </button>}
      </>}
    </div>
    {temporary && <p role="alert">本机无法保存环境声偏好，本次仍可使用。</p>}
  </section>
}
