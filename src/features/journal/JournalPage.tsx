import { useEffect, useEffectEvent, useMemo, useRef, useState, type ReactNode } from 'react'
import { Check, CheckCheck, ChevronDown, Feather, ImagePlus, Trash2 } from 'lucide-react'
import { Button } from '../../../controls/src/components/ui/fields'
import { ClosePage, ClosePopover, PaperPage, PaperPopover } from '../../../controls/src/components/ui/layers'
import { localDate } from '../plans/calendar'
import { readPhoto } from '../skins/appearance'
import JournalIndex from './JournalIndex'
import Share from '../share/Share'
import { usePage } from '../usePage'
import './react-journal.css'

type Props = {
  day: string
  today: string
  visible: boolean
  calendar: ReactNode
  select: (day: string) => void
  font: string
  onFont: (font: string) => void
  onDirty: (dirty: boolean) => void
}
const fonts = { serif: '宋体', pen: '手写', sans: '黑体' }

function WritingStyle({ font, onFont }: Pick<Props, 'font' | 'onFont'>) {
  return (
    <PaperPopover
      label="选择日记字体"
      trigger={
        <Button variant="ghost" className="font-choice" aria-label="日记字体">
          <span>Aa</span>
          {fonts[font as keyof typeof fonts]}
          <ChevronDown className="chevron" />
        </Button>
      }
    >
      {Object.entries(fonts).map(([key, name]) => (
        <ClosePopover asChild key={key}>
          <button
            type="button"
            className="menu-item journal-font"
            aria-pressed={key === font}
            aria-label={name}
            onClick={() => onFont(key)}
          >
            <span data-font={key}>晨光</span>
            {name}
            {key === font && <Check />}
          </button>
        </ClosePopover>
      ))}
    </PaperPopover>
  )
}

type Entry = { body: string; image?: string }

export default function JournalPage({ day, today, font, visible, calendar, select, onFont, onDirty }: Props) {
  const { data, ready, error, busy, load, save } = usePage<Entry & { kind: 'journal'; day: string }>({
    kind: 'journal', day, body: '',
  })
  // An untouched page follows the repository. Once edited, keep the local text even
  // while an earlier revision is saving or a conflicting revision is reloaded.
  const [draft, setDraft] = useState<Entry>()
  const [reading, setReading] = useState(false)
  const [photoError, setPhotoError] = useState('')
  const picker = useRef<HTMLInputElement>(null)
  const [composing, setComposing] = useState(false)
  const [compare, setCompare] = useState(false)
  const { body: text, image } = draft ?? data
  const dirty = text !== data.body || image !== data.image
  async function attach(file: File) {
    setReading(true)
    setPhotoError('')
    try {
      const photo = await readPhoto(file, true)
      setDraft((current) => ({ body: current?.body ?? data.body, image: photo.src }))
    } catch (e) {
      setPhotoError(e instanceof Error ? e.message : '未能读取这张照片。')
    } finally {
      setReading(false)
    }
  }
  const comparing = compare && dirty
  const count = useMemo(() => Array.from(text.trim()).length, [text])
  const date = localDate(day)
  const hint = day === today ? '今天，想记下些什么？' : day < today ? '那一天，发生了什么？' : '写给这一天的自己…'

  const report = useEffectEvent((changed: boolean) => onDirty(changed))
  // If a user undoes a pending write, the visible text may match the old snapshot
  // for a moment. Keep this editor mounted until the write and its undo have settled.
  const pending = reading || dirty || (busy && draft !== undefined)
  useEffect(() => {
    report(pending)
  }, [pending])

  const canSave = ready && !busy && !reading && dirty && !composing
  const auto = canSave && !error && !comparing
  async function flush(manual = false) {
    if (!(manual ? canSave : auto)) return
    if (await save({ kind: 'journal', day, body: text, image })) setCompare(false)
  }
  const commit = useEffectEvent(() => void flush())
  useEffect(() => {
    if (!auto) return
    if (!visible) {
      commit()
      return
    }
    const timer = setTimeout(commit, 650)
    return () => clearTimeout(timer)
  }, [text, image, auto, visible])

  async function read() {
    if (await load()) setCompare(dirty)
  }
  const status = error
    ? ready
      ? '未能保存'
      : '暂时无法读写'
    : !ready
      ? '正在读取…'
      : busy
        ? '正在保存…'
        : dirty
          ? '尚未保存'
          : data.body || data.image
            ? '已保存在本机'
            : '自动保存在本机'

  return (
    <section className="spread journal-page" data-font={font} aria-label="日记" aria-busy={!ready && !error}>
      <div className="leaf journal-date">
        {calendar}
        {image ? (
          <PaperPage
            title="这一天的照片"
            description={date.toLocaleDateString('zh-CN', { dateStyle: 'full' })}
            closeLabel="关闭日记照片"
            contentClassName="journal-lightbox"
            trigger={
              <button className="journal-print" aria-label="查看日记照片" data-no-turn>
                <img src={image} alt="" />
                <time dateTime={day}>{date.toLocaleDateString('zh-CN', { month: 'long', day: 'numeric', weekday: 'short' })}</time>
              </button>
            }
          >
            <img src={image} alt={day + ' 的日记照片'} />
            <div className="page-actions">
              <ClosePage asChild>
                <Button variant="ghost" disabled={!ready || reading} onClick={() => setDraft({ body: text })}>
                  <Trash2 />从日记移除
                </Button>
              </ClosePage>
              <ClosePage asChild>
                <Button disabled={!ready || reading} onClick={() => picker.current?.click()}>换张照片</Button>
              </ClosePage>
            </div>
          </PaperPage>
        ) : (
          <div className="date-print">
            <time dateTime={day} aria-label={date.toLocaleDateString('zh-CN', { dateStyle: 'full' })}>
              {day.slice(5, 7)}
              <i>/</i>
              {day.slice(8)}
            </time>
            <span>{date.toLocaleDateString('zh-CN', { weekday: 'long' })}</span>
          </div>
        )}
        {!image && <Shoreline />}
      </div>
      <div className="leaf journal-writing">
        <div className="section-head">
          <h1>
            <Feather />
            <span className="journal-heading">{day === today ? '今日手记' : '日记'}</span>
            <time dateTime={day}>
              {date.toLocaleDateString('zh-CN', { month: 'long', day: 'numeric', weekday: 'short' })}
            </time>
          </h1>
          <span className="rule" />
          <JournalIndex day={day} select={select} saving={busy} />
          {calendar && <Share subject={{ kind: 'journal', day, body: text, image }} disabled={!ready || reading} />}
          <input
            type="file"
            ref={picker}
            id={visible ? 'journal-photo' : undefined}
            accept="image/png,image/jpeg,image/webp"
            hidden
            onChange={(e) => {
              const file = e.target.files?.[0]
              e.target.value = ''
              if (file && !reading && ready) void attach(file)
            }}
          />
          <Button
            className="journal-tool"
            variant="ghost"
            aria-label={image ? '更换日记照片' : '添加日记照片'}
            title={image ? '更换日记照片' : '添加日记照片'}
            disabled={!ready || reading}
            onClick={() => picker.current?.click()}
          >
            <ImagePlus />
          </Button>
          <WritingStyle font={font} onFont={onFont} />
        </div>
        {reading && <p role="status">正在冲印照片…</p>}
        {photoError && <p role="alert">{photoError}</p>}
        {error && (
          <div role="alert">
            {error}
            <Button variant="ghost" disabled={busy} onClick={read}>
              重新读取
            </Button>
          </div>
        )}
        {comparing && (
          <div className="journal-comparison">
            <b>另一窗口保存的内容</b>
            <p>{data.body || (data.image ? '这页只有照片' : '空白')}</p>
            {data.image && <img src={data.image} alt="另一窗口的日记照片" />}
            <Button
              variant="ghost"
              onClick={() => {
                setDraft(undefined)
                setCompare(false)
              }}
            >
              采用这份内容
            </Button>
          </div>
        )}
        <textarea
          id={visible ? 'journal-text' : undefined}
          className="journal-text"
          rows={8}
          readOnly={!visible || !ready}
          aria-label="日记正文"
          placeholder={hint}
          maxLength={50000}
          value={text}
          onChange={(e) => setDraft({ body: e.target.value, image })}
          onBlur={() => void flush()}
          onCompositionStart={() => setComposing(true)}
          onCompositionEnd={() => setComposing(false)}
          onKeyDown={(e) => {
            if (
              !e.nativeEvent.isComposing &&
              e.keyCode !== 229 &&
              (e.metaKey || e.ctrlKey) &&
              ['s', 'Enter'].includes(e.key)
            ) {
              e.preventDefault()
              void flush(true)
            }
          }}
        />
        <div className="journal-status">
          <span>{count.toLocaleString('zh-CN')} 字</span>
          <span role="status">
            {!dirty && (data.body || data.image) && !error && <CheckCheck />}
            {status}
          </span>
          {dirty && (
            <Button variant="ghost" disabled={!canSave} onClick={() => void flush(true)}>
              <Check />
              {comparing ? '用草稿覆盖' : '保存日记'}
            </Button>
          )}
        </div>
      </div>
    </section>
  )
}

// A woodcut vignette printed in the current paper's own ink and accent tones.
function Shoreline() {
  return (
    <svg className="journal-shore" aria-hidden="true" viewBox="0 0 500 156" fill="currentColor">
      <circle cx="273" cy="58" r="36" fill="var(--sun)" opacity=".84" />
      <path opacity=".22" d="m8 106 91-20 18 1 48-17 32 4 25-7 33 9 30 4 62-13 16 1 48-12 62 17 27 6v27Z" />
      <path opacity=".38" d="M0 64 65 84l25 3 15 6 23 3 53-11 57 8 62 3 22-5 75-14 39 9 64-3v25H0Z" />
      <path opacity=".58" d="M0 73 58 87l10 6 27 5 38 2 18 4h175l19-4 17 1 86-25 52 10v20H0Z" />
      <path opacity=".14" d="M0 106h500v43l-92-3-62 6-75-5-73 2-78-4-47 6-73-6Z" />
      <path
        fill="var(--sun)"
        opacity=".6"
        d="M232 107h75l-25 3h-35Zm7 7 53-2 11 3-50 1Zm22 7 27-2-4 3Zm-17 6 36-2 14 2-32 1Zm14 7 22-2 6 2Zm4 6 19-2 5 2Z"
      />
      <path
        opacity=".52"
        d="m92 111 123-2 16 2-81 2Zm224 3 40-3 32 2Zm-156 7 55-2 7 2-44 1Zm167 5 49-2 25 2Zm-232 7 43-2 20 2Zm116-2 28-1 5 2Zm87 6 38 1-19 2Zm-139 1 28 1-47 2Z"
      />
      <path d="m0 88 23 10 21 1 19 10 35 3 17 7-16-1-31 5-10 8-58 18Zm500-22-51 23-15 15-21 2-8 8-37 3 23 5 57 1 52 28Z" />
      <path d="m48 110-3-33-8 9 3-12-7 4 8-19-5 4 8-27 5 21 6 9-4-1 9 17-11-6 3 33Zm-27-7L17 69 6 72l9-15-6 1 7-20-5 2 9-32 11 40-6-6 5 17-5-3 9 21-11-6 2 34Zm47 11V92l-9 3 6-16-3 2 9-30 4 18 4 6-3-1 7 20-10-4 2 22Z" />
      <path d="M187 30q6-4 12 1 3-8 13-9-8 3-11 14-8-7-14-6Zm27 14q5-3 9 1 4-6 9-6-6 3-8 10-4-5-10-5Zm112-21q8-4 13 2 2-7 12-8-9 4-11 13-6-7-14-7Z" />
      <g transform="translate(174 114)">
        <path d="m-18-2 35-1-7 5h-22ZM0-2v-39h1v39Z" />
        <path fill="var(--paper)" d="M-2-36v31l-14 1Zm5 8Q13-15 14-6L3-5Z" />
        <path fill="var(--clay)" d="M0-41v6l-10-3Z" />
      </g>
    </svg>
  )
}
