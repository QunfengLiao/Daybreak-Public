import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Check, ChevronLeft, ChevronRight, Copy, Download, ImagePlus, LockKeyhole, QrCode } from 'lucide-react'
import { toast } from 'sonner'
import { Button, Switch } from '../../../controls/src/components/ui/fields'
import { usePostcards } from '../postcards/Postcards'
import { art, classic, drawings, unique, type Print } from '../postcards/gallery'
import { readPhoto } from '../skins/appearance'
import {
  clip,
  eventDate,
  heights,
  initialPage,
  personalArt,
  styles,
  type PageData,
  type Ratio,
  type Subject,
} from './model'
import { compose, loadAssets, type Assets, type DownloadCode } from './paint'
import { copyPage, save } from './export'

declare const __DAYBREAK_DOWNLOAD__: DownloadCode | null
const download = __DAYBREAK_DOWNLOAD__

type Editor = { subject: Subject; busy: boolean; setBusy: (v: boolean) => void }

export default function Studio({ subject, busy, setBusy }: Editor) {
  const shelf = usePostcards()
  const [initial] = useState(() => initialPage(subject, shelf.current(subject.day), shelf.today))
  const [draft, setDraft] = useState(initial)
  const [ratio, setRatio] = useState<Ratio>('3:4')
  const [focus, setFocus] = useState(0.5)
  const [number, setNumber] = useState(0)
  const [extra, setExtra] = useState<Print>()
  const [assets, setAssets] = useState<{ src: string; result: Assets }>()
  const [failed, setFailed] = useState(false)
  const [more, setMore] = useState(false)
  const [excerpt, setExcerpt] = useState(false)
  const [named, setNamed] = useState(false)
  const [includeCode, setIncludeCode] = useState(false)
  const [notice, setNotice] = useState('')
  const [working, setWorking] = useState(false)
  const [showPrivate, setShowPrivate] = useState(false)
  const canvas = useRef<HTMLCanvasElement>(null)
  const src = draft.art.src
  const entry = personalArt(subject)
  const selected = draft.tasks
  const eventStamp = useMemo(() => (subject.kind === 'occasion' ? eventDate(subject) : null), [subject])
  const changes = (changes: Partial<PageData>) => {
    setDraft((old) => ({ ...old, ...changes }))
    setNumber(0)
    setNotice('')
  }
  const preferred = unique([
    initial.art,
    art(1),
    art(23),
    art(10),
    art(17),
    art(34),
    art(35),
    art(44),
    ...Object.keys(shelf.state.favorites).map((id) => shelf.available.get(id)),
    ...drawings,
    ...classic,
    ...Array.from(shelf.available.values()).filter((p) => p.author),
  ]).filter((p) => !p.personal)
  const photos = unique([entry, extra, shelf.current(subject.day), shelf.skin, ...shelf.album]).filter(
    (p) => p.personal,
  )

  const row = preferred.slice(0, 5)
  if (!draft.art.personal && !row.some((item) => item.id === draft.art.id)) row.splice(4, 1, draft.art)

  function pick(p: Print) {
    setFocus(0.5)
    changes({
      art: p,
      ...(subject.kind === 'journal' && !excerpt && draft.text === draft.art.caption ? { text: p.caption } : {}),
    })
  }

  useEffect(() => {
    let live = true
    setFailed(false)
    loadAssets(src)
      .then((result) => {
        if (live) setAssets({ src, result })
      })
      .catch(() => {
        if (live) setFailed(true)
      })
    return () => {
      live = false
    }
  }, [src])

  const artwork = useMemo(
    () => assets?.src === draft.art.src
      ? compose(draft, assets.result, ratio, focus, includeCode ? download : null)
      : undefined,
    [assets, draft, ratio, focus, includeCode],
  )
  const count = artwork?.count ?? 1
  const page = Math.min(number, count - 1)
  useLayoutEffect(() => {
    const destination = canvas.current
    if (!destination) return
    if (artwork) artwork.draw(page, destination)
    else {
      destination.width = 1080
      destination.height = heights[ratio]
    }
  }, [artwork, page, ratio])

  async function exportImage(action: 'copy' | 'one' | 'all') {
    if (!artwork || !canvas.current || busy) return
    setBusy(true)
    setNotice('')
    try {
      if (action === 'copy') {
        await copyPage(canvas.current)
        setNotice('图片已复制，可以粘贴到聊天里')
      } else if (await save(subject.day, artwork, canvas.current, page, action === 'all')) {
        setNotice(action === 'all' ? '已按顺序保存 ' + count + ' 张日签' : '图片已保存到本机')
      }
    } catch (e) {
      setNotice(e instanceof Error && !(e instanceof DOMException) ? e.message : '无法访问剪贴板，请保存图片。')
    } finally {
      setBusy(false)
    }
  }

  const tile = (p: Print) => (
    <button
      type="button"
      key={p.id}
      aria-label={'配图 · ' + p.title}
      title={p.title}
      aria-pressed={p.id === draft.art.id}
      onClick={() => pick(p)}
    >
      <img alt="" src={p.src} loading="lazy" />
      {p.id === draft.art.id && <Check />}
    </button>
  )

  return (
    <div className="share-grid">
      <div className="share-preview">
        <div className="proof">
          <canvas ref={canvas} role="img" aria-label="日签预览" style={{ aspectRatio: '1080 / ' + heights[ratio] }} />
          {!artwork && <p role="status">{failed ? '配图暂时打不开，请换一张。' : '正在排版…'}</p>}
        </div>
        <div className="proof-pager">
          {count > 1 && (
            <button
              aria-label="上一张日签"
              disabled={page === 0 || busy}
              onClick={() => {
                setNumber(page - 1)
                setNotice('')
              }}
            >
              <ChevronLeft />
            </button>
          )}
          <span>
            {count > 1 ? page + 1 + ' / ' + count + '　' : ''}1080 × {heights[ratio]}　PNG
          </span>
          {count > 1 && (
            <button
              aria-label="下一张日签"
              disabled={page + 1 === count || busy}
              onClick={() => {
                setNumber(page + 1)
                setNotice('')
              }}
            >
              <ChevronRight />
            </button>
          )}
        </div>
      </div>
      <fieldset className="share-settings" disabled={busy}>
        <div className="share-setting">
          <h3>版式</h3>
          <div className="share-options">
            {(Object.keys(styles) as Array<keyof typeof styles>).map((key) => (
              <button key={key} aria-pressed={draft.style === key} onClick={() => changes({ style: key })}>
                {styles[key]}
              </button>
            ))}
          </div>
        </div>
        <div className="share-setting">
          <h3>尺寸</h3>
          <div className="share-options share-ratios">
            {(Object.keys(heights) as Ratio[]).map((key) => (
              <button
                key={key}
                aria-pressed={ratio === key}
                title={'1080 × ' + heights[key]}
                onClick={() => {
                  setRatio(key)
                  setNumber(0)
                  setNotice('')
                }}
              >
                <i style={{ aspectRatio: '1080 / ' + heights[key] }} />
                {key}
              </button>
            ))}
          </div>
        </div>
        {download && (
          <div className="share-code">
            <QrCode aria-hidden />
            <label htmlFor="include-download">
              附下载二维码
              <small id="share-code-hint">{count > 1 ? '每张都附上 · ' : ''}扫码打开 Daybreak 下载页</small>
            </label>
            <Switch
              id="include-download"
              aria-label="附下载二维码"
              aria-describedby="share-code-hint"
              checked={includeCode}
              disabled={busy}
              onCheckedChange={(value) => {
                setIncludeCode(value)
                setNumber(0)
                setNotice('')
              }}
            />
          </div>
        )}
        <section className="share-pictures">
          <div className="share-section-title">
            <h3>配图</h3>
            <button aria-expanded={more} onClick={() => setMore(!more)}>
              {more ? '收起' : '更多配图'}
            </button>
          </div>
          <div className={'share-thumbs' + (more ? ' expanded' : '')}>{(more ? preferred : row).map(tile)}</div>
          <div className="photo-actions">
            {!!photos.length && (
              <button aria-expanded={showPrivate} onClick={() => setShowPrivate(!showPrivate)}>
                {showPrivate ? '收起私人照片' : '选用私人照片'}
              </button>
            )}
            <label>
              <ImagePlus />
              {working ? '处理中…' : '选本机照片'}
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                disabled={working}
                onChange={async (e) => {
                  const file = e.currentTarget.files?.[0]
                  e.currentTarget.value = ''
                  if (!file) return
                  setWorking(true)
                  try {
                    const { src } = await readPhoto(file)
                    const p = {
                      id: 'local',
                      title: '本机照片',
                      src,
                      chapter: '我的照片',
                      caption: '',
                      personal: true,
                    }
                    setExtra(p)
                    setShowPrivate(true)
                    pick(p)
                  } catch {
                    toast.error('请选择 20 MB 以内的 JPG、PNG 或 WebP 照片。')
                  } finally {
                    setWorking(false)
                  }
                }}
              />
            </label>
          </div>
          {showPrivate && <div className="share-thumbs personal">{photos.map(tile)}</div>}
          <div className="photo-adjust">
            <span>取景</span>
            <input
              aria-label="取景"
              type="range"
              min="0"
              max="100"
              value={Math.round(focus * 100)}
              onChange={(e) => {
                setFocus(Number(e.target.value) / 100)
                setNotice('')
              }}
            />
            <button
              type="button"
              onClick={() => {
                setFocus(0.5)
                setNotice('')
              }}
            >
              居中
            </button>
          </div>
        </section>
        <div className="share-section-title">
          <h3>标题</h3>
          {!eventStamp && (
            <label className="share-toggle">
              <input
                type="checkbox"
                checked={!!draft.date}
                onChange={(e) => changes({ date: e.target.checked ? subject.day : '' })}
              />
              显示日期
            </label>
          )}
        </div>
        <input
          className="share-title"
          aria-label="日签标题"
          value={draft.heading}
          maxLength={24}
          placeholder="写一个标题"
          onChange={(e) => {
            setNamed(false)
            changes({ heading: e.target.value })
          }}
        />
        {subject.kind === 'occasion' && (
          <label className="share-toggle private-option">
            <input
              type="checkbox"
              checked={named}
              onChange={(e) => {
                setNamed(e.target.checked)
                changes({ heading: e.target.checked ? clip(subject.event.title, 22) : initial.heading })
              }}
            />
            使用日子的原名
          </label>
        )}
        {eventStamp && (
          <div className="share-setting share-date">
            <h3>落款</h3>
            <div className="share-options">
              <button
                aria-pressed={!!draft.date && draft.datePrefix === initial.datePrefix}
                onClick={() => changes({ date: initial.date, datePrefix: initial.datePrefix })}
              >
                记录日期
              </button>
              <button
                aria-pressed={!!draft.date && draft.datePrefix === eventStamp.datePrefix}
                onClick={() => changes({ date: eventStamp.date, datePrefix: eventStamp.datePrefix })}
              >
                {eventStamp.label}
              </button>
              <button aria-pressed={!draft.date} onClick={() => changes({ date: '', datePrefix: '' })}>
                不显示
              </button>
            </div>
          </div>
        )}
        {subject.kind === 'plans' && (
          <details className="share-choices">
            <summary>
              选择要公开的计划 <small>{selected.length ? '已选 ' + selected.length + ' 项' : '默认只显示进度'}</small>
            </summary>
            {subject.rows.map((t) => (
              <label className="share-toggle" key={t.id}>
                <input
                  type="checkbox"
                  checked={selected.some((s) => s.id === t.id)}
                  onChange={(e) => {
                    const ids = new Set(selected.map((s) => s.id))
                    if (e.target.checked) ids.add(t.id)
                    else ids.delete(t.id)
                    changes({ tasks: subject.rows.filter((s) => ids.has(s.id)) })
                  }}
                />
                <span>{t.title}</span>
              </label>
            ))}
          </details>
        )}
        <div className="share-section-title">
          <h3>配文</h3>
          {subject.kind === 'journal' && subject.body.trim() && (
            <label className="share-toggle">
              <input
                type="checkbox"
                checked={excerpt}
                onChange={(e) => {
                  setExcerpt(e.target.checked)
                  changes({ text: e.target.checked ? clip(subject.body.trim(), 1800) : '' })
                }}
              />
              摘录手记
            </label>
          )}
        </div>
        <textarea
          className="share-note"
          aria-label="日签配文"
          rows={3}
          placeholder="写一句想分享的话…"
          value={draft.text}
          onChange={(e) => changes({ text: e.target.value })}
        />
        {subject.kind === 'journal' && excerpt && (
          <p className="share-explanation">
            {subject.body.trim().length > 1800 ? '已摘取开头，可改选想分享的段落。' : ''}修改配文不会改动原手记。
          </p>
        )}
      </fieldset>
      <div className="share-actions">
        <p className={notice ? 'share-notice' : ''} role="status">
          {notice || (
            <>
              <LockKeyhole />
              {draft.art.personal
                ? '这张图包含私人照片，请确认预览。'
                : count > 1
                  ? '已排成 ' + count + ' 张，左右翻看后再保存。'
                  : '只导出预览里的内容，不会自动发布。'}
            </>
          )}
        </p>
        <div>
          <Button disabled={!artwork || busy || working} variant="ghost" onClick={() => void exportImage('copy')}>
            <Copy />
            复制图片
          </Button>
          {count > 1 && (
            <Button disabled={!artwork || busy || working} variant="ghost" onClick={() => void exportImage('one')}>
              保存本张
            </Button>
          )}
          <Button
            disabled={!artwork || busy || working}
            variant="primary"
            onClick={() => void exportImage(count > 1 ? 'all' : 'one')}
          >
            <Download />
            {busy ? '处理中…' : count > 1 ? '保存整组' : '保存图片'}
          </Button>
        </div>
      </div>
    </div>
  )
}
