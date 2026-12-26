import { useState, type ReactNode } from 'react'
import { Check, ChevronDown, Heart, ImagePlus, LockKeyhole, Pin, RefreshCw, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '../../../controls/src/components/ui/fields'
import { PaperPage } from '../../../controls/src/components/ui/layers'
import { usePostcards } from './Postcards'
import { chapter, classic, dailyArt, dailyPhoto, drawings, type Gallery, type Print, unique } from './gallery'

const modes = { auto: '每日精选', daily: '每日精选', online: '每日摄影', album: '我的相册', fixed: '固定图片' }
const tabs = ['选图', '换图方式', '收藏', '年册'] as const
type Tab = typeof tabs[number]

function Thumb({ print, onClick, children, selected }: {
  print: Print; onClick: () => void; children?: ReactNode; selected?: boolean
}) {
  return <button type="button" className="print-thumb" onClick={onClick} aria-pressed={selected}>
    <img alt="" src={print.src} loading="lazy" />
    <span>{children || print.title}</span>
    {selected && <Check aria-hidden />}
  </button>
}

function Sources({ day, print }: { day: string; print: Print }) {
  const shelf = usePostcards()
  const { state, skin, album, downloading, cached, available, ready } = shelf
  const [busy, setBusy] = useState(false)
  const [confirm, setConfirm] = useState('')
  const active = state.mode === 'auto' ? (skin ? 'fixed' : 'daily') : state.mode
  const fixed = (state.mode === 'auto' ? skin : available.get(state.fixed || '')) || print
  const mode = (id: Exclude<Gallery['mode'], 'auto'>, hint: string) => (
    <button aria-pressed={id === active} disabled={!ready || (id === 'album' && !album.length)}
      onClick={() => shelf.change(day, id, id === 'fixed' ? print.id : undefined)}>
      <b>{modes[id]}</b><small>{hint}</small>
      {active === id && <Check />}
    </button>
  )

  return <div className="print-sources">
    <div className="print-modes">
      {mode('daily', '每周一个故事，离线可用')}
      {mode('online', '联网取景，预存七天')}
      {mode('album', album.length ? '每天轮换一张自己的照片' : '先在下方添加照片')}
      {mode('fixed', '一直用「' + (active === 'fixed' ? fixed : print).title + '」')}
    </div>
    <p className="source-hint">「每日摄影」从 Flickr 轮换 56 张精选 CC0 照片。联网时预存一周，没有缓存时先看本地插画。</p>
    {state.mode === 'online' && (
      <div className="print-status">
        <span role="status">{downloading ? '正在取图' : available.has(dailyPhoto(day).id) ? '本日照片已存本机' : '本日暂用插画'} · 已存 {cached} / 7 天</span>
        <Button variant="ghost" disabled={downloading} onClick={shelf.retry}><RefreshCw />重试</Button>
      </div>
    )}
    <div className="album-add">
      <strong>我的相册 <small>{album.length} / 24</small></strong>
      <label aria-disabled={busy || !ready || album.length >= 24} className="file-pick">
        <ImagePlus />{busy ? '正在添加' : '添加照片'}
        <input type="file" accept="image/jpeg,image/png,image/webp" multiple disabled={busy || !ready || album.length >= 24}
          onChange={async e => {
            const files = Array.from(e.currentTarget.files || [])
            e.currentTarget.value = ''
            if (!files.length) return
            setBusy(true)
            try { await shelf.add(files) } finally { setBusy(false) }
          }} />
      </label>
    </div>
    <p className="source-hint"><LockKeyhole />照片只留在这台设备，不随手帐备份导出。分享前需要另选。</p>
    {album.length > 0 && <div className="print-grid">
      {album.map((item, i) => <div key={item.id} className="album-entry">
        <Thumb print={item} onClick={() => shelf.remember(day, item.id, true)} selected={item.id === print.id}>
          照片 {i + 1}
        </Thumb>
        {confirm === item.id ? <div className="remove-print">
          <button onClick={() => setConfirm('')}>取消</button>
          <button onClick={async () => { await shelf.remove(item.id); setConfirm('') }}>移除</button>
        </div> : <button className="remove-image" aria-label={'移除照片 ' + (i + 1)}
          onClick={() => setConfirm(item.id)}><Trash2 /></button>}
      </div>)}
    </div>}
  </div>
}

export default function Album({ day, print }: { day: string; print: Print }) {
  const shelf = usePostcards()
  const { state, available, skin, album, today } = shelf
  const [open, setOpen] = useState(false)
  const [tab, setTab] = useState<Tab>('选图')
  const [year, setYear] = useState(today.slice(0, 4))
  const [show, setShow] = useState('')
  const liked = !!state.favorites[print.id]
  const pinned = (state.mode === 'fixed' && state.fixed === print.id) || (state.mode === 'auto' && skin?.id === print.id)
  const todayPick = dailyArt(day, shelf.events)
  function choose(p: Print) { shelf.remember(day, p.id, true) }

  function collection() {
    const week = chapter(day)
    const list = unique([todayPick, ...week, ...classic, ...drawings, skin, ...album,
      ...Array.from(available.values()).filter(p => p.author)])
    const chapters = [...new Set(list.map(p => p.chapter))]
    const visible = show ? list.filter(p => p.chapter === show) : list
    return <>
      <div className="print-index">
        <strong>{show || '全部明信片'}</strong>
        <select aria-label="选择明信片系列" value={show} onChange={e => setShow(e.target.value)}>
          <option value="">全部系列</option>
          {chapters.map(name => <option key={name}>{name}</option>)}
        </select>
      </div>
      <div className="print-grid">
        {visible.map(p => <Thumb key={p.id} print={p} selected={p.id === print.id} onClick={() => choose(p)} />)}
      </div>
    </>
  }

  function annual() {
    const entries = Object.entries(state.history)
      .filter(([date, id]) => date <= today && available.has(id))
      .sort(([a], [b]) => b.localeCompare(a))
    const years = [...new Set([today.slice(0, 4), ...entries.map(([date]) => date.slice(0, 4))])]
    const visible = entries.filter(([date]) => date.startsWith(year))
    return <>
      <div className="print-index"><strong>翻过的 {visible.length} 天</strong>
        <select aria-label="选择明信片年份" value={year} onChange={e => setYear(e.target.value)}>
          {years.map(y => <option key={y} value={y}>{y} 年</option>)}
        </select>
      </div>
      {!visible.length && <p className="album-empty">翻过的日期会在这里留下明信片。</p>}
      <div className="print-grid">
        {visible.map(([date, id]) => {
          const p = available.get(id)!
          return <Thumb key={date} print={p} onClick={() => { setOpen(false); shelf.visit(date) }}>
            {date.slice(5).replace('-', '/')} · {p.title}
          </Thumb>
        })}
      </div>
    </>
  }

  function favorites() {
    const liked = Object.keys(state.favorites).reverse().map(id => available.get(id)).filter((p): p is Print => !!p)
    return !liked.length ? <p className="album-empty"><Heart />点一下明信片旁的爱心，把喜欢的画留下来。</p>
      : <div className="print-grid favorites">
        {liked.map(p => <Thumb key={p.id} print={p} selected={p.id === print.id} onClick={() => choose(p)} />)}
      </div>
  }

  return <PaperPage title="明信片册" description="挑选这一天的画面，或设置以后每天的换图方式。" closeLabel="关闭明信片册"
    contentClassName="print-album" open={open} onOpenChange={v => {
      setOpen(v)
      if (v) { setTab('选图'); setYear(day > today ? today.slice(0, 4) : day.slice(0, 4)); setShow('') }
    }}
    trigger={<button className="print-name" aria-label="打开明信片册" title={print.title + ' · 查看明信片与换图方式'}>
      <span aria-live="polite">{print.title}</span><ChevronDown />
    </button>}>
    {open && <>
      <div className="album-intro">
        <img src={print.src} alt={print.title} />
        <div className="album-letter">
          <small>{day.slice(5).replace('-', ' / ')}　{print.chapter}</small>
          <h3>{print.title}</h3>
          {print.author ? <button title="复制摄影作品出处" className="print-credit" onClick={async () => {
            try {
              await navigator.clipboard.writeText(print.author + ' · CC0 · ' + print.source)
              toast.success('已复制作者和作品地址')
            } catch { toast.error('复制失败，请重试') }
          }}>摄影 · {print.author}　CC0 ↗</button> : <p>{print.personal ? '仅保存在本机' : print.caption || '初版手帐中的风景。'}</p>}
          <div className="print-tools">
            <Button variant="ghost" onClick={() => shelf.favorite(day, print.id)} aria-pressed={liked}>
              <Heart fill={liked ? 'currentColor' : 'none'} />{liked ? '已收藏' : '收藏'}
            </Button>
            <Button variant="ghost" aria-pressed={pinned}
              onClick={() => shelf.change(day, pinned ? 'daily' : 'fixed', print.id)}>
              <Pin />{pinned ? '取消固定' : '固定这张'}
            </Button>
          </div>
        </div>
      </div>
      <nav aria-label="明信片分类" className="print-tabs">{tabs.map(t =>
        <button key={t} aria-pressed={t === tab} onClick={() => setTab(t)}>{t}</button>
      )}</nav>
      <div className="album-scroll" key={tab}>
        {tab === '选图' && collection()}
        {tab === '换图方式' && <Sources day={day} print={print} />}
        {tab === '收藏' && favorites()}
        {tab === '年册' && annual()}
      </div>
    </>}
  </PaperPage>
}
