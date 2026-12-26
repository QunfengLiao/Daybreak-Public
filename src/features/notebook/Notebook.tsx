import { Bookplate } from '../../components/Bookplate'
import { useEffect, useMemo, useRef, useState } from 'react'
import { toast } from 'sonner'
import { ArchiveRestore, ArrowUpRight, BookMarked, BookOpen, ChevronLeft, ChevronRight, Download } from 'lucide-react'
import { Button } from '../../../controls/src/components/ui/fields'
import { desktop, transfer, yearActivity, type Activity } from '../../platform/notebook'
import { duration, type Session } from '../focus/timer'
import type { Skin } from '../skins/appearance'
import { usePage } from '../usePage'
import { summarize } from './year'
import { BackupTime, DeviceBackup, useDeviceBackup } from './DeviceBackup'
import WeekReview from './WeekReview'
import { FolioDialog } from './FolioDialog'
import SoftwareUpdate, { useSoftwareUpdate } from './SoftwareUpdate'

const defaults = { kind: 'notebook', font: 'serif', cover: null as string | null }

export function useNotebook() {
  const [section, setSection] = useState<'year' | 'week' | 'backup' | 'updates' | null>(null)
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
  coverPhoto: string | null
  today: string
  sessions: Session[]
  skin: Skin
  dark: boolean
  first: string
  onCloseBook: () => void
  hasDraft: boolean
  updateBlock: string
  onVisit: (day: string, section: 'plans' | 'focus' | 'journal') => void
}

export default function Notebook({ book, coverPhoto, today, sessions, skin, dark, first, onCloseBook, hasDraft, updateBlock, onVisit }: Props) {
  const automatic = useDeviceBackup(today)
  const updates = useSoftwareUpdate()
  const notified = useRef('')
  const current = Number(today.slice(0, 4))
  const start = Number(first.slice(0, 4))
  const { section, setSection } = book
  const [year, setYear] = useState(current)
  const [month, setMonth] = useState(Number(today.slice(5, 7)))
  const [rows, setRows] = useState<Activity[]>([])
  const [pending, setPending] = useState(false)
  const [changed, setChanged] = useState(false)
  const [status, setStatus] = useState('')
  const { months, totals } = useMemo(() => summarize(year, rows, sessions), [year, rows, sessions])
  const firstMonth = Number(first.slice(5, 7))
  const visibleMonths = year === start ? months.slice(firstMonth - 1) : months
  const selected = months[month - 1]
  const days = Array.from(selected.days).sort((a, b) => a - b)
  const ready = updates.phase === 'ready' ? updates.info?.release?.version : ''
  const locked = pending || updates.phase === 'installing'
  useEffect(() => {
    if (!ready || notified.current === ready) return
    if (section === 'updates') {
      notified.current = ready
    } else if (!section && !updateBlock && !document.querySelector('[role="dialog"]')) {
      notified.current = ready
      toast.success('Daybreak v' + ready + ' 已下载，可在「年度手帐 → 更新」重启安装。', { duration: 6500 })
    }
  }, [ready, section, updateBlock])

  async function readYear(next: number) {
    setStatus('')
    setSection('year')
    setPending(true)
    setYear(next)
    setRows([])
    try {
      const result = await yearActivity(next)
      const list = summarize(next, result, sessions).months
      const fallback =
        next === current ? Number(today.slice(5, 7)) : next === start ? Number(first.slice(5, 7)) : 1
      setMonth(list[month - 1].days.size ? month : (list.find((m) => m.days.size)?.month ?? fallback))
      setRows(result)
    } catch {
      setStatus('无法读取年度记录，请重试。')
    } finally {
      setPending(false)
    }
  }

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

  function visit(day: number) {
    const key = [year, String(month).padStart(2, '0'), String(day).padStart(2, '0')].join('-')
    const row = rows.find((r) => r.day === key)
    setSection(null)
    onVisit(key, row?.plans ? 'plans' : row?.words || row?.photo ? 'journal' : 'focus')
  }

  return (
    <>
      <Button className="cover-trigger" variant="ghost" aria-label="封面" title="封面" onClick={onCloseBook}>
        <span className="mini-cover" aria-hidden>
          {coverPhoto && <img src={coverPhoto} alt="" />}
        </span>
        <span className="tool-label">封面</span>
      </Button>
      <FolioDialog
        className="notebook"
        title="我的手帐"
        closeLabel="关闭手帐设置"
        pending={locked}
        trigger={
          <Button variant="ghost" className="year-trigger" aria-label="年度手帐" title={ready ? '年度手帐 · 更新已就绪' : '年度手帐'}>
            <BookMarked />
            <span className="tool-label">年度手帐</span>
            {ready && <i className="update-dot" aria-hidden />}
          </Button>
        }
        open={!!section}
        onOpenChange={(v) => {
          setStatus('')
          if (v) void readYear(year)
          else setSection(null)
        }}
        leading={
          <div className="folio-tabs" role="group" aria-label="手帐分区">
            <Button variant="ghost" aria-pressed={section === 'year'} disabled={locked} onClick={() => readYear(year)}>
              年度手帐
            </Button>
            <Button
              variant="ghost"
              aria-pressed={section === 'week'}
              disabled={locked}
              onClick={() => {
                setSection('week')
                setStatus('')
              }}
            >
              周回顾
            </Button>
            <Button
              variant="ghost"
              aria-pressed={section === 'backup'}
              disabled={locked}
              onClick={() => {
                setSection('backup')
                setStatus('')
              }}
            >
              备份
            </Button>
            {updates.supported && (
              <Button variant="ghost" className="update-tab" aria-pressed={section === 'updates'} disabled={locked}
                onClick={() => { setSection('updates'); setStatus('') }}>
                更新
                {ready && section !== 'updates' && <i className="update-dot" aria-hidden />}
              </Button>
            )}
          </div>
        }
      >
        {status && (
          <p role="status" className="folio-status">
            {status}
            {section === 'year' && (
              <Button variant="ghost" onClick={() => readYear(year)}>
                重试
              </Button>
            )}
          </p>
        )}
        {section === 'updates' ? (
          <SoftwareUpdate updates={updates} blocked={automatic.busy ? '正在备份，请稍候。' : updateBlock} />
        ) : section === 'week' ? (
          <WeekReview
            today={today}
            first={first}
            sessions={sessions}
            onVisit={(day, page) => {
              setSection(null)
              onVisit(day, page)
            }}
          />
        ) : section === 'year' ? (
          <section aria-busy={pending} className="year-sheet">
            <div className="folio-row">
              <Button
                variant="ghost"
                className="close"
                aria-label="上一年"
                disabled={pending || year <= start}
                onClick={() => readYear(year - 1)}
              >
                <ChevronLeft />
              </Button>
              <h3>
                <strong>{year}</strong> <span>{pending ? '读取中…' : totals.days + ' 天有记录'}</span>
              </h3>
              <Button
                variant="ghost"
                className="close"
                aria-label="下一年"
                disabled={pending || year >= current}
                onClick={() => readYear(year + 1)}
              >
                <ChevronRight />
              </Button>
            </div>
            <div className="year-print" aria-hidden>
              <Bookplate skin={skin} dark={dark} date={String(year)} />
            </div>
            <dl className="year-totals">
              <div>
                <dt>完成计划</dt>
                <dd>{totals.done} 件</dd>
              </div>
              <div>
                <dt>专注时间</dt>
                <dd>{duration(totals.ms)}</dd>
              </div>
              <div>
                <dt>写下日记</dt>
                <dd>{totals.journals} 篇</dd>
              </div>
            </dl>
            <div className="year-grid">
              {year === start && (
                <p className="year-origin">
                  <BookOpen aria-hidden />
                  <span>
                    <time dateTime={first}>{firstMonth} 月 {Number(first.slice(-2))} 日</time>
                    翻开第一页
                  </span>
                </p>
              )}
              {visibleMonths.map((m) => (
                <button
                  key={m.month}
                  disabled={pending}
                  aria-pressed={month === m.month}
                  aria-label={m.month + '月，记录' + m.days.size + '天'}
                  onClick={() => setMonth(m.month)}
                >
                  <span>{m.month} 月</span>
                  {m.days.size > 0 && <small className="inked">{m.days.size} 天</small>}
                </button>
              ))}
            </div>
            <p className="month-info">
              {month} 月　完成 {selected.done} 件计划 · 专注 {duration(selected.ms)} · 日记 {selected.words} 字
            </p>
            <div className="record-links">
              {days.map((day) => (
                <Button key={day} variant="ghost" disabled={pending} onClick={() => visit(day)}>
                  {month}/{day} <ArrowUpRight />
                </Button>
              ))}
              {!days.length && !pending && !status && <p>这个月还没有记录。</p>}
            </div>
          </section>
        ) : (
          <section className="backup-sheet" aria-busy={pending}>
            <div className="folio-row backup-title">
              <h3>备份与恢复</h3>
              {desktop && <BackupTime value={automatic.settings?.lastAt} />}
            </div>
            {desktop ? (
              <>
                <p>保存计划、日记、照片、已完成的专注和重要日子。草稿、常用入口与经期记录仅留在本机。</p>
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
                  仅补回缺少的整日计划和独立日记。已有的生活、专注、外观和封面分区会各自整页保留。恢复后请重开应用。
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
    </>
  )
}
