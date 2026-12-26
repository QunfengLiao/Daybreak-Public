import { useEffect, useRef, useState } from 'react'
import { Bell, Check, ChevronLeft, ChevronRight, Pencil, Plus } from 'lucide-react'
import { Button, Input, Segmented } from '../../../controls/src/components/ui/fields'
import { PaperPage } from '../../../controls/src/components/ui/layers'
import { cyclePrivacy, type PrivacyAction } from '../../platform/pages'
import { usePage } from '../usePage'
import { shift } from '../plans/calendar'
import { prettyDate } from './dates'
import { duration, firstDay, monthDays, onDay, problem, revise, type Cycle, type Draft, type Entry } from './cycle'
import CycleSettings from './CycleSettings'
import garden from './moon-garden.svg'
import './cycle.css'

const sections = [
  { value: 'calendar', label: '月历' },
  { value: 'history', label: '历史记录' },
  { value: 'settings', label: '提醒与隐私' },
] as const
type Section = (typeof sections)[number]['value']
const maskKey = 'daybreak.privateEntry'
const monthOf = (day: string) => day.slice(0, 7) + '-01'

function Month({
  entries,
  today,
  month,
  change,
  select,
}: {
  entries: Entry[]
  today: string
  month: string
  change: (value: string) => void
  select: (day: string, entry?: Entry) => void
}) {
  const { leading, days } = monthDays(month)
  return (
    <>
      <div className="cycle-month">
        <Button
          variant="ghost"
          aria-label="上个月"
          disabled={month <= firstDay}
          onClick={() => change(monthOf(shift(month, -1)))}
        >
          <ChevronLeft />
        </Button>
        <strong aria-live="polite">
          {month.slice(0, 4)} 年 {Number(month.slice(5, 7))} 月
        </strong>
        <Button
          variant="ghost"
          aria-label="下个月"
          disabled={month >= monthOf(today)}
          onClick={() => change(shift(month, days.length))}
        >
          <ChevronRight />
        </Button>
        {month !== monthOf(today) && (
          <Button variant="ghost" onClick={() => change(monthOf(today))}>
            本月
          </Button>
        )}
      </div>
      <div className="cycle-grid">
        {Array.from('一二三四五六日', (weekday) => (
          <span key={weekday}>{weekday}</span>
        ))}
        {days.map((day, index) => {
          const item = day <= today ? onDay(entries, day) : undefined
          const start = item?.start === day
          const end = item && (item.end || today) === day
          return (
            <button
              key={day}
              type="button"
              disabled={day > today}
              aria-current={day === today ? 'date' : undefined}
              style={index === 0 ? { gridColumnStart: leading + 1 } : undefined}
              aria-label={prettyDate(day) + (item ? '，编辑记录' : day > today ? '' : '，添加记录')}
              data-recorded={item ? '' : undefined}
              data-start={start || undefined}
              data-end={end || undefined}
              onClick={() => select(day, item)}
            >
              <span>{index + 1}</span>
            </button>
          )
        })}
      </div>
    </>
  )
}

export default function CycleDialog({ today }: { today: string }) {
  const [open, setOpen] = useState(false)
  const [masked, setMasked] = useState(() => localStorage.getItem(maskKey) === 'hidden')
  const [state, setState] = useState({ enabled: false, due: false })
  const [verified, setVerified] = useState(false)
  const [pending, setPending] = useState(false)
  const [message, setMessage] = useState('')
  const epoch = useRef(0)
  const label = masked ? '个人记录' : '经期记录'

  async function request(action: PrivacyAction) {
    const token = ++epoch.current
    setMessage('')
    setPending(true)
    try {
      const next = await cyclePrivacy(action, today)
      if (token !== epoch.current) return
      setState(next)
      setVerified(action !== 'close')
    } catch (e) {
      if (token !== epoch.current || action === 'close') return
      setMessage(e === 'verifier_unavailable'
        ? '无法使用系统验证。请确认已在 Windows 11 中设置 Windows Hello。'
        : e === 'verification_required' ? '未完成验证。' : '暂时无法确认，请重试。')
    } finally {
      if (token === epoch.current) setPending(false)
    }
  }
  function close() {
    setOpen(false)
    setVerified(false)
    void request('close')
  }
  useEffect(() => {
    const token = epoch.current
    void cyclePrivacy('status', today).then((next) => {
      if (token === epoch.current) setState(next)
    }).catch(() => {})
  }, [today])

  // Closing the dialog unmounts the editor, including its draft dates and page store.
  useEffect(() => {
    if (!open) return
    const hide = () => {
      if (document.hidden) close()
    }
    document.addEventListener('visibilitychange', hide)
    return () => document.removeEventListener('visibilitychange', hide)
  }, [open, today])
  useEffect(() => () => {
    epoch.current++
    void cyclePrivacy('close', today).catch(() => {})
  }, [])

  return (
    <PaperPage
      title={open && verified ? '经期记录' : label}
      contentClassName="cycle-dialog"
      closeLabel="关闭个人记录"
      description={open && verified ? '本机保存，未加密。日历、年册和备份均不收录。' : ''}
      open={open}
      onOpenChange={(show) => {
        if (!show) return close()
        setOpen(true)
        void request('open')
      }}
      trigger={
        <button type="button" className="private-entry" aria-label={label}>
          <img src={garden} alt="" />
          <span>
            <strong>
              {label}
              {state.due && <i aria-label="有提醒" />}
            </strong>
            <small>{state.enabled ? '通过系统验证后查看' : masked ? '仅在本机查看' : '记录起止日期，设置提醒'}</small>
          </span>
          <ChevronRight />
        </button>
      }
    >
      {open && (verified ? (
        <CalendarEditor today={today} close={close} masked={masked} setMasked={setMasked}
          protectedEntry={state.enabled} verifying={pending} privacyError={message}
          onProtect={(enable) => void request(enable ? 'enable' : 'disable')} />
      ) : pending ? (
        <p role="status">{state.enabled ? '等待系统验证…' : '正在打开…'}</p>
      ) : (
        <div role="alert">
          <p>{message}</p>
          <Button onClick={() => void request('open')}>重试</Button>
        </div>
      ))}
    </PaperPage>
  )
}

type EditorProps = {
  today: string
  close: () => void
  masked: boolean
  setMasked: (value: boolean) => void
  protectedEntry: boolean
  verifying: boolean
  privacyError: string
  onProtect: (value: boolean) => void
}

function CalendarEditor({ today, close, masked, setMasked, protectedEntry, verifying, privacyError, onProtect }: EditorProps) {
  const { data, save, load, ready, busy, error } = usePage<Cycle>({ kind: 'cycle', entries: [], reminder: null })
  const [section, setSection] = useState<Section>('calendar')
  const [month, setMonth] = useState(monthOf(today))
  const [draft, setDraft] = useState<Draft>()
  const [confirming, setConfirming] = useState(false)
  const warning = draft ? problem(draft, data.entries, today) : ''
  const due = data.reminder && data.reminder <= today
  const current = onDay(data.entries, today)
  const active = current && !current.end

  function edit(day: string, item?: Entry) {
    setDraft({ original: item?.start ?? '', start: item?.start ?? day, end: item?.end || '' })
    setConfirming(false)
  }
  async function write(change: Draft, remove = false) {
    if (!remove && problem(change, data.entries, today)) return
    if (await save({ ...data, entries: revise(data.entries, change, remove) })) {
      setDraft(undefined)
      setMonth(monthOf(remove ? change.original : change.start))
    }
  }
  function quick() {
    if (current?.end) return edit(today, current)
    void write({ original: current?.start ?? '', start: current?.start ?? today, end: active ? today : '' })
  }
  return error ? (
    <div role="alert">
      {error}
      <Button
        disabled={busy}
        variant="ghost"
        onClick={async () => {
          if (await load()) close()
        }}
      >
        重新读取
      </Button>
    </div>
  ) : !ready ? (
    <p role="status">正在读取…</p>
  ) : (
    <fieldset disabled={busy || verifying}>
      {draft ? (
        <>
          <h3>{draft.original ? '编辑记录' : '添加记录'}</h3>
          <label>
            开始日期
            <Input
              type="date"
              min={firstDay}
              max={today}
              required
              value={draft.start}
              onChange={(e) => {
                setDraft({ ...draft, start: e.target.value })
                setConfirming(false)
              }}
            />
          </label>
          <label>
            结束日期（可不填）
            <Input
              type="date"
              min={draft.start || firstDay}
              max={today}
              value={draft.end}
              onChange={(e) => {
                setDraft({ ...draft, end: e.target.value })
                setConfirming(false)
              }}
            />
          </label>
          {warning ? (
            <p role="alert">{warning}</p>
          ) : (
            <p>
              {draft.end
                ? '共 ' + duration({ start: draft.start, end: draft.end }, today) + ' 天'
                : '不填结束日期，将记为进行中。'}
            </p>
          )}
          <div className="life-actions">
            {draft.original && (
              <Button
                variant="ghost"
                className="event-remove"
                onClick={() => (confirming ? write(draft, true) : setConfirming(true))}
              >
                {confirming ? '确认删除' : '删除'}
              </Button>
            )}
            <Button variant="ghost" onClick={() => setDraft(undefined)}>
              取消
            </Button>
            <Button variant="primary" disabled={!!warning} onClick={() => write(draft)}>
              保存记录
            </Button>
          </div>
        </>
      ) : (
        <>
          <Segmented<Section>
            label="经期记录分区"
            value={section}
            options={sections}
            onChange={setSection}
            disabled={busy}
          />
          {due && section !== 'settings' && (
            <button className="cycle-due" onClick={() => setSection('settings')}>
              <Bell />
              已到你设定的提醒日
              <ChevronRight />
            </button>
          )}
          {section === 'calendar' && (
            <>
              <Month entries={data.entries} today={today} month={month} change={setMonth} select={edit} />
              <div className="cycle-status" role="status">
                {active
                  ? '进行中 · 第 ' + duration(current, today) + ' 天'
                  : current
                    ? '今天已结束 · 共 ' + duration(current, today) + ' 天'
                    : data.entries.length
                      ? '点选日期，补记或修改记录'
                      : '点选日期可补记，也可以从今天开始'}
              </div>
              <div className="life-actions">
                <Button variant="ghost" onClick={() => edit(today)}>
                  <Plus />
                  添加记录
                </Button>
                <Button variant="primary" onClick={quick}>
                  {current?.end ? <Pencil /> : <Check />}
                  {active ? '今天结束' : current ? '编辑本次' : '今天开始'}
                </Button>
              </div>
            </>
          )}
          {section === 'history' && (
            <>
              {!data.entries.length && <p>还没有记录。你可以从记得的第一次开始补录。</p>}
              {data.entries.map((item) => (
                <button key={item.start} className="period" onClick={() => edit(item.start, item)}>
                  <span>
                    {item.start} <small>至</small> {item.end || '进行中'}
                  </span>
                  <strong>{duration(item, today)} 天</strong>
                  <Pencil />
                </button>
              ))}
              <div className="life-actions">
                <Button variant="secondary" onClick={() => edit(today)}>
                  <Plus />
                  添加记录
                </Button>
              </div>
            </>
          )}
          {section === 'settings' && (
            <CycleSettings
              data={data}
              today={today}
              save={save}
              masked={masked}
              protectedEntry={protectedEntry}
              onProtect={onProtect}
              privacyError={privacyError}
              onMask={(value) => {
                localStorage.setItem(maskKey, value ? 'hidden' : 'visible')
                setMasked(value)
              }}
            />
          )}
        </>
      )}
    </fieldset>
  )
}
