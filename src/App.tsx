import { useEffect, useLayoutEffect, useRef, useState, type ComponentProps } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import { BookOpen, CalendarHeart, ListChecks, Moon, Sun, Timer } from 'lucide-react'
import { Button } from '../controls/src/components/ui/fields'
import { Toaster } from '../controls/src/components/ui/layers'
import { Masthead } from '../controls/src/Masthead'
import Calendar from './components/Calendar'
import PageTurn, { type TurnCommand } from './components/PageTurn'
import { openNotebook } from './platform/notebook'
import { plans } from './platform/plans'
import type { Day } from './features/plans/model'
import PostcardProvider from './features/postcards/Postcards'
import { PlacesProvider } from './features/notebook/Places'
import { useCapture } from './features/plans/useCapture'
import { usePlanner, view } from './features/plans/usePlanner'
import { dayKey } from './features/plans/calendar'
import DayPlans from './features/plans/DayPlans'
import { PlanningContext, useSchedule } from './features/schedule/useSchedule'
import { DailyDeadlines, PeriodBar } from './features/schedule/PeriodBar'
import { ScheduleSpread } from './features/schedule/ScheduleSpread'
import { ScheduleDialog } from './features/schedule/ScheduleDialog'
import { dueOn } from './features/schedule/model'
import { useFocus } from './features/focus/useFocus'
import { displayTime } from './features/focus/timer'
import { useMini } from './features/focus/useMini'
import FocusPage from './features/focus/FocusPage'
import type { HistoryRequest } from './features/focus/FocusStats'
import JournalPage from './features/journal/JournalPage'
import LifePage from './features/life/LifePage'
import { useLife } from './features/life/useLife'
import NotebookSettings, { useNotebook } from './features/notebook/Notebook'
import WeekReview from './features/notebook/WeekReview'
import BookCover from './features/notebook/BookCover'
import MorningDesk, { useDeskCard } from './features/notebook/MorningDesk'
import { jacketFor } from './features/notebook/jackets'
import SkinStudio, { useSkinEditor } from './features/skins/SkinStudio'
import { photoStyle } from './features/skins/appearance'
import { usePhotoPalette } from './features/skins/palette'

const sections = [
  ['plans', '日程', ListChecks, '安排日、周、月和年计划'],
  ['focus', '心流', Timer, '专注计时与环境声'],
  ['journal', '手记', BookOpen, '写日记与收集照片'],
  ['life', '岁时', CalendarHeart, '日子与提醒'],
] as const
type Section = (typeof sections)[number][0]

// The leaf underneath a drag is a read-only instance of the destination view.
// Its own read can never replace the active editor, even if the drag is reversed.
function Underleaf({ day, planner, ...props }: ComponentProps<typeof DayPlans> & { day: string }) {
  const staged = usePlanner(plans, day)
  useEffect(() => {
    void staged.open(day)
  }, [day, staged.open])
  const cached = planner.drafts[day]
  const preview = { ...staged, ...view({ ...staged.read(), drafts: cached ? { [day]: cached } : staged.drafts }) }
  return <DayPlans {...props} planner={preview} preview />
}

function useTheme(skin: string) {
  const key = 'daybreak.theme.' + skin
  const [choice, setChoice] = useState<Record<string, string>>({})
  const [night, setNight] = useState(() => matchMedia('(prefers-color-scheme: dark)').matches)
  useEffect(() => {
    const media = matchMedia('(prefers-color-scheme: dark)')
    const sync = () => setNight(media.matches)
    media.addEventListener('change', sync)
    return () => media.removeEventListener('change', sync)
  }, [])
  const mode = choice[key] ?? localStorage.getItem(key)
  const dark = mode ? mode === 'dark' : night || skin === 'forest' || skin === 'cinema'
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light'
    document.documentElement.dataset.skin = skin
  }, [dark, skin])
  function toggle() {
    const next = dark ? 'light' : 'dark'
    localStorage.setItem(key, next)
    setChoice({ ...choice, [key]: next })
  }
  return { dark, toggle }
}

export default function App() {
  const [today, setToday] = useState(() => dayKey(new Date()))
  const [first, setFirst] = useState('')
  const [failed, setFailed] = useState(false)
  const [closed, setClosed] = useState(false)
  const [peeling, setPeeling] = useState(false)
  const [viaCard, setViaCard] = useState(false)
  const card = useDeskCard()
  const [panel, setPanel] = useState<Section>('plans')
  const editor = useSkinEditor()
  const { value: appearance, targets, preview } = editor
  const [history, setHistory] = useState<HistoryRequest>()
  const [dirty, setDirty] = useState<string[]>([])
  const { dark, toggle } = useTheme(appearance.skin)
  const background = targets.background
  const tone = usePhotoPalette(targets.personal?.src)
  const planner = usePlanner(plans, today)
  const clock = useFocus(planner.editCategories)
  const { selected, open } = planner
  const added = useCapture(planner)
  // The open spread may show tomorrow. Keep the focus queue tied to the local day.
  const [todayPage, setTodayPage] = useState<Day>()
  const readingToday = planner.current?.day === today
  useEffect(() => {
    if (panel !== 'focus' || readingToday || closed) return
    let cancelled = false
    void plans.read(today).then(
      (day) => {
        if (!cancelled) setTodayPage(day)
      },
      () => {
        if (!cancelled) setTodayPage(undefined)
      },
    )
    return () => {
      cancelled = true
    }
  }, [today, panel, readingToday, closed, added, clock.categoryEdit])
  const todayPlans = readingToday ? planner.rows : todayPage?.day === today ? todayPage.plans : []
  const book = useNotebook()
  const life = useLife()
  const openMini = useMini(clock, { skin: appearance.skin, dark, tone }, () => {
    setClosed(false)
    setHistory(undefined)
    setPanel('focus')
  })
  const turner = useRef<TurnCommand | null>(null)
  const schedule = useSchedule(planner, clock, today, first, life.events, added, dir => turner.current?.(dir), event => {
    if (!life.editing) life.edit(event)
    setPanel('life')
  })
  const busy = planner.busy || schedule.busy
  const period = panel === 'plans' ? schedule.period : 'day'
  const [hasOpened, setHasOpened] = useState(false)
  const reduced = useReducedMotion()
  const dated = panel === 'plans' || panel === 'journal'
  const readable = !closed || peeling

  async function init() {
    setFailed(false)
    try {
      const origin = await openNotebook(today)
      setClosed(origin.fresh && !localStorage.getItem('daybreak.visited'))
      setFirst(origin.firstDay)
      await open(today < origin.firstDay ? origin.firstDay : today)
    } catch {
      setFailed(true)
    }
  }
  useEffect(() => {
    void init()
    const update = () => setToday(dayKey(new Date()))
    const interval = setInterval(update, 30_000)
    window.addEventListener('focus', update)
    return () => {
      clearInterval(interval)
      window.removeEventListener('focus', update)
    }
  }, [])
  function select(day: string) {
    if (!busy && day >= first && day <= '2100-12-31' && day !== selected) void open(day)
  }
  function closeBook() {
    if (busy || closed) return
    turner.current?.('cover')
  }
  function visit(day: string, fromCard = false) {
    setHasOpened(true)
    setPeeling(false)
    setViaCard(false)
    setClosed(!day)
    if (fromCard) {
      schedule.setPeriod('day')
      setPanel('plans')
      select(today)
    } else if (day) select(day)
  }
  if (!first)
    return (
      <div className="workspace">
        {failed ? (
          <p className="boot-failed" role="alert">
            手帐未能打开，请检查存储位置或更新应用。<Button onClick={init}>重试</Button>
          </p>
        ) : (
          <p role="status">正在翻开手帐…</p>
        )}
      </div>
    )

  function calendar(day: string, preview = false, agenda = false) {
    const due = agenda ? dueOn(schedule.data?.goals ?? [], day) : []
    return (
      <Calendar
        first={first}
        tools={agenda && <PeriodBar period="day" />}
        deadlines={due.length ? <DailyDeadlines goals={due} /> : null}
        selected={day}
        today={today}
        busy={!preview && busy}
        events={life.events}
        select={select}
        cover={closeBook}
        life={schedule.showEvent}
      />
    )
  }
  const planProps: ComponentProps<typeof DayPlans> = {
    planner,
    calendar: calendar(selected, false, true),
    today,
    first,
    skin: appearance.skin,
    photoProof: preview === 'spread' && !!(targets.card || background?.presentation),
    backdrop: background?.presentation ? background : null,
    dark,
    timer: clock,
    begin: async (item, minutes) => {
      setHistory(undefined)
      if (!clock.active && !(await clock.start(item.title, minutes, { id: item.id, day: selected }, item.category))) return
      setPanel((current) => (current === 'plans' ? 'focus' : current))
    },
    resume: () => setPanel('focus'),
    backup: () => book.setSection('backup'),
    next: () => turner.current?.(1),
  }
  const jacket = jacketFor(appearance.skin, book.data.jacket)
  const bookmark = hasOpened || !closed ? { panel, day: dated ? selected : undefined } : undefined
  const timer = clock.active ? { left: clock.left ? displayTime(clock.left) : '', paused: clock.active.resumedAt === null }
    : clock.finished ? { left: '', paused: false } : undefined
  const canVisitToday = today >= first && today <= '2100-12-31'
  const showCard = card.visible && canVisitToday
  const openToday = () => turner.current?.('today')
  const coverBusy = busy || book.busy || book.processing
  const coverPhoto = targets.cover?.src ?? book.data.cover
  const linkedCover = {
    book, today, first, skin: appearance.skin, bookmark, timer, card,
    linked: targets.cover,
    onToday: !showCard && canVisitToday && (panel !== 'plans' || period !== 'day' || selected !== today) ? openToday : undefined,
    unlink: async () => {
      const photo = editor.data.photo
      if (!photo || editor.busy) return false
      if (!editor.ready) {
        await editor.load()
        return false
      }
      return editor.save({ ...editor.data, photo: { ...photo, presentation: { mode: 'personal', cover: false } } })
    },
  }
  function journal(day: string, visible: boolean, preview = false) {
    return (
      <JournalPage
        key={day}
        day={day}
        today={today}
        calendar={visible || preview ? calendar(day, preview) : null}
        select={select}
        visible={visible}
        font={book.font}
        onFont={book.updateFont}
        onDirty={(changed) => {
          if (!preview)
            setDirty((days) =>
              days.includes(day) === changed ? days : changed ? [...days, day] : days.filter((d) => d !== day),
            )
        }}
      />
    )
  }
  const showingJournal = readable && panel === 'journal'
  const previewCover = preview === 'cover' && !closed
  const covered = closed || previewCover
  const previewPlans = (viaCard || (preview === 'spread' && !!(targets.card || background)))
    && (panel !== 'plans' || period !== 'day' || selected !== today)
  const journalDays = showingJournal && !dirty.includes(selected) ? [...dirty, selected] : dirty
  const animate = reduced || peeling ? false : { opacity: 0, y: 5 }
  const workspace = (
    <div className="workspace" data-closed={covered || undefined} data-card={previewCover ? 'proof' : showCard ? 'show' : 'hide'}>
      {background && (
        <div className="paper-photo" data-scene={background.presentation ? '' : undefined} aria-hidden style={{ opacity: background.opacity / 100 }}>
          <img src={background.src} style={photoStyle(background)} alt="" />
        </div>
      )}
      <MorningDesk today={today} closed={closed && !peeling} visible={showCard && !previewCover} disabled={coverBusy} onToday={openToday} />
      <header className={'desk-nav' + (covered ? ' covered' : '')} inert={closed}>
        <div className="desk-home">
          <Masthead />
          <Button className="cover-trigger" variant="ghost" aria-label="合上手帐" title="合上手帐，再翻开回到此页"
            disabled={busy} onClick={closeBook}>
            <span className="mini-cover" aria-hidden data-jacket={jacket}>
              {coverPhoto && <img src={coverPhoto} alt="" />}
            </span>
            <span>合上<span className="close-long">手帐</span></span>
          </Button>
        </div>
        <nav className="tabs" aria-label="手帐分区">
          {sections.map(([id, label, Icon, description]) => (
            <button
              key={id}
              className="tab"
              data-page={id}
              title={description}
              aria-description={description}
              aria-current={panel === id ? 'page' : undefined}
              onClick={() => setPanel(id)}
            >
              {panel === id && (
                <motion.span
                  className="tab-paper"
                  aria-hidden
                  layoutId={reduced ? undefined : 'current-tab'}
                  transition={{ type: 'spring', stiffness: 590, damping: 42, mass: 0.75 }}
                />
              )}
              <Icon />
              {label}
              {id === 'focus' && clock.active && (
                <i className="status-dot" title={clock.active.resumedAt ? '计时中' : '已暂停'} />
              )}
            </button>
          ))}
        </nav>
        <div className="desk-tools">
          <WeekReview
            today={today}
            first={first}
            sessions={clock.data.records}
            onVisit={(day, section, period = 'day') => {
              setHistory(section === 'focus' ? { day, period } : undefined)
              if (section === 'plans') schedule.setPeriod('day')
              select(day)
              setPanel(section)
            }}
          />
          <span className="tool-divider" aria-hidden />
          <SkinStudio editor={editor} />
          <Button
            variant="ghost"
            aria-label={dark ? '切换到浅色' : '切换到深色'}
            title={dark ? '切换到浅色' : '切换到深色'}
            onClick={toggle}
          >
            {dark ? <Sun /> : <Moon />}
          </Button>
          <NotebookSettings
            book={book}
            today={today}
            hasDraft={planner.hasDraft || !!clock.active || !!life.editing || dirty.length > 0}
            updateBlock={
              clock.active ? '请先结束本次专注，再重启更新。'
                : life.editing ? '请先保存或取消正在编辑的日子。'
                : dirty.length ? '请等日记保存完成后再更新。'
                : Object.values(planner.statuses).some((s) => s === 'failed' || s === 'conflict')
                  ? '有计划草稿未能保存，请先处理。'
                : busy || clock.busy || life.busy || book.busy || book.processing ||
                    Object.values(planner.statuses).includes('saving')
                  ? '正在保存手帐，请稍候。' : ''
            }
          />
        </div>
      </header>
      <div className="book" data-jacket={jacket}>
        <main className={'paper' + (covered ? ' closed' : '')}>
          {closed && <BookCover {...linkedCover} onTurn={() => turner.current?.(1)} />}
          {previewCover && <BookCover {...linkedCover} preview />}
          <PageTurn
            key={panel + period + closed}
            period={period}
            control={turner}
            dated={dated}
            day={selected}
            first={first}
            closed={closed}
            busy={closed ? coverBusy : busy}
            onVisit={visit}
            onPeel={(turning, today) => {
              setPeeling(turning)
              setViaCard(turning && today)
            }}
            preview={(day) =>
              day ? (
                <div className="page-contents">
                  <i className="ribbon" aria-hidden />
                  <div className="chapter">
                    {panel === 'journal' ? (
                      journal(day, false, true)
                    ) : period !== 'day' ? (
                      <ScheduleSpread {...planProps} key={day} day={day} preview />
                    ) : (
                      <Underleaf key={day} {...planProps} calendar={calendar(day, true, true)} day={day} />
                    )}
                  </div>
                </div>
              ) : (
                <BookCover {...linkedCover} preview />
              )
            }
          />
          <div className="page-contents" inert={closed}>
            {readable && <i className="ribbon" aria-hidden />}
            {previewPlans && (
              <div className="chapter">
                <Underleaf {...planProps} calendar={calendar(today, true, true)} day={today} />
              </div>
            )}
            {readable && panel === 'plans' && (
              <motion.div
                className="chapter"
                hidden={previewPlans}
                initial={animate}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.16 }}
              >
                {period === 'day'
                  ? <DayPlans key={selected} {...planProps} />
                  : <ScheduleSpread {...planProps} day={selected} />}
              </motion.div>
            )}
            <motion.div
              className="chapter"
              hidden={previewPlans || !readable || panel !== 'focus'}
              initial={false}
              animate={panel === 'focus' || reduced ? { opacity: 1, y: 0 } : { opacity: 0, y: 8 }}
              transition={{ duration: 0.2 }}
            >
              <FocusPage
                scene={targets.personal ? 'personal' : appearance.skin}
                dark={dark}
                visible={!closed && panel === 'focus'}
                clock={clock}
                openMini={openMini}
                today={today}
                day={planner.current}
                featured={planner.featured}
                todayPlans={todayPlans}
                first={first}
                history={history}
                onVisited={() => setHistory(undefined)}
              />
            </motion.div>
            {journalDays.map((day) => (
              <div className="chapter" key={'journal:' + day} hidden={previewPlans || !showingJournal || day !== selected}>
                {book.error && (
                  <div role="alert">
                    {book.error}
                    <Button variant="ghost" onClick={() => void book.load()}>
                      重新读取
                    </Button>
                  </div>
                )}
                {journal(day, showingJournal && day === selected)}
              </div>
            ))}
            {panel === 'life' && (
              <motion.div
                className="chapter"
                hidden={!readable || previewPlans}
                initial={animate}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.18 }}
              >
                <LifePage book={life} today={today} />
              </motion.div>
            )}
          </div>
          {clock.notice && !closed && !previewCover && (
            <div className="finish-notice" role="status">
              <span>{clock.notice}</span>
              {clock.finished && (
                <Button
                  variant="ghost"
                  disabled={clock.busy || !clock.ready}
                  onClick={async () => {
                    const last = clock.finished
                    if (last && await clock.start(last.label, 10, last.source, last.category)) setPanel('focus')
                  }}
                >
                  再专注 10 分钟
                </Button>
              )}
              {clock.finished?.source && (
                <Button variant="ghost" disabled={busy} onClick={() => {
                  schedule.setPeriod('day')
                  select(clock.finished!.source!.day)
                  setPanel('plans')
                  clock.clearNotice()
                }}>
                  回到计划
                </Button>
              )}
              <Button variant="ghost" onClick={clock.clearNotice}>
                知道了
              </Button>
            </div>
          )}
        </main>
      </div>
      <ScheduleDialog />
      <Toaster dark={dark} />
    </div>
  )
  return (
    <PostcardProvider today={today} selected={selected} events={life.events} photo={targets.card} visit={visit}
      previewing={!!editor.draft || !editor.ready} previewCard={editor.previewCard}>
      <PlanningContext.Provider value={schedule}>
        <PlacesProvider enabled={!closed}>{workspace}</PlacesProvider>
      </PlanningContext.Provider>
    </PostcardProvider>
  )
}
