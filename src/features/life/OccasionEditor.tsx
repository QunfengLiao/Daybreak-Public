import { useEffect, useRef, useState, type ChangeEvent, type FormEvent, type KeyboardEvent } from 'react'
import { Bell, CalendarCheck, Camera, Star, Trash2 } from 'lucide-react'
import { Button, Input, Segmented } from '../../../controls/src/components/ui/fields'
import { SelectField } from '../../../controls/src/components/ui/layers'
import PhotoCrop from '../skins/PhotoCrop'
import { center, readPhoto, type Photo } from '../skins/appearance'
import { lunarDate, lunarDay, lunarMonths, months } from './lunar'
import {
  countsUp,
  describe,
  fromDate,
  modes,
  monthLength,
  occurrence,
  prettyDate,
  repeats,
  reminderStart,
  validDay,
  type Anniversary,
  type Mode,
  type Occasion,
} from './dates'
import type { LifeBook } from './useLife'
import OccasionArt from './OccasionArt'

const modeOptions = (Object.keys(modes) as Mode[]).map((value) => ({ value, label: modes[value] }))
const reminders = new Map([
  [-1, '不提醒'],
  [0, '仅当天'],
  [1, '提前 1 天'],
  [3, '提前 3 天'],
  [7, '提前 7 天'],
  [14, '提前 14 天'],
])
const examples = {
  birthday: '妈妈的生日',
  annual: '相识纪念日',
  together: '我们在一起',
  until: '毕业典礼',
  since: '开始学画画',
}

// Both the photo preview and the stored copy use a 3:2 frame and the same anchor.
// Preserve existing pictures byte-for-byte when the user only edits a title or date.
async function cropPrint(photo: Photo) {
  const image = new Image()
  image.src = photo.src
  await image.decode()
  const canvas = document.createElement('canvas')
  canvas.width = 960
  canvas.height = 640
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error()
  const scale = Math.max(canvas.width / image.naturalWidth, canvas.height / image.naturalHeight) * photo.zoom
  const width = image.naturalWidth * scale
  const height = image.naturalHeight * scale
  ctx.drawImage(
    image,
    ((canvas.width - width) * photo.x) / 100,
    ((canvas.height - height) * photo.y) / 100,
    width,
    height,
  )
  for (const quality of [0.9, 0.8, 0.68]) {
    const src = canvas.toDataURL('image/jpeg', quality)
    if (src.startsWith('data:image/jpeg;base64,') && src.length < 800_000) return src
  }
  throw new Error()
}

function Choice({
  label,
  options,
  value,
  change,
  disabled,
}: {
  label: string
  options: Map<number, string>
  value: number
  change: (key: number) => void
  disabled: boolean
}) {
  return (
    <SelectField
      label={label}
      options={[...options.values()]}
      value={options.get(value)!}
      disabled={disabled}
      onChange={(selected) => {
        for (const [key, name] of options) if (name === selected) change(key)
      }}
    />
  )
}

function RepeatDate({
  today,
  value,
  mode,
  onChange,
  disabled,
}: {
  today: string
  value: Anniversary
  mode: Mode
  onChange: (v: Anniversary) => void
  disabled: boolean
}) {
  const lunar = value.calendar === 'lunar'
  const last = Number(today.slice(0, 4))
  const years = new Map([[0, '不填年份']])
  for (let n = Math.max(last, value.year ?? 0); n >= 1900; n--) years.set(n, n + ' 年')
  const choices = new Map<number, string>()
  const sequence = value.year ? months(value.year) : undefined
  for (let n = 1; n <= 12; n++) {
    choices.set(n, lunar ? lunarMonths[n - 1] : n + ' 月')
    if (lunar && (!sequence || sequence.some((m) => m.month === n && m.leap))) {
      choices.set(-n, '闰' + lunarMonths[n - 1])
    }
  }
  const days = new Map<number, string>()
  for (let n = 1; n <= monthLength(value); n++) days.set(n, lunar ? lunarDay(n) : n + ' 日')

  function change(patch: Partial<Anniversary>) {
    const rule = { ...value, ...patch }
    if (rule.leap && rule.year && !months(rule.year).some((m) => m.month === rule.month && m.leap))
      rule.leap = false
    rule.day = Math.min(rule.day, monthLength(rule))
    onChange(rule)
  }

  function convert(calendar: Anniversary['calendar']) {
    const date = occurrence(value, value.year || last)
    if (!date) return
    const target = calendar === 'lunar' ? lunarDate(date) : fromDate(date)
    if (target)
      change({
        calendar,
        year: value.year && target.year && target.year >= 1900 ? target.year : undefined,
        month: target.month,
        day: target.day,
        leap: target.leap,
      })
  }

  return (
    <>
      <div className="event-option">
        {mode === 'birthday' ? '出生日期' : '纪念日期'}
        <Segmented
          label="历法"
          value={value.calendar}
          disabled={disabled}
          onChange={convert}
          options={[
            { value: 'solar', label: '公历' },
            { value: 'lunar', label: '农历' },
          ]}
        />
      </div>
      <div className="date-fields">
        <Choice
          label="年份"
          options={years}
          value={value.year || 0}
          disabled={disabled}
          change={(year) => change({ year: year || undefined })}
        />
        <Choice
          label="月份"
          options={choices}
          value={value.leap ? -value.month : value.month}
          disabled={disabled}
          change={(n) => change({ month: Math.abs(n), leap: n < 0 })}
        />
        <Choice
          label="几号"
          options={days}
          value={value.day}
          disabled={disabled}
          change={(day) => change({ day })}
        />
      </div>
      {lunar && (value.leap || value.day === 30) && (
        <p className="event-hint">
          {value.leap && '无对应闰月时过同名月份。'}
          {value.day === 30 && '小月按廿九。'}
        </p>
      )}
      {!lunar && value.month === 2 && value.day === 29 && <p className="event-hint">平年按 2 月 28 日。</p>}
    </>
  )
}

type Draft = NonNullable<LifeBook['editing']>

export default function OccasionEditor({ item, today, book }: { item: Draft; today: string; book: LifeBook }) {
  const { id, mode, title, remind, image, crop } = item
  const upload = useRef<HTMLInputElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const composing = useRef(false)
  const [warning, setWarning] = useState('')
  const [reading, setReading] = useState(false)
  const [removing, setRemoving] = useState(false)
  const existing = book.events.some((e) => e.id === id)
  const current = book.events.find(e => e.id === book.data.important)
  const starred = item.starred ?? (current?.id === id)
  const disabled = !book.ready || book.busy || reading
  const date = item.date || today
  const annual = repeats(mode)
  const rule = item.repeat ?? { ...fromDate(date), year: undefined }
  const next: Occasion = {
    id,
    title: title.trim(),
    mode,
    image,
    remind,
    date: annual ? '' : item.date,
    repeat: annual ? rule : undefined,
  }
  const result = describe(next, today)
  const start = rule.year && occurrence(rule, rule.year)
  const valid = annual
    ? !!result.target && rule.day <= monthLength(rule) && (!start || mode !== 'birthday' || start <= today)
    : validDay(item.date) && item.date >= '1900-01-01' && item.date <= (countsUp(mode) ? today : '2100-12-31')
  const caption = !valid
    ? countsUp(mode) || mode === 'birthday'
      ? '请选择今天或以前的日期'
      : '请选择有效日期'
    : annual
      ? '每年重复 · 下次 ' + prettyDate(result.target) + (result.milestone ? ' · ' + result.milestone : '')
      : result.days
        ? result.prefix + ' ' + Math.abs(result.days) + ' 天'
        : result.prefix
  const starts = valid ? reminderStart(next, today) : undefined
  const reminder = mode === 'together' ? '周年提醒' : '手帐提醒'
  const photo = crop || (image ? { src: image, ...center, enabled: true, opacity: 16 } : undefined)

  useEffect(() => {
    if (matchMedia('(pointer: fine)').matches) input.current?.focus({ preventScroll: true })
  }, [])

  function changeMode(value: Mode) {
    const update: Partial<Draft> = { mode: value }
    if (repeats(value) && !annual && validDay(item.date) && item.date !== today) {
      update.repeat = { ...fromDate(item.date), year: undefined }
    }
    if (!repeats(value) && annual && !item.date) update.date = today
    book.patch(id, update)
  }

  async function pick(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    e.target.value = ''
    setReading(true)
    setWarning('')
    try {
      book.patch(id, { crop: await readPhoto(file, true) })
    } catch (err) {
      setWarning((err as Error).message)
    } finally {
      setReading(false)
    }
  }

  function escape(e: KeyboardEvent) {
    if (
      e.key !== 'Escape' ||
      e.defaultPrevented ||
      composing.current ||
      e.nativeEvent.isComposing ||
      document.querySelector('[role=listbox]')
    )
      return
    e.preventDefault()
    if (removing) setRemoving(false)
    else if (!book.busy && !reading) book.cancel()
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (disabled || composing.current || removing || !valid || !next.title) return
    if (crop) {
      setReading(true)
      try {
        next.image = await cropPrint(crop)
      } catch {
        setWarning('照片处理失败，请更换照片或使用插画。')
        return
      } finally {
        setReading(false)
      }
    }
    await book.submit(next)
  }

  return (
    <form
      className="spread life-page occasion-editor"
      onSubmit={submit}
      onKeyDown={escape}
      onCompositionStart={() => {
        composing.current = true
      }}
      onCompositionEnd={() => {
        composing.current = false
      }}
    >
      <div className="leaf life-photo">
        <div className="memory-print">
          {photo && !removing ? (
            <PhotoCrop compact photo={photo} onChange={(crop) => book.patch(id, { crop })} />
          ) : (
            <OccasionArt mode={mode} image={photo?.src} />
          )}
          {!removing && (
            <>
              <input
                type="file"
                id="event-photo"
                ref={upload}
                hidden
                accept="image/png,image/jpeg,image/webp"
                onChange={pick}
              />
              <div className="print-caption">
                <Button variant="ghost" disabled={disabled} onClick={() => upload.current?.click()}>
                  <Camera />
                  {photo ? '更换照片' : '添加照片'}
                </Button>
                {photo && (
                  <Button
                    variant="ghost"
                    disabled={disabled}
                    onClick={() => {
                      book.patch(id, { image: undefined, crop: undefined })
                      setWarning('')
                    }}
                  >
                    用插画
                  </Button>
                )}
              </div>
              {warning && <p role="alert">{warning}</p>}
            </>
          )}
        </div>
      </div>
      <div className="leaf life-edit">
        {removing ? (
          <div className="event-confirm">
            <h2>删除「{title}」？</h2>
            <p>这条记录和附带的照片副本会从手帐中移除。</p>
            {current?.id === id && <p>删除后将不再指定重要日。</p>}
            <div className="life-actions">
              <Button autoFocus variant="ghost" onClick={() => setRemoving(false)}>
                取消
              </Button>
              <Button
                className="event-erase"
                variant="primary"
                disabled={disabled}
                onClick={() => book.submit(next, true)}
              >
                确认删除
              </Button>
            </div>
          </div>
        ) : (
          <>
            <div className="life-heading">
              <h1>{existing ? '编辑日子' : '添加日子'}</h1>
              <span className="rule" />
              <Button variant="ghost" disabled={book.busy || reading} onClick={book.cancel}>
                取消
              </Button>
              <Button
                type="submit"
                variant="primary"
                aria-label="保存日子"
                disabled={disabled || !valid || !next.title}
              >
                保存
              </Button>
            </div>
            <Segmented
              className="event-types"
              label="日子类型"
              value={mode}
              options={modeOptions}
              disabled={disabled}
              onChange={changeMode}
            />
            <div className="event-name">
              <label htmlFor="event-title">日子名称</label>
              <Button className="important-mark" variant="ghost" aria-pressed={starred}
                disabled={disabled} onClick={() => book.patch(id, { starred: !starred })}>
                <Star />设为重要日
              </Button>
            </div>
            {starred && current && current.id !== id && (
              <p className="event-hint" role="status">只能选一个。保存后将替换「{current.title}」，原日子和提醒会保留。</p>
            )}
            <Input
              id="event-title"
              ref={input}
              value={title}
              disabled={disabled}
              maxLength={120}
              placeholder={'例如，' + examples[mode]}
              onChange={(e) => book.patch(id, { title: e.target.value })}
            />
            {annual ? (
              <RepeatDate
                today={today}
                mode={mode}
                disabled={disabled}
                value={rule}
                onChange={(repeat) => book.patch(id, { repeat })}
              />
            ) : (
              <label className="event-option">
                {mode === 'until' ? '目标日' : '起始日'}
                <Input
                  id="event-date"
                  type="date"
                  value={item.date}
                  onChange={(e) => book.patch(id, { date: e.target.value })}
                  min="1900-01-01"
                  max={countsUp(mode) ? today : '2100-12-31'}
                  required
                  disabled={disabled}
                />
              </label>
            )}
            <p className="next-event" role={valid ? 'status' : 'alert'}>
              <CalendarCheck />
              {caption}
            </p>
            <div className="event-option event-reminder">
              <span>
                <Bell />
                {reminder}
              </span>
              <Choice
                label={reminder}
                value={remind ?? 0}
                options={reminders}
                disabled={disabled}
                change={(value) => book.patch(id, { remind: value })}
              />
            </div>
            {valid && (
              <p className="when-reminder" role="status">
                {remind === -1 ? '不在手帐中提醒。' : starts
                  ? (starts === today ? '今天' : prettyDate(starts)) + '起，在手帐中提醒你。'
                  : '这一天已过，没有待提醒的日期。'}
              </p>
            )}
            {existing && (
              <Button
                variant="ghost"
                className="event-remove"
                disabled={disabled}
                onClick={() => setRemoving(true)}
              >
                <Trash2 />
                删除
              </Button>
            )}
          </>
        )}
      </div>
    </form>
  )
}
