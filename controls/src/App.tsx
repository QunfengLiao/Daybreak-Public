import { Masthead } from './Masthead'
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import {
  Bell, BellOff, Bookmark, CalendarDays, CalendarRange, Check, ChevronDown, Clock3, Monitor,
  Moon, PanelRightOpen, Pause, PenLine, Play, RotateCcw, Sun, PanelsTopLeft, MessageCircle,
} from 'lucide-react'
import { toast } from 'sonner'
import { Button, Input, Segmented, Switch, Textarea } from './components/ui/fields'
import { ClosePage, ClosePopover, PaperPage, PaperPopover, SelectField, Toaster } from './components/ui/layers'
import { displayTime, remaining, type Timer } from '../../src/features/focus/timer'
import Coast, { WestCoast } from './Coast'
import './controls.css'
import './book.css'
import './layers.css'

const states = [
  { value: 'live', label: '默认' }, { value: 'hover', label: '悬停' },
  { value: 'press', label: '按下' }, { value: 'focus', label: '聚焦' },
  { value: 'disabled', label: '禁用' },
] as const
const themes = [
  { value: 'light', label: '浅色', icon: <Sun />, iconOnly: true },
  { value: 'dark', label: '深色', icon: <Moon />, iconOnly: true },
] as const
const fonts = { serif: '宋体', sans: '黑体' } as const
const years = Array.from({ length: 11 }, (_, i) => (2026 + i) + ' 年')
const durations = [5, 15, 25, 45, 60, 90].map(m => m + ' 分钟')
const sample = { title: '去海边看一次日出', note: '带上相机和那本没读完的书。\n回来的路上，去巷口吃早餐。' }

function Heading({ n, children, trailing }: { n:string; children:ReactNode; trailing?:ReactNode }) {
  return <div className="section-head">
    <h2><i aria-hidden="true">{n}</i>{children}</h2>
    <span className="rule" />{trailing}
  </div>
}

function App() {
  const [mode, setMode] = useState<typeof states[number]['value']>('live')
  const [theme, setTheme] = useState<'light'|'dark'>(() =>
    window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
  const dark = theme === 'dark'
  const disabled = mode === 'disabled'
  const [font, setFont] = useState<keyof typeof fonts>('serif')
  const [draft, setDraft] = useState(sample)
  const [saved, setSaved] = useState(sample)
  const [star, setStar] = useState(false)
  const [year, setYear] = useState('2026 年')
  const [calendar, setCalendar] = useState('公历')
  const [sound, setSound] = useState('响铃')
  const [notify, setNotify] = useState(true)
  const [duration, setDuration] = useState('25 分钟')
  const [timer, setTimer] = useState<Timer | null>(null)
  const [now, setNow] = useState(Date.now)
  const [error, setError] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const seconds = parseInt(duration) * 60
  const left = timer ? remaining(timer, now) : seconds * 1000
  const running = timer !== null && timer.resumedAt !== null
  const message = (value:string) => toast.success(value, { id: 'feedback' })

  useLayoutEffect(() => { document.documentElement.dataset.theme = theme }, [theme])
  useEffect(() => {
    if (!running || !timer) return
    const tick = () => {
      const time = Date.now()
      setNow(time)
      if (remaining(timer, time) === 0) {
        setTimer(null)
        message('本次专注已结束')
      }
    }
    const interval = window.setInterval(tick, 250)
    return () => window.clearInterval(interval)
  }, [timer, running])

  function valid() {
    if (draft.title.trim()) return true
    setError(true)
    input.current?.focus()
    return false
  }
  function save() {
    if (!valid()) return
    setSaved(draft)
    message('已保存到本次预览')
  }
  function toggleTimer() {
    if (!timer && !valid()) return
    const time = Date.now()
    setNow(time)
    setTimer({
      label: timer?.label ?? draft.title,
      resumedAt: running ? null : time,
      remainingMs: timer ? remaining(timer, time) : seconds * 1000,
    })
  }
  function revert() {
    setDraft(saved)
    setError(false)
    message('已恢复上次保存的内容')
  }
  function reset() {
    setSaved(sample)
    setDraft(sample)
    setStar(false)
    setError(false)
    setFont('serif')
    setCalendar('公历')
    setYear('2026 年')
    setNotify(true)
    setSound('响铃')
    setDuration('25 分钟')
    setTimer(null)
    message('已还原初始样本')
  }

  return <main className="desk">
    <header className="toolbar">
      <h1><Masthead label="控件手册" /></h1>
      <Segmented label="预览状态" className="states" value={mode} onChange={setMode} options={states} />
      <Segmented label="外观" className="themes" value={theme} onChange={setTheme} options={themes} />
    </header>

    <article aria-label="手帐控件试用" className="book" data-preview={mode}>
      <div className="leaf left">
        <section className="writing">
          <Heading n="01" trailing={
            <PaperPopover label="选择字体" trigger={
              <Button variant="ghost" disabled={disabled} className="font-choice" aria-label="字体">
                <span aria-hidden="true">Aa</span>{fonts[font]}<ChevronDown className="chevron" />
              </Button>}>
              <p className="popover-title">书写字体</p>
              {(['serif','sans'] as const).map(f => <ClosePopover asChild key={f}>
                <button type="button" className="menu-item" data-font={f} aria-pressed={font === f} onClick={() => setFont(f)}>
                  <span>晨光 · {fonts[f]}</span>{font === f && <Check />}
                </button>
              </ClosePopover>)}
            </PaperPopover>}>写下计划</Heading>
          <div className="form" data-font={font}>
            <label htmlFor="plan">计划名称</label>
            <div className="title-line">
              <PenLine aria-hidden="true" />
              <Input ref={input} id="plan" disabled={disabled} maxLength={80} value={draft.title}
              aria-invalid={error} aria-describedby={error ? 'missing' : undefined} autoComplete="off"
              placeholder="写下想完成的一件事" onChange={e => { setDraft({ ...draft, title: e.target.value }); setError(false) }}
              onKeyDown={e => {
                if (e.key === 'Enter' && !e.nativeEvent.isComposing && e.keyCode !== 229) save()
              }} />
            </div>
            {error && <span id="missing" role="alert">请先写下计划名称</span>}
            <label htmlFor="note">便签</label>
            <Textarea id="note" rows={2} maxLength={180} value={draft.note} disabled={disabled}
              placeholder="留一句话给自己…" onChange={e => setDraft({ ...draft, note: e.target.value })} />
          </div>
        </section>
        <section className="actions">
          <Heading n="02" trailing={
            timer ? <span className="countdown" role="timer" aria-label="剩余时间">{displayTime(left)}</span> :
            <SelectField label="专注时长" icon={<Clock3 />} options={durations} value={duration}
              className="time-picker" disabled={disabled} onChange={setDuration} />}>{timer ? running ? '专注中' : '已暂停' : '专注操作'}</Heading>
          <div className="action-row">
            <Button variant="primary" disabled={disabled} onClick={toggleTimer}>
              {running ? <Pause fill="currentColor" /> : <Play fill="currentColor" />}
              {running ? '暂停' : timer ? '继续' : '开始专注'}
            </Button>
            <Button disabled={disabled} onClick={save}>保存</Button>
            <Button variant="ghost" disabled={disabled} onClick={timer ? () => setTimer(null) : revert}>
              {timer ? '结束' : '取消'}
            </Button>
            <Button variant="icon" disabled={disabled} aria-label="收藏计划" aria-pressed={star}
              onClick={() => { setStar(!star); message(star ? '已取消收藏' : '已收藏这条计划') }}>
              <Bookmark fill={star ? 'currentColor' : 'none'} />
            </Button>
          </div>
          {timer && <progress value={1 - left / (seconds * 1000)} aria-label="专注进度" />}
        </section>
        <WestCoast dark={dark} />
      </div>
      <div className="leaf right">
        <div className="ribbon" aria-hidden="true"/>
        <section className="preferences">
          <Heading n="03">偏好设置</Heading>
          <div className="setting">
            <span><CalendarDays />手帐年份</span>
            <SelectField label="手帐年份" value={year} options={years} onChange={setYear} disabled={disabled} />
          </div>
          <div className="setting">
            <span><CalendarRange />历法</span>
            <Segmented label="历法" disabled={disabled} value={calendar} onChange={setCalendar}
              options={[{value:'公历', label:'公历'}, {value:'农历', label:'农历'}]} />
          </div>
          <div className="setting">
            <span><Bell />到时提醒</span>
            <Segmented label="到时提醒" disabled={disabled} value={sound} onChange={setSound}
              options={[{value:'响铃', label:'响铃', icon:<Bell />}, {value:'静默', label:'静默', icon:<BellOff />}]} />
          </div>
          <label className="setting">
            <span><Monitor />桌面通知</span>
            <Switch aria-label="桌面通知" checked={notify} disabled={disabled} onCheckedChange={setNotify}/>
          </label>
        </section>
        <section className="feedback">
          <Heading n="04">浮层与提示</Heading>
          <div className="layer-row">
            <PaperPage title="还原手册样本？" description="将清除本次试写和计时，恢复初始内容与偏好。"
              trigger={<Button disabled={disabled}><PanelsTopLeft />对话框</Button>}>
              <div className="page-actions">
                <ClosePage asChild><Button variant="ghost">取消</Button></ClosePage>
                <ClosePage asChild><Button variant="primary" onClick={reset}><RotateCcw />还原</Button></ClosePage>
              </div>
            </PaperPage>
            <PaperPage sheet title="我的手帐" description="本次预览中保存的计划与当前偏好。" trigger={
              <Button disabled={disabled}><PanelRightOpen />侧页抽屉</Button>}>
              <h3 data-font={font}>{saved.title}</h3>
              <p className="copy" data-font={font}>{saved.note}</p>
              <dl>{[['手帐年份', year], ['历法', calendar], ['到时提醒', sound], ['桌面通知', notify ? '开启' : '关闭'],
                ['专注时长', duration]].map(([label, text]) =>
                <div key={label}><dt>{label}</dt><dd>{text}</dd></div>)}</dl>
              <Coast dark={dark} />
            </PaperPage>
            <Button disabled={disabled} onClick={() => toast.info('新的一页，从这里开始。', { id: 'feedback' })}>
              <MessageCircle />轻提示
            </Button>
          </div>
        </section>
        <Coast dark={dark} />
      </div>
    </article>
    <footer>仅供试用，修改不会写入手帐或发送系统通知。</footer>
    <Toaster dark={dark} />
  </main>
}

export default App
