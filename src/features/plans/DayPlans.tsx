import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import {
  ArrowRight,
  Check,
  ChevronDown,
  Clock3,
  CornerDownLeft,
  CornerDownRight,
  PenLine,
  Play,
  Plus,
  Pin,
  CalendarClock,
  StickyNote,
  Trash2,
  Undo2,
} from 'lucide-react'
import { toast } from 'sonner'
import { motion } from 'motion/react'
import { Button, Textarea } from '../../../controls/src/components/ui/fields'
import { PaperPage, SelectField } from '../../../controls/src/components/ui/layers'
import { Bookplate } from '../../components/Bookplate'
import { desktop } from '../../platform/notebook'
import { usePlanning } from '../schedule/useSchedule'
import { displayTime } from '../focus/timer'
import { CategoryDot, CategoryPicker } from '../focus/CategoryPicker'
import type { useFocus } from '../focus/useFocus'
import Places from '../notebook/Places'
import { photoStyle, type Photo, type Skin } from '../skins/appearance'
import { localDate, pageNumber } from './calendar'
import type { Plan } from './model'
import type { Planner } from './usePlanner'
import Postcard from './Postcard'
import Share from '../share/Share'
import Tomorrow from './Tomorrow'
import './plans.css'
import './photo-page.css'

function foldedCount() {
  if (window.innerWidth <= 820) return 3
  if (window.innerHeight < 620) return 1
  return window.innerHeight < 770 ? 2 : 3
}

function focusTitle() {
  const field = document.getElementById('plan-title') as HTMLTextAreaElement | null
  field?.focus()
  field?.setSelectionRange(field.value.length, field.value.length)
}

function Editor({ planner: p, today, preview, timer }: { planner: Planner; today: boolean; preview: boolean; timer: Props['timer'] }) {
  const schedule = usePlanning()
  const [confirm, setConfirm] = useState(false)
  const [note, setNote] = useState(!!p.draft?.note)
  const composing = useRef(false)
  const remove = useRef<HTMLButtonElement>(null)
  const draft = p.draft!
  const titleLength = [...draft.title.trim()].length
  const noteLength = [...draft.note.trim()].length
  const disabled = p.busy || p.reload
  function ask(value: boolean) {
    setConfirm(value)
    if (!value) requestAnimationFrame(() => remove.current?.focus())
  }
  async function save(again = false) {
    if (composing.current || confirm || disabled) return
    if ((await p.save(again)) && again) requestAnimationFrame(focusTitle)
  }
  return (
    <form
      className="plan-composer"
      aria-label="计划编辑"
      onSubmit={(e) => {
        e.preventDefault()
        void save()
      }}
      onCompositionStart={() => (composing.current = true)}
      onCompositionEnd={() => (composing.current = false)}
      onKeyDown={(e) => {
        if (e.nativeEvent.isComposing || composing.current || e.keyCode === 229) return
        if (e.key === 'Escape') {
          e.preventDefault()
          if (confirm) ask(false)
          else p.cancel()
        }
        if (confirm) return
        const next = (e.target as HTMLElement).id === 'plan-title'
        if (e.key === 'Enter' && (e.ctrlKey || e.metaKey || next)) {
          e.preventDefault()
          if (!e.repeat) void save(!draft.existing && !e.ctrlKey && !e.metaKey)
        }
      }}
    >
      <div className="paper-input">
        <div className="compose-line">
          <PenLine />
          <Textarea
            id={preview ? undefined : 'plan-title'}
            aria-label="计划名称"
            aria-invalid={titleLength > 120}
            rows={1}
            autoComplete="off"
            placeholder={p.rows.length ? '写下一件事…' : today ? '今天最想完成什么？' : '这天想完成什么？'}
            enterKeyHint={draft.existing ? 'done' : 'next'}
            value={draft.title}
            readOnly={p.busy || preview}
            onChange={(e) => {
              setConfirm(false)
              p.patch({ title: e.target.value })
            }}
          />
        </div>
        {note && (
          <Textarea
            id={preview ? undefined : 'plan-note'}
            aria-label="便签"
            className="plan-detail"
            aria-invalid={noteLength > 1000}
            rows={2}
            placeholder="补充一句细节…"
            value={draft.note}
            readOnly={p.busy || preview}
            onChange={(e) => {
              setConfirm(false)
              p.patch({ note: e.target.value })
            }}
          />
        )}
      </div>
      {confirm ? (
        <div className="edit-buttons" role="group" aria-label="删除计划" key="confirm">
          <span>删除这条计划？</span>
          <Button variant="ghost" autoFocus disabled={p.busy} onClick={() => ask(false)}>
            取消
          </Button>
          <Button
            className="danger"
            disabled={disabled}
            onClick={async () => {
              if (await p.remove()) {
                const revision = p.read().current?.undoRevision
                if (revision === undefined) toast.success('计划已删除')
                else schedule.undoable('计划已删除', revision)
              }
            }}
          >
            确认删除
          </Button>
        </div>
      ) : (
        <div className="edit-buttons" key="edit">
          <CategoryPicker clock={timer} label="计划分类" value={draft.category}
            onChange={category => p.patch({ category })} disabled={disabled || preview} />
          {!note && (
            <Button
              variant="ghost"
              aria-label="加便签"
              onClick={() => {
                setNote(true)
                requestAnimationFrame(() => document.getElementById('plan-note')?.focus())
              }}
            >
              <StickyNote />
              加便签
            </Button>
          )}
          {draft.existing && (
            <Button
              ref={remove}
              variant="ghost"
              aria-label="删除"
              title="删除"
              disabled={disabled}
              onClick={() => ask(true)}
            >
              <Trash2 />
            </Button>
          )}
          {titleLength >= 100 || noteLength >= 900 ? (
            <span className="entry-count" data-full={titleLength > 120 || noteLength > 1000}>
              {titleLength > 120 || noteLength < 900 ? titleLength + ' / 120' : noteLength + ' / 1000'}
            </span>
          ) : note && !draft.existing ? (
            <span className="keyboard-hint">标题按回车，继续写下一件</span>
          ) : null}
          <span className="rule" />
          {!!p.rows.length && (
            <Button variant="ghost" disabled={p.busy} onClick={p.cancel}>
              取消
            </Button>
          )}
          <Button type="submit" variant="primary" disabled={disabled || !draft.title.trim()}>
            {draft.existing ? '保存修改' : '记下计划'}
            <CornerDownLeft />
          </Button>
        </div>
      )}
    </form>
  )
}

type Props = {
  planner: Planner
  calendar: ReactNode
  today: string
  first: string
  skin: Skin
  photoProof: boolean
  backdrop: Photo | null
  dark: boolean
  timer: ReturnType<typeof useFocus>
  begin: (plan: Plan, minutes: number) => void
  resume: () => void
  backup: () => void
  next: () => void
  preview?: boolean
}

export default function DayPlans({
  planner: p,
  calendar,
  today,
  first,
  skin,
  photoProof,
  backdrop,
  dark,
  timer,
  begin,
  resume,
  backup,
  next,
  preview = false,
}: Props) {
  const schedule = usePlanning()
  const [writing, setWriting] = useState(false)
  const arrange = useRef<HTMLButtonElement>(null)
  function closeLetter() {
    setWriting(false)
    requestAnimationFrame(() => arrange.current?.focus())
  }
  const [expanded, setExpanded] = useState(false)
  const list = useRef<HTMLDivElement>(null)
  const [limit, setLimit] = useState(foldedCount)
  useEffect(() => {
    const resize = () => setLimit(foldedCount())
    window.addEventListener('resize', resize)
    return () => window.removeEventListener('resize', resize)
  }, [])
  const shown = expanded ? p.visible : p.visible.slice(0, limit)
  useLayoutEffect(() => {
    if (list.current && (p.draft || !expanded || p.featured?.priority)) list.current.scrollTop = 0
  }, [expanded, p.draft?.id, p.featured?.id])
  const [recent, setRecent] = useState<{ id: string; revision: number }>()
  const undo = recent && recent.revision === p.current?.revision &&
    p.rows.find((row) => row.id === recent.id && row.completed)
  useEffect(() => {
    if (!recent) return
    const timeout = setTimeout(() => setRecent(undefined), 9000)
    return () => clearTimeout(timeout)
  }, [recent])
  async function complete(item: Plan) {
    if (await p.complete(item)) {
      setRecent(item.completed ? undefined : { id: item.id, revision: p.read().current!.revision })
    }
  }
  const { minutes } = timer
  const running = timer.active && (
    <button className="running-plan" aria-label="返回专注" title={timer.active.label} onClick={resume}>
      <i data-paused={timer.active.resumedAt === null} aria-hidden />
      <span>{timer.active.label}</span>
      <time>{displayTime(timer.left)}</time>
      {timer.active.resumedAt === null ? '已暂停' : '返回专注'}
      <ArrowRight />
    </button>
  )
  const options = [...new Set([15, 25, 45, 60, 90, minutes])]
    .sort((a, b) => a - b)
    .map((m) => m + ' 分钟')
  const isToday = p.selected === today
  const canCarry = isToday && p.selected < '2100-12-31' && p.rows.some((row) => !row.completed)
  const showLetter = writing && canCarry && !preview && !photoProof
  const locked = p.busy || p.reload || schedule.busy
  const changed = !!(p.draft?.existing || p.draft?.title || p.draft?.note || p.draft?.category)
  const draftInfo = {
    saving: '草稿保存中…', saved: '草稿已存本机', empty: changed ? '正在编辑' : p.rows.length ? '已保存在本机' : '本机手帐',
    conflict: '草稿有冲突', failed: '草稿未保存',
  }[p.draftStatus]
  const finished = p.rows.length > 0 && p.completed === p.rows.length
  function start(plan?: Plan) {
    p.edit(plan)
    requestAnimationFrame(focusTitle)
  }
  useEffect(() => {
    if (preview) return
    function shortcut(e: KeyboardEvent) {
      if (
        e.key.toLowerCase() !== 'n' ||
        e.ctrlKey ||
        e.metaKey ||
        e.altKey ||
        e.repeat ||
        e.isComposing ||
        e.keyCode === 229 ||
        (e.target as Element)?.closest?.('textarea,input,[contenteditable]') ||
        document.querySelector('main.closed,[role=dialog],[role=listbox]')
      )
        return
      e.preventDefault()
      if (!locked) start()
    }
    window.addEventListener('keydown', shortcut)
    return () => window.removeEventListener('keydown', shortcut)
  }, [preview, locked, p.edit])
  return (
    <section className="spread day-plans" aria-label="计划">
      <div className="leaf agenda">
        {calendar}
        {running}
        {timer.error && !timer.active && (
          <div role="alert">{timer.error}<Button variant="ghost" onClick={() => void timer.load()}>重新读取</Button></div>
        )}
        <div className="plan-heading">
          <h1>
            {isToday
              ? '今日计划'
              : localDate(p.selected).toLocaleDateString('zh-CN', { month: 'long', day: 'numeric' }) + '计划'}
          </h1>
          {!!p.rows.length && (
            <span aria-label={'已完成 ' + p.completed + ' 项，共 ' + p.rows.length + ' 项'}>
              {p.completed} / {p.rows.length}
            </span>
          )}
          <span className="rule" />
          {!!p.rows.length && !p.draft && (
            <Share subject={{ kind: 'plans', day: p.selected, rows: p.rows }} disabled={locked}
              label={finished ? '分享日签' : '分享'} />
          )}
          {!!p.rows.length && !p.draft && (
            <Button
              variant="ghost"
              aria-label="添加计划"
              aria-keyshortcuts="N"
              disabled={locked}
              title="添加计划 (N)"
              onClick={() => start()}
            >
              <Plus />
              添加计划
            </Button>
          )}
        </div>
        {p.message && (
          <div role="alert">
            {p.message}
            {p.reload && <Button onClick={() => void p.open(p.selected)}>重新读取</Button>}
          </div>
        )}
        {p.draftStatus === 'conflict' && (
          <p role="alert">另一窗口更改了草稿。本页停止自动保存，仍可记下计划，其他窗口的草稿会保留。</p>
        )}
        {p.draftStatus === 'failed' && <p role="alert">草稿未能写入本机，请检查存储空间。退出前请先记下计划。</p>}
        <div className="agenda-body" ref={list}>
          {p.draft && <Editor key={p.draft.id} planner={p} today={isToday} preview={preview} timer={timer} />}
          {finished && !p.draft && (
            <p className="all-finished">
              <Check />
              {isToday ? '今天' : '这一天'}的计划都完成了。
            </p>
          )}
          <ul className="plan-rows">
            {shown.map((item) => {
              const goal = item.goal && schedule.data?.goals.find(g => g.id === item.goal)
              const featured = !p.draft?.existing && item.id === p.featured?.id
              return (
                <motion.li
                  layout={preview ? false : 'position'}
                  transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                  key={item.id}
                  className={item.completed ? 'done' : featured ? 'next' : ''}
                >
                  <button
                    role="checkbox"
                    aria-label={item.title}
                    aria-checked={item.completed}
                    className="check"
                    disabled={locked}
                    onClick={() => void complete(item)}
                  >
                    <span>{item.completed && <Check />}</span>
                  </button>
                  <div className="row-copy">
                    <button className="row-title" title={item.title} disabled={locked || changed} onClick={() => start(item)}>
                      <motion.span
                        layoutId={featured && !preview && !timer.active ? 'next-focus' : undefined}
                        transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
                      >
                        {item.title}
                        {item.category && (
                          <small className="plan-subject" title={item.category}>
                            <CategoryDot name={item.category} inks={timer.data} />
                            <span>{item.category}</span>
                          </small>
                        )}
                      </motion.span>
                    </button>
                    {goal && (
                      <button className="task-parent" type="button" onClick={() => schedule.inspect(goal)}>
                        <CornerDownRight />{goal.title}
                      </button>
                    )}
                    {item.note && (
                      <PaperPage
                        title={item.title}
                        description={item.note}
                        contentClassName="plan-full-note"
                        trigger={<button className="note" aria-label={'查看便签 · ' + item.title}>{item.note}</button>}
                      >
                        {null}
                      </PaperPage>
                    )}
                  </div>
                  <button type="button" className="day-arrange" aria-label={'安排与目标 · ' + item.title}
                    title="改期、关联月目标、拆分或重复" disabled={locked || !schedule.ready}
                    onClick={() => schedule.open({ kind: 'task', item: { ...item, at: p.selected }, at: p.selected })}>
                    <CalendarClock />
                  </button>
                  {!item.completed && (
                    <button
                      className="mark"
                      aria-pressed={item.priority}
                      title={item.priority ? '取消重点' : '设为这一天的重点'}
                      aria-label={item.priority ? '取消重点' : '设为重点'}
                      disabled={locked}
                      onClick={() => void p.prioritize(item)}
                    >
                      <Pin fill={item.priority ? 'currentColor' : 'none'} />
                    </button>
                  )}
                  {featured && !timer.active && (
                    <div className="row-run">
                      <Button
                        variant="primary"
                        className="start-plan"
                        disabled={!timer.ready || timer.busy}
                        onClick={() => begin(item, minutes)}
                      >
                        <Play fill="currentColor" />
                        开始专注
                      </Button>
                      <SelectField
                        label="计划专注时长"
                        icon={<Clock3 />}
                        options={options}
                        value={minutes + ' 分钟'}
                        onChange={(v) => timer.selectMinutes(parseInt(v, 10))}
                        disabled={!timer.ready || timer.busy}
                      />
                    </div>
                  )}
                </motion.li>
              )
            })}
          </ul>
        </div>
        {p.visible.length > limit && (
          <button
            className="more-tasks"
            aria-expanded={expanded}
            onClick={() => setExpanded(!expanded)}
          >
            {expanded ? '收起计划' : '还有 ' + (p.visible.length - limit) + ' 件'}
            <ChevronDown />
          </button>
        )}
        <div className="plan-foot">
          <span role="status">
            {undo ? (
              <Button variant="ghost" disabled={locked} title={'撤销完成 · ' + undo.title} onClick={() => void complete(undo)}>
                <Undo2 />撤销完成
              </Button>
            ) : p.busy ? '正在保存…' : desktop ? (
              <button className="backup-link" aria-label="备份与恢复" onClick={backup} title="打开备份与恢复">
                {draftInfo}
              </button>
            ) : draftInfo}
          </span>
          {desktop && <Places />}
          <span className="tomorrow-actions">
            {canCarry && (
              <Button
                ref={arrange}
                variant="ghost"
                aria-expanded={showLetter}
                disabled={locked}
                onClick={() => setWriting(!writing)}
              >
                安排明天
              </Button>
            )}
            <Button
              variant="ghost"
              aria-label="安排下一天"
              title="直接翻到下一天"
              disabled={p.busy || p.selected === '2100-12-31'}
              onClick={next}
            >
              {!canCarry && (isToday ? '安排明天' : '下一天')}
              <ArrowRight />
            </Button>
          </span>
        </div>
      </div>
      <div className="leaf print-leaf" data-photo-page={backdrop && !showLetter ? '' : undefined}>
        {backdrop && !showLetter && (
          <div className="paper-imprint" aria-hidden style={{ opacity: backdrop.opacity / 100 }}>
            <img src={backdrop.src} style={photoStyle(backdrop)} alt="" draggable={false} />
          </div>
        )}
        {running}
        {showLetter && p.current ? (
          <Tomorrow source={p.current} close={closeLetter} next={next} />
        ) : (
          <Postcard day={p.selected} preview={preview} proof={photoProof} backdrop={!!backdrop} />
        )}
      </div>
      <div className="sea-border" aria-hidden>
        <Bookplate skin={skin} dark={dark} date={p.selected} page={pageNumber(first, p.selected)} />
      </div>
    </section>
  )
}
