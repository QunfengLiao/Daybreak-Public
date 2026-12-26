import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { ArchiveRestore, Download, HardDrive, RefreshCw, Settings } from 'lucide-react'
import { Button } from '../../../controls/src/components/ui/fields'
import { desktop, transfer } from '../../platform/notebook'
import { usePage } from '../usePage'
import type { Skin } from '../skins/appearance'
import { BackupTime, DeviceBackup, useDeviceBackup } from './DeviceBackup'
import { FolioDialog } from './FolioDialog'
import SoftwareUpdate, { useSoftwareUpdate } from './SoftwareUpdate'

type Notebook = { kind: 'notebook'; font: string; cover: string | null; jacket?: Skin }
const defaults: Notebook = { kind: 'notebook', font: 'serif', cover: null }

export function useNotebook() {
  const [section, setSection] = useState<'backup' | 'updates' | null>(null)
  const page = usePage(defaults)
  const [processing, setProcessing] = useState(false)
  function updateFont(font: string) {
    if (page.ready && !processing && font !== page.data.font) {
      return page.save({ ...page.data, font })
    }
  }
  return { ...page, font: page.data.font, updateFont, processing, setProcessing, section, setSection }
}

type Props = {
  book: ReturnType<typeof useNotebook>
  today: string
  hasDraft: boolean
  updateBlock: string
}

export default function NotebookSettings({ book, today, hasDraft, updateBlock }: Props) {
  const automatic = useDeviceBackup(today)
  const updates = useSoftwareUpdate()
  const notified = useRef('')
  const { section, setSection } = book
  const [pending, setPending] = useState(false)
  const [changed, setChanged] = useState(false)
  const [status, setStatus] = useState('')
  const ready = updates.phase === 'ready' ? updates.info?.release?.version : ''
  const locked = pending || updates.phase === 'installing'
  useEffect(() => {
    if (!ready || notified.current === ready) return
    if (section === 'updates') {
      notified.current = ready
    } else if (!section && !updateBlock && !document.querySelector('[role="dialog"]')) {
      notified.current = ready
      toast.success('Daybreak v' + ready + ' 已下载，可在「设置 → 软件更新」重启安装。', { duration: 6500 })
    }
  }, [ready, section, updateBlock])

  async function backup(restore: boolean) {
    if (pending || automatic.busy || (restore && hasDraft)) return
    setPending(true)
    setStatus('')
    try {
      const count = await transfer(restore)
      if (count === null) return
      if (restore && count) setChanged(true)
      if (!restore) await automatic.run('status')
      setStatus(
        restore
          ? count
            ? '已补回 ' + count + ' 项，重新打开手帐后可见。'
            : '没有缺失的内容，原内容保持不变。'
          : '已导出 ' + count + ' 项。请保管好备份。',
      )
    } catch (e) {
      setStatus(
        e === 'stale'
          ? '已有同名文件，请换一个文件名。'
          : e === 'invalid_page'
            ? '格式无效或超过 256 MB，未完成操作。'
            : '未能完成操作，请检查文件与权限。',
      )
    } finally {
      setPending(false)
    }
  }

  function select(next: typeof section) {
    setSection(next)
    setStatus('')
  }

  return (
    <FolioDialog
      className="notebook settings-dialog"
      title="设置"
      closeLabel="关闭设置"
      pending={locked}
      trigger={
        <Button variant="ghost" className="settings-trigger" aria-label="设置"
          aria-description={ready ? '更新已就绪' : '备份与软件更新'}
          title={ready ? '设置 · 更新已就绪' : '设置'}>
          <Settings />
          <span className="tool-label">设置</span>
          {ready && <i className="update-dot" aria-hidden />}
        </Button>
      }
      open={section !== null}
      onOpenChange={(show) => select(show ? ready ? 'updates' : 'backup' : null)}
    >
      {updates.supported && (
        <div className="settings-tabs" role="group" aria-label="设置分区">
          <Button variant="ghost" aria-pressed={section === 'backup'} disabled={locked} onClick={() => select('backup')}>
            <HardDrive />备份与恢复
          </Button>
          <Button variant="ghost" className="update-tab" aria-pressed={section === 'updates'} disabled={locked}
            onClick={() => select('updates')}>
            <RefreshCw />软件更新
            {ready && section !== 'updates' && <i className="update-dot" aria-hidden />}
          </Button>
        </div>
      )}
      {status && <p role="status" className="folio-status">{status}</p>}
      {section === 'updates' ? (
        <SoftwareUpdate updates={updates} blocked={automatic.busy ? '正在备份，请稍候。' : updateBlock} />
      ) : (
        <section className="backup-sheet" aria-busy={pending}>
          <div className="folio-row backup-title">
            <h3>本机备份</h3>
            {desktop && <BackupTime value={automatic.settings?.lastAt} />}
          </div>
          {desktop ? (
            <>
              <p>保存计划、日记、照片、已完成的专注和岁时日子。草稿、常用入口与个人记录仅留在本机。</p>
              <p className="backup-warning">备份文件未加密，请妥善保管。导出前先保存修改，并选用新文件名。</p>
              <div className="folio-row">
                <Button variant="primary" disabled={pending || automatic.busy} onClick={() => backup(false)}>
                  <Download />
                  导出备份
                </Button>
                <Button disabled={pending || automatic.busy || hasDraft} onClick={() => backup(true)}>
                  <ArchiveRestore />
                  从备份补回
                </Button>
              </div>
              <p>
                仅补回缺少的整日计划和独立日记。已有的岁时日子、专注记录、外观和封面会各自整页保留。恢复后请重开应用。
              </p>
              {hasDraft && <p>请先保存草稿或结束专注。</p>}
              {changed && !hasDraft && <Button onClick={() => location.reload()}>重新打开手帐</Button>}
              <DeviceBackup {...automatic} pending={pending} />
            </>
          ) : (
            <p>目前可在 Windows 和 Mac 电脑版导出与恢复。</p>
          )}
        </section>
      )}
    </FolioDialog>
  )
}
