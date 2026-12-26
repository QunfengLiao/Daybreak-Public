import { useCallback, useEffect, useRef, useState } from 'react'
import { FolderOpen, RefreshCw } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '../../../controls/src/components/ui/fields'
import { backupSettings, desktop, type BackupAction, type BackupSettings } from '../../platform/notebook'

export function useDeviceBackup(today: string) {
  const [settings, setSettings] = useState<BackupSettings>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const queue = useRef(Promise.resolve())
  const run = useCallback((action: BackupAction) => {
    if (!desktop) return
    setBusy(true)
    // A date change while a native folder picker is open must wait for the choice.
    const task = queue.current.then(async () => {
      try {
        setSettings(await backupSettings(action, today))
        setError('')
      } catch (e) {
        const message = e === 'invalid_page'
          ? '请检查手帐内容和大小。单份备份不能超过 256 MB。'
          : action === 'disable' ? '未能关闭自动备份，请重试。'
          : action === 'status' ? '未能读取备份记录，请重试。'
          : '备份未完成，请检查保存位置和可用空间。'
        setError(message)
        if (action === 'check') toast.error(message, { description: '可在「设置 → 备份与恢复」重试。' })
        if (action !== 'status') {
          const saved = await backupSettings('status', today).catch(() => null)
          if (saved) setSettings(saved)
        }
      }
    })
    queue.current = task
    void task.finally(() => {
      if (queue.current === task) setBusy(false)
    })
    return task
  }, [today])
  useEffect(() => { void run('check') }, [run])
  return { settings, busy, error, run }
}

type Props = ReturnType<typeof useDeviceBackup> & { pending: boolean }

export function DeviceBackup({ settings, error, busy, pending, run }: Props) {
  const folder = settings?.folder
  const disabled = busy || pending
  return (
    <div className="device-backup">
      <div className="folio-row">
        <h3>每日自动备份</h3>
        <span className="auto-state">{folder ? '已开启' : settings ? '未开启' : '读取中'}</span>
      </div>
      <p>{folder ? '每天首次打开或跨天时保存一份。关闭后保留已有文件。'
        : '选好文件夹后立即备份。以后每天首次打开或跨天时保存一份，旧文件由你管理。'}</p>
      {folder && <p className="backup-path" dir="auto">{folder}</p>}
      <div className="folio-row">
        <Button disabled={disabled} onClick={() => run('choose')}>
          <FolderOpen />{folder ? '更换文件夹' : '选择备份文件夹'}
        </Button>
        {folder && <Button variant="ghost" disabled={disabled} onClick={() => run('disable')}>关闭自动备份</Button>}
      </div>
      {error && <div className="folio-row backup-error" role="alert">
        {error}
        <Button variant="ghost" disabled={disabled} onClick={() => run('check')}><RefreshCw />重试</Button>
      </div>}
    </div>
  )
}

export function BackupTime({ value }: { value?: number | null }) {
  if (!value) return <span>{value === null ? '本机还没有备份记录' : ''}</span>
  const date = new Date(value)
  return <time dateTime={date.toISOString()}>上次备份 {date.toLocaleString('zh-CN', {
    year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false,
  })}</time>
}
