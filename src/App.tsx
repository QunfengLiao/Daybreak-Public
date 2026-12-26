import { useEffect, useLayoutEffect, useRef, useState, type ComponentProps } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import { BookOpen, CalendarHeart, ListChecks, Moon, Sun, Timer } from 'lucide-react'
import { Button } from '../controls/src/components/ui/fields'
import { Toaster } from '../controls/src/components/ui/layers'
import { Masthead } from '../controls/src/Masthead'
import Calendar from './components/Calendar'
import PageTurn from './components/PageTurn'
import { openNotebook } from './platform/notebook'
import { plans } from './platform/plans'
import type { Day } from './features/plans/model'
import PostcardProvider from './features/postcards/Postcards'
import { PlacesProvider } from './features/notebook/Places'
import { useCapture } from './features/plans/useCapture'
import { usePlanner, view } from './features/plans/usePlanner'
import { dayKey } from './features/plans/calendar'
import DayPlans from './features/plans/DayPlans'
import { useFocus } from './features/focus/useFocus'
import { useMini } from './features/focus/useMini'
import FocusPage from './features/focus/FocusPage'
import JournalPage from './features/journal/JournalPage'
import LifePage from './features/life/LifePage'
import { useLife } from './features/life/useLife'
import Notebook, { useNotebook } from './features/notebook/Notebook'
import BookCover from './features/notebook/BookCover'
import SkinStudio, { useSkinEditor } from './features/skins/SkinStudio'
import { photoStyle } from './features/skins/appearance'
import { usePhotoPalette } from './features/skins/palette'

const sections = [
  ['plans', '计划', ListChecks],
  ['focus', '专注', Timer],
  ['journal', '日记', BookOpen],
  ['life', '生活', CalendarHeart],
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
  const [panel, setPanel] = useState<Section>('plans')
  const editor = useSkinEditor()
  const { value: appearance, targets, preview } = editor
  const [history, setHistory] = useState('')
  const [dirty, setDirty] = useState<string[]>([])
  const { dark, toggle } = useTheme(appearance.skin)
  const background = targets.background
  usePhotoPalette(targets.personal?.src)
  const planner = usePlanner(plans, today)
  const { selected, busy, open } = planner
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
  }, [today, panel, readingToday, closed, added])
  const todayPlans = readingToday ? planner.rows : todayPage?.day === today ? todayPage.plans : []
  const book = useNotebook()
  const life = useLife()
  const clock = useFocus()
  const openMini = useMini(clock, dark, () => {
    setClosed(false)
    setHistory('')
    setPanel('focus')
  })
  const turner = useRef<((dir: number) => void) | null>(null)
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
    if (dated && selected === first) {
      turner.current?.(-1)
      return
    }
    if (!dated) setPanel('plans')
    setClosed(true)
    select(first)
  }
  function visit(day: string) {
    setPeeling(false)
    setClosed(!day)
    if (day) select(day)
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

  function calendar(day: string) {
    return (
      <Calendar
        first={first}
        selected={day}
        today={today}
        busy={busy}
        events={life.events}
        select={select}
        cover={closeBook}
        life={(event) => {
          if (!life.editing) life.edit(event)
          setPanel('life')
        }}
      />
    )
  }
  const planProps: ComponentProps<typeof DayPlans> = {
    planner,
    calendar: calendar(selected),
    today,
    first,
    skin: appearance.skin,
    photoProof: preview === 'spread' && !!targets.card,
    dark,
    timer: clock,
    begin: async (item, minutes) => {
      setHistory('')
      if (!clock.active && !(await clock.start(item.title, minutes, { id: item.id, day: selected }))) return
      setPanel((current) => (current === 'plans' ? 'focus' : current))
    },
    resume: () => setPanel('focus'),
    backup: () => book.setSection('backup'),
    next: () => turner.current?.(1),
  }
  const cover = { book, today, first }
  const linkedCover = {
    ...cover,
    linked: targets.cover,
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
        calendar={visible || preview ? calendar(day) : null}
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
  const previewPlans = preview === 'spread' && !!(targets.card || background) && (panel !== 'plans' || selected !== today)
  const journalDays = showingJournal && !dirty.includes(selected) ? [...dirty, selected] : dirty
  const animate = reduced ? false : { opacity: 0, y: 5 }
  const workspace = (
    <div className="workspace">
      {background && (
        <div className="paper-photo" aria-hidden style={{ opacity: background.opacity / 100 }}>
          <img src={background.src} style={photoStyle(background)} alt="" />
        </div>
      )}
      <header className={'desk-nav' + (closed ? ' covered' : '')} inert={closed}>
        <Masthead />
        <nav className="tabs" aria-label="手帐分区">
          {sections.map(([id, label, Icon]) => (
            <button
              key={id}
              className="tab"
              data-page={id}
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
          <Notebook
            {...cover}
            coverPhoto={targets.cover?.src ?? book.data.cover}
            skin={appearance.skin}
            dark={dark}
            sessions={clock.data.records}
            onCloseBook={closeBook}
            hasDraft={planner.hasDraft || !!clock.active || !!life.editing || dirty.length > 0}
            updateBlock={
              clock.active ? '请先结束本次专注，再重启更新。'
                : life.editing ? '请先保存或取消正在编辑的重要日子。'
                : dirty.length ? '请等日记保存完成后再更新。'
                : Object.values(planner.statuses).some((s) => s === 'failed' || s === 'conflict')
                  ? '有计划草稿未能保存，请先处理。'
                : busy || clock.busy || life.busy || book.busy || book.processing ||
                    Object.values(planner.statuses).includes('saving')
                  ? '正在保存手帐，请稍候。' : ''
            }
            onVisit={(day, section) => {
              setHistory(section === 'focus' ? day : '')
              select(day)
              setPanel(section)
            }}
          />
          <SkinStudio editor={editor} />
          <Button
            variant="ghost"
            aria-label={dark ? '切换到浅色' : '切换到深色'}
            title={dark ? '切换到浅色' : '切换到深色'}
            onClick={toggle}
          >
            {dark ? <Sun /> : <Moon />}
          </Button>
        </div>
      </header>
      <div className="book">
        <main className={'paper' + (closed ? ' closed' : '')}>
          {closed && <BookCover {...linkedCover} onTurn={() => turner.current?.(1)} onToday={() => visit(today)} />}
          {preview === 'cover' && <BookCover {...linkedCover} preview />}
          {background?.presentation && !closed && (panel === 'plans' || previewPlans) && (
            <div className="paper-imprint" aria-hidden style={{ opacity: background.opacity / 300 }}>
              <img src={background.src} style={photoStyle(background)} alt="" />
            </div>
          )}
          {(closed || dated) && (
            <PageTurn
              key={panel + selected + closed}
              control={turner}
              day={selected}
              first={first}
              closed={closed}
              busy={busy || (closed && (book.busy || book.processing))}
              onVisit={visit}
              onPeel={setPeeling}
              preview={(day) =>
                day ? (
                  <div className="page-contents">
                    <i className="ribbon" aria-hidden />
                    <div className="chapter">
                      {panel === 'journal' ? (
                        journal(day, false, true)
                      ) : (
                        <Underleaf key={day} {...planProps} calendar={calendar(day)} day={day} />
                      )}
                    </div>
                  </div>
                ) : (
                  <BookCover {...linkedCover} preview />
                )
              }
            />
          )}
          {previewPlans && (
            <div className="page-contents" inert>
              <i className="ribbon" aria-hidden />
              <div className="chapter">
                <Underleaf {...planProps} calendar={calendar(today)} day={today} />
              </div>
            </div>
          )}
          <div className="page-contents" inert={closed} hidden={previewPlans}>
            {readable && <i className="ribbon" aria-hidden />}
            {readable && panel === 'plans' && (
              <motion.div
                className="chapter"
                key={selected}
                initial={animate}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.16 }}
              >
                <DayPlans {...planProps} />
              </motion.div>
            )}
            <motion.div
              className="chapter"
              hidden={closed || panel !== 'focus'}
              initial={false}
              animate={panel === 'focus' || reduced ? { opacity: 1, y: 0 } : { opacity: 0, y: 8 }}
              transition={{ duration: 0.2 }}
            >
              <FocusPage
                visible={panel === 'focus'}
                clock={clock}
                openMini={openMini}
                today={today}
                day={planner.current}
                featured={planner.featured}
                todayPlans={todayPlans}
                historyDay={history}
                onVisited={() => setHistory('')}
              />
            </motion.div>
            {journalDays.map((day) => (
              <div className="chapter" key={'journal:' + day} hidden={!showingJournal || day !== selected}>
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
                initial={animate}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.18 }}
              >
                <LifePage book={life} today={today} />
              </motion.div>
            )}
          </div>
          {clock.notice && !closed && (
            <div className="finish-notice" role="status">
              <span>{clock.notice}</span>
              {clock.finished && (
                <Button
                  variant="ghost"
                  disabled={clock.busy || !clock.ready}
                  onClick={async () => {
                    const last = clock.finished
                    if (last && await clock.start(last.label, 10, last.source)) setPanel('focus')
                  }}
                >
                  再专注 10 分钟
                </Button>
              )}
              {clock.finished?.source && (
                <Button variant="ghost" disabled={busy} onClick={() => {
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
      <Toaster dark={dark} />
    </div>
  )
  return (
    <PostcardProvider today={today} selected={selected} events={life.events} photo={targets.card} visit={visit}
      previewing={!!editor.draft || !editor.ready} previewCard={editor.previewCard}>
      <PlacesProvider enabled={!closed}>{workspace}</PlacesProvider>
    </PostcardProvider>
  )
}
