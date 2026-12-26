import { useEffect, useState, useSyncExternalStore } from 'react'
import { CheckCircle2, Download, RefreshCw, RotateCw } from 'lucide-react'
import { Button, Switch } from '../../../controls/src/components/ui/fields'
import { desktopUpdate } from '../../platform/updates'
import { canFloat } from '../../platform/mini'
import { createUpdater } from './updates'
import './updates.css'

const preference = 'daybreak.updates.automatic'
const edition = {
  trial: '独立体验版使用单独的手帐，不接收正式版更新。',
  development: '开发窗口使用本地源码。安装版可以从 GitHub 自动更新。',
  portable: '当前是便携版。请先安装一次 Daybreak 安装包，之后从安装版接收更新。',
}
const labels = {
  loading: '正在读取版本…', idle: '检查新版本', checking: '正在检查更新…',
  current: '已是最新版本', available: '发现新版本', downloading: '正在下载更新…',
  ready: '更新已就绪', installing: '正在安装，请稍候…',
}

export function useSoftwareUpdate() {
  const [store] = useState(() => createUpdater(desktopUpdate, localStorage.getItem(preference) !== 'off'))
  const state = useSyncExternalStore(store.subscribe, store.read)
  useEffect(() => { if (canFloat) void store.load() }, [store])
  useEffect(() => {
    if (!state.automatic || state.info?.channel !== 'stable') return
    const check = () => { void store.check(true) }
    const timer = window.setTimeout(check, 10_000)
    const interval = window.setInterval(check, 6 * 60 * 60 * 1000)
    return () => {
      clearTimeout(timer)
      clearInterval(interval)
    }
  }, [store, state.automatic, state.info?.channel])
  return { ...state, store, supported: canFloat }
}

type Props = { updates: ReturnType<typeof useSoftwareUpdate>; blocked: string }

export default function SoftwareUpdate({ updates, blocked }: Props) {
  const { store, automatic, phase, info, progress, error } = updates
  const release = info?.release
  const ready = phase === 'ready'
  const loading = phase === 'checking' || phase === 'loading'
  const percent = progress?.total ? Math.min(100, Math.floor(progress.received / progress.total * 100)) : null
  const inactive = info && info.channel !== 'stable' ? edition[info.channel] : ''
  return (
    <section className="update-sheet" aria-label="软件更新">
      <div className="folio-row update-heading">
        <h3>Daybreak</h3>
        {info && <span>当前版本 v{info.current}</span>}
      </div>
      {inactive ? <p>{inactive}</p> : (
        <>
          <div className="update-detail">
            <div className="update-label" role="status">
              {!error && (ready || phase === 'current') && <CheckCircle2 aria-hidden />}
              {error ? '更新未完成' : labels[phase]}
              {release && <b>v{release.version}</b>}
            </div>
            {error && <p role="alert">{error}</p>}
            {release?.notes && <p className="update-notes" dir="auto">{release.notes}</p>}
            {phase === 'downloading' && (
              <div className="update-meter">
                <progress aria-label="下载进度" max={100} value={percent ?? undefined} />
                <span>{percent !== null ? percent + '%' : ((progress?.received ?? 0) / 1048576).toFixed(1) + ' MB'}</span>
              </div>
            )}
            {ready && <p>{blocked || '更新包已通过签名校验。现在重启安装，或关闭面板稍后再更新。'}</p>}
            <div className="folio-row">
              {ready ? (
                <Button key="install" variant="primary" disabled={!!blocked} onClick={() => void store.install(blocked)}>
                  <RotateCw />重启并更新
                </Button>
              ) : phase === 'available' ? (
                <Button key="download" variant="primary" onClick={() => void store.download()}>
                  <Download />{error ? '重新下载' : '下载更新'}
                </Button>
              ) : phase !== 'installing' && phase !== 'downloading' ? (
                <Button key="check" disabled={loading} onClick={() => void (info ? store.check() : store.load())}>
                  <RefreshCw />{error ? '重试' : '检查更新'}
                </Button>
              ) : null}
            </div>
          </div>
          {info && <div className="update-option">
            <div>
              <label htmlFor="automatic-updates">自动检查并下载</label>
              <p>启动后和每隔 6 小时从 GitHub 检查新版本。只在你确认后重启，不上传手帐内容。</p>
            </div>
            <Switch id="automatic-updates" checked={automatic} disabled={phase === 'installing'}
              onCheckedChange={(enabled) => {
                localStorage.setItem(preference, enabled ? 'on' : 'off')
                store.update({ automatic: enabled })
              }} />
          </div>}
        </>
      )}
    </section>
  )
}
