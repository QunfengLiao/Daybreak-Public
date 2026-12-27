import { useEffect, useRef, useState, type CSSProperties } from 'react'
import {
  Bell,
  BellOff,
  Bookmark,
  ChevronRight,
  CornerDownRight,
  Headphones,
  ListTodo,
  Pause,
  PenLine,
  PictureInPicture2,
  Play,
  Volume2,
  X,
} from 'lucide-react'
import { motion } from 'motion/react'
import { Button, Input, Switch } from '../../../controls/src/components/ui/fields'
import {
  ClosePopover,
  PaperPage,
  PaperPopover,
} from '../../../controls/src/components/ui/layers'
import { plans } from '../../platform/plans'
import { localDate, shift } from '../plans/calendar'
import type { Day, Plan } from '../plans/model'
import { displayTime, duration, remaining, validMinutes, type PlanSource } from './timer'
import { useCategoryChange, type useFocus } from './useFocus'
import { skins } from '../skins/appearance'
import type { FocusScene } from './FocusArt'
import Seascape from './Seascape'
import './react-focus.css'
import { FocusSounds } from './FocusSounds'
import FocusStats, { type HistoryRequest } from './FocusStats'
import { CategoryPicker } from './CategoryPicker'

type Clock = ReturnType<typeof useFocus>
type Props = {
  scene: FocusScene
  dark: boolean
  visible: boolean
  today: string
  clock: Clock
  openMini?: () => void
  day?: Day
  featured?: Plan
  todayPlans?: Plan[]
  first: string
  history?: HistoryRequest
  onVisited: () => void
}
const presets = [15, 25, 45, 60]
const time = new Intl.DateTimeFormat('zh-CN', { hour: '2-digit', minute: '2-digit', hour12: false })

function Reminders({ clock }: { clock: Clock }) {
  const { data, busy, ready, toggleSound, error, playing, chime, soundError, permission, desktop, toggleDesktop } =
    clock
  const Icon = data.sound ? Bell : BellOff
  return (
    <PaperPage
      title="到时提醒"
      description="专注结束时，在手帐里提醒你。"
      closeLabel="关闭提醒设置"
      contentClassName="chimes"
      trigger={
        <Button variant="ghost" aria-label="到时提醒">
          <Icon />
          {data.sound ? '响铃提醒' : '静默提醒'}
        </Button>
      }
    >
      <div className="segments" role="group" aria-label="提醒方式">
        {[false, true].map((ring) => (
          <button
            key={String(ring)}
            type="button"
            className="segment"
            data-state={data.sound === ring ? 'on' : 'off'}
            disabled={busy || !ready}
            aria-pressed={data.sound === ring}
            onClick={() => {
              if (data.sound !== ring) void toggleSound()
            }}
          >
            {data.sound === ring && <span aria-hidden className="selection" />}
            {ring ? <Bell /> : <BellOff />}
            {ring ? '响铃提醒' : '静默提醒'}
          </button>
        ))}
      </div>
      <div className="listen">
        <p>{data.sound ? '时间到时播放铃声。' : '仅通知，不响铃。'}</p>
        <Button
          variant="ghost"
          className="audition"
          aria-pressed={playing}
          aria-label="试听铃声"
          onClick={() => void chime()}
        >
          {playing ? <Volume2 /> : <Headphones />}
          {playing ? '停止试听' : '试听铃声'}
        </Button>
      </div>
      {soundError && <p role="alert">未能播放铃声，请检查音频设备。到时仍会在手帐里提醒。</p>}
      <div className="listen">
        <strong>桌面通知</strong>
        {permission === 'unsupported' || permission === 'denied' ? (
          <span>仅在手帐内提醒</span>
        ) : (
          <Switch aria-label="桌面通知" checked={desktop} onCheckedChange={() => void toggleDesktop()} />
        )}
      </div>
      <p>
        {permission === 'denied'
          ? '系统未允许通知。允许 Daybreak 发送通知后，请重新打开应用。'
          : desktop
            ? '通知中会隐藏专注事项。'
            : '请保持手帐运行。'}
      </p>
      {error && <p role="alert">{error}</p>}
    </PaperPage>
  )
}

function Finish({ clock }: { clock: Clock }) {
  const { active, data, busy, error } = clock
  const [confirm, setConfirm] = useState<'running' | 'paused' | null>(null)
  if (!active) return null
  const elapsed = data.minutes * 60_000 - active.remainingMs

  async function change(open: boolean) {
    if (busy || !active) return
    if (!open) {
      if (confirm === 'running') await clock.toggle()
      setConfirm(null)
      return
    }
    const spent = data.minutes * 60_000 - remaining(active, Date.now())
    if (spent >= 10_000) return clock.end()
    // Freeze actual time while the user decides, including across a restart.
    const running = active.resumedAt !== null
    if (running && !(await clock.toggle())) return
    setConfirm(running ? 'running' : 'paused')
  }

  return (
    <PaperPage
      title="结束这次专注？"
      description={
        elapsed
          ? '刚刚专注了 ' + duration(elapsed) + '，需要保存这段时间吗？'
          : '还没有计时，可以继续专注或直接结束。'
      }
      closeLabel="取消结束"
      open={!!confirm}
      onOpenChange={(open) => void change(open)}
      contentClassName="brief-session"
      trigger={
        <Button variant="ghost" className="finish" disabled={busy}>
          结束并记录
        </Button>
      }
    >
      {error && <p role="alert">{error}</p>}
      <div className="page-actions">
        <Button variant="ghost" disabled={busy} onClick={() => void clock.save({ ...data, active: null })}>
          不记录
        </Button>
        <Button disabled={busy || !elapsed} onClick={() => void clock.end()}>
          保存记录
        </Button>
        <Button
          variant="primary"
          disabled={busy}
          onClick={async () => {
            if (await clock.toggle()) setConfirm(null)
          }}
        >
          继续专注
        </Button>
      </div>
    </PaperPage>
  )
}

function PlanNote({ note }: { note: string }) {
  return (
    <PaperPage
      title="计划便签"
      description={note}
      contentClassName="focus-full-note"
      trigger={
        <Button variant="ghost" className="focus-note" aria-label="查看计划便签">
          <Bookmark />
          <span>{note}</span>
          <ChevronRight />
        </Button>
      }
    >
      {null}
    </PaperPage>
  )
}

function Minutes({
  value,
  onChange,
  busy,
  valid,
  start,
}: {
  value: string
  onChange: (value: string) => void
  busy: boolean
  valid: boolean
  start: () => void
}) {
  const [custom, setCustom] = useState(!presets.includes(Number(value)))
  const previous = useRef(value)
  const entry = useRef<HTMLInputElement>(null)
  const button = useRef<HTMLButtonElement>(null)
  function restore() {
    onChange(previous.current)
    const showInput = !presets.includes(Number(previous.current))
    setCustom(showInput)
    requestAnimationFrame(() => {
      if (showInput) entry.current?.select()
      else button.current?.focus()
    })
  }
  return (
    <div className="timer-options">
      <div className="segments" aria-label="时长（分钟）" role="group">
        {presets.map((n) => {
          const selected = !custom && Number(value) === n
          return (
            <button
              key={n}
              type="button"
              className="segment"
              data-state={selected ? 'on' : 'off'}
              aria-pressed={selected}
              disabled={busy}
              onClick={() => {
                setCustom(false)
                onChange(String(n))
              }}
            >
              {selected && <span className="selection" aria-hidden />}
              {n} 分
            </button>
          )
        })}
        {custom ? (
          <label className="minute-input segment">
            <span className="selection" aria-hidden />
            <input
              ref={entry}
              value={value}
              onChange={(e) => onChange(e.target.value)}
              type="number"
              inputMode="numeric"
              min="1"
              max="180"
              aria-label="自定分钟"
              aria-invalid={!valid}
              disabled={busy}
              onKeyDown={(e) => {
                if (e.nativeEvent.isComposing || e.keyCode === 229) return
                if (e.key === 'Escape') {
                  e.stopPropagation()
                  e.preventDefault()
                  restore()
                }
                if (e.key === 'Enter') start()
              }}
              onFocus={(e) => {
                if (valid) previous.current = value
                e.target.select()
              }}
            />
            分
          </label>
        ) : (
          <button
            ref={button}
            disabled={busy}
            type="button"
            className="segment"
            data-state="off"
            onClick={() => {
              setCustom(true)
              requestAnimationFrame(() => entry.current?.focus())
            }}
          >
            自定
          </button>
        )}
      </div>
      {!valid && <small role="alert">请输入 1 至 180 的整数</small>}
    </div>
  )
}

function dateLabel(day: string, today: string) {
  if (day === today) return ''
  if (day === shift(today, 1)) return '明天'
  return localDate(day).toLocaleDateString('zh-CN', { month: 'numeric', day: 'numeric' }) + ' '
}

// Look up a linked note by day AND UUID. Never infer it from the session label,
// including when opening a pre-link timer, renaming a task or crossing midnight.
function useLinkedPlan(link: PlanSource | undefined, { day, today, todayPlans, visible }: Props) {
  const [other, setOther] = useState<Day>()
  const date = link?.day
  const missing = date && date !== today && date !== day?.day ? date : undefined
  useEffect(() => {
    if (!missing || !visible) return
    let current = true
    void plans.read(missing).then(
      (page) => { if (current) setOther(page) },
      () => { if (current) setOther(undefined) },
    )
    return () => { current = false }
  }, [missing, visible])
  if (!link) return
  const items = day?.day === date ? day?.plans : date === today ? todayPlans : other?.day === date ? other?.plans : []
  return items?.find((item) => item.id === link.id)
}

export default function FocusPage(props: Props) {
  const { clock, day, featured, todayPlans = [], today } = props
  const { data, active, busy, error, ready, left } = clock
  const [label, setLabel] = useState('')
  const [picked, setPicked] = useState<PlanSource>()
  const [category, setCategory] = useState<string>()
  useCategoryChange(clock.categoryEdit, ({ from, to }) => setCategory(value => value === from ? to : value))
  const link = active ? active.source : picked
  const source = useLinkedPlan(link, props)
  const fromPlan = !!link && link.day === day?.day && link.id === featured?.id
  const note = source?.note.trim()
  const available = todayPlans.filter((item) => !item.completed && (link?.day !== today || item.id !== link.id))
  const suggestOpened = !!day && !!featured && !fromPlan
  const suggestion = suggestOpened ? featured : available[0]
  const suggestionDay = suggestOpened ? day.day : today
  function pick(value: string, plan?: Plan, date = today) {
    setLabel(value)
    setPicked(plan ? { id: plan.id, day: date } : undefined)
    if (plan || !value) setCategory(plan?.category)
  }
  const [typed, setTyped] = useState<string>()
  const amount = typed ?? String(clock.minutes)
  useEffect(() => {
    if (!props.visible || active) setTyped(undefined)
  }, [props.visible, active])
  const minutes = Number(amount)
  const valid = validMinutes(minutes)
  const paused = active?.resumedAt === null
  const deadline = active?.resumedAt ? time.format(active.resumedAt + active.remainingMs) : ''
  const scene = props.scene === 'personal' ? props.scene : skins.find(s => s.key === props.scene)?.key ?? 'paper'
  const progress = active ? 1 - left / (data.minutes * 60_000) : 0
  const display = active ? left : valid ? minutes * 60_000 : 0
  function start() {
    if (valid) void clock.start(label, minutes, source ? picked : undefined, category)
  }

  return (
    <section className={'spread focus-page' + (active ? ' running' : '')} aria-label="专注计时">
      <div className="leaf watch-leaf">
        <div className="coastal-clock" data-scene={scene} style={{ '--dusk': progress } as CSSProperties}>
          <div className="sky-time">
            <span role="timer" aria-label="剩余时间">
              {Array.from(displayTime(display), (digit, i) => (
                <span key={i} className={digit === ':' ? 'colon' : undefined}>
                  {digit}
                </span>
              ))}
            </span>
            <span>{!active ? '准备专注' : !left ? '专注时间到' : paused ? '已暂停' : '专注中　·　' + deadline + ' 结束'}</span>
          </div>
          <Seascape scene={scene} dark={props.dark} progress={progress} paused={!props.visible || paused || !active} />
        </div>
        {ready && <FocusSounds audio={clock.ambience} visible={props.visible} />}
      </div>
      <div className="leaf focus-controls">
        {error && (
          <div role="alert">
            {error}
            <Button variant="ghost" disabled={busy} onClick={() => void clock.load()}>
              重新读取
            </Button>
          </div>
        )}
        {ready ? (
          <>
            <div className="focus-setup">
              <div className="section-head">
                <h2>专注事项</h2>
                <CategoryPicker clock={clock} label="专注分类" value={active ? active.category : category}
                  onChange={next => {
                    if (!active) return setCategory(next)
                    const current = clock.read().data
                    if (current.active !== active) return Promise.resolve(false)
                    return clock.save({ ...current, active: { ...active, category: next } })
                  }} />
                <span className="rule" />
                {active && props.openMini && (
                  <Button variant="ghost" className="float-trigger" aria-label="打开专注小窗"
                    title="打开置顶小窗" disabled={busy} onClick={props.openMini}>
                    <PictureInPicture2 /><span>小窗</span>
                  </Button>
                )}
                <Reminders clock={clock} />
              </div>
              {active ? (
                <>
                  <motion.h1
                    layoutId={props.visible && fromPlan ? 'next-focus' : undefined}
                    transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
                    title={active.label}
                  >
                    {active.label}
                  </motion.h1>
                  {note && <PlanNote note={note} />}
                  <div className="focus-elapsed">
                    <span>
                      已专注 <b>{progress > 0 ? duration(data.minutes * 60_000 - left) : '0 秒'}</b>
                    </span>
                    <span>共 {data.minutes} 分钟</span>
                    <span aria-hidden className="elapsed-track">
                      <span style={{ transform: `scaleX(${progress})` }} />
                    </span>
                  </div>
                  <div className="focus-buttons">
                    <Button
                      variant="primary"
                      className="pause"
                      disabled={busy}
                      onClick={() => void clock.toggle()}
                    >
                      {paused ? <Play fill="currentColor" /> : <Pause fill="currentColor" />}
                      {paused ? '继续' : '暂停'}
                    </Button>
                    <Finish clock={clock} />
                  </div>
                </>
              ) : (
                <>
                  <div className="write-item">
                    <PenLine />
                    <Input
                      maxLength={120}
                      aria-label="专注事项"
                      placeholder="这次想专注做什么？"
                      disabled={busy}
                      value={label}
                      onChange={(e) => pick(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && !e.nativeEvent.isComposing && e.keyCode !== 229) start()
                      }}
                    />
                    {!!label && (
                      <Button variant="ghost" aria-label="清空专注事项" disabled={busy} onClick={() => pick('')}>
                        <X />
                      </Button>
                    )}
                  </div>
                  {(note || suggestion) && (
                    <div className="focus-suggestions">
                      {note ? (
                        <PlanNote note={note} />
                      ) : (
                        suggestion && (
                          <Button
                            variant="ghost"
                            className="use-plan"
                            disabled={busy}
                          onClick={() => pick(suggestion.title, suggestion, suggestionDay)}
                          >
                            <CornerDownRight />
                            带入{dateLabel(suggestionDay, today)}计划 <span>{suggestion.title}</span>
                          </Button>
                        )
                      )}
                      {available.some((item) => note || item.id !== suggestion?.id) && (
                        <PaperPopover
                          label="今日待专注"
                          trigger={
                            <Button variant="ghost" className="choose-plan" disabled={busy}>
                              <ListTodo />
                              今日计划
                            </Button>
                          }
                        >
                          <p className="popover-title">今日待专注</p>
                          {available.map((item) => (
                            <ClosePopover key={item.id} asChild>
                              <button
                                type="button"
                                className="menu-item focus-option"
                                onClick={() => pick(item.title, item)}
                              >
                                {item.title}
                              </button>
                            </ClosePopover>
                          ))}
                        </PaperPopover>
                      )}
                    </div>
                  )}
                  <Minutes
                    key={String(props.visible)}
                    value={amount}
                    onChange={(value) => {
                      setTyped(value)
                      clock.selectMinutes(Number(value))
                    }}
                    busy={busy}
                    valid={valid}
                    start={start}
                  />
                  <Button variant="primary" disabled={busy || !valid} className="pause" onClick={start}>
                    <Play fill="currentColor" />
                    开始专注
                  </Button>
                </>
              )}
            </div>
            <FocusStats {...props} category={active ? active.category : category} />
          </>
        ) : (
          busy && <p role="status">正在读取计时…</p>
        )}
      </div>
    </section>
  )
}
