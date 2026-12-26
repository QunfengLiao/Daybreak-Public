import { useLayoutEffect, useRef, useState } from 'react'
import { Check, ChevronDown, Heart, RotateCcw, LockKeyhole, Pin, RefreshCw, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button, Switch } from '../../../controls/src/components/ui/fields'
import { PaperPage } from '../../../controls/src/components/ui/layers'
import { usePostcards } from './Postcards'
import { dailyPhoto, reel, type Gallery, type Print } from './gallery'
import PictureViewer from './PictureViewer'
import { legacyChoice } from './cache'
import { AddPhotos, Thumb } from './PrintTiles'
import { Collection, WeekLinks } from './Collection'
import { assignedSeries, seriesFor } from './groups'
import type { WeekInfo } from './week'

const modes = { auto: '每日精选', daily: '每日精选', online: '每日摄影', album: '我的相册', fixed: '固定图片' }
const tabs = ['选图', '换图方式', '收藏', '年册'] as const
type Tab = typeof tabs[number]

function Sources({ day, print }: { day: string; print: Print | null }) {
  const shelf = usePostcards()
  const { state, skin, album, downloading, cached, available, ready } = shelf
  const arrangement = assignedSeries(shelf, day)
  const rotation = state.mode === 'daily' && state.rotation && seriesFor(shelf, state.rotation.id)
  const [confirm, setConfirm] = useState('')
  const active = rotation ? 'group' : state.mode === 'auto' ? (skin ? 'fixed' : 'daily') : state.mode
  const fixed = (state.mode === 'auto' ? skin : available.get(state.fixed || '')) || print
  const mode = (id: Exclude<Gallery['mode'], 'auto'>, hint: string) => (
    <button aria-pressed={id === active} disabled={!ready || (id === 'album' && !album.length) || (id === 'fixed' && !print)}
      onClick={() => shelf.change(day, id, id === 'fixed' ? print?.id : undefined)}>
      <b>{modes[id]}</b><small>{hint}</small>
      {active === id && <Check />}
    </button>
  )

  return <div className="print-sources">
    {arrangement?.once && <p className="source-hint">这周已安排「{arrangement.series.name}」。切换默认方式会取消这周的安排，保留其他周的单独安排。</p>}
    <div className="print-modes">
      {mode('daily', '每周一个故事，离线可用')}
      {mode('online', '联网取景，预存七天')}
      {mode('album', album.length ? '每天轮换一张自己的照片' : '先在下方添加照片')}
      {mode('fixed', print ? '一直用「' + (active === 'fixed' && fixed ? fixed : print).title + '」' : '请先选一张图片')}
    </div>
    {!!state.groups?.length && <div className="continuous">
      <strong>每天轮换我的分组</strong>
      {state.groups.map(g => <button key={g.id} aria-pressed={!!rotation && g.id === rotation.id}
        disabled={!ready || !seriesFor(shelf, g.id)} onClick={() => shelf.change(day, 'daily', g.id)}>
        <span>{g.name}</span><small>{g.ids.length} 张</small>
        {rotation && g.id === rotation.id && <Check />}
      </button>)}
    </div>}
    <p className="source-hint">「每日摄影」从 Flickr 的 56 张 CC0 作品中每天选一张。横滑只看已缓存的摄影。自选图片和单独安排的周会保留。</p>
    {state.mode === 'online' && (
      <div className="print-status">
        <span role="status">{downloading ? '正在取图' : available.has(dailyPhoto(day).id) ? '本日照片已存本机' : '本日照片未缓存'} · 已存 {cached} / 7 天</span>
        <Button variant="ghost" disabled={downloading} onClick={shelf.retry}><RefreshCw />重试</Button>
      </div>
    )}
    <div className="line-setting">
      <label htmlFor="show-daily-line">显示每日一句</label>
      <small id="daily-line-hint">随日期更换，点句子可复制</small>
      <Switch id="show-daily-line" aria-describedby="daily-line-hint"
        checked={state.showDailyLine !== false} onCheckedChange={shelf.setDailyLine} />
    </div>
    <div className="album-add">
      <strong>我的相册 <small>{album.length} / 24</small></strong>
      <AddPhotos />
    </div>
    <p className="source-hint"><LockKeyhole />相册和分组只留在这台设备，不随手帐备份导出。分享前需要另选照片。</p>
    {confirm && state.groups?.some(g => g.ids.includes(confirm)) && <p className="source-hint" role="status">
      这张照片也会从分组中移除。{state.groups.some(g => g.ids.length === 1 && g.ids[0] === confirm) && '只含这张照片的分组会一并删除。'}
    </p>}
    {album.length > 0 && <div className="print-grid">
      {album.map((item, i) => <div key={item.id} className="album-entry">
        <Thumb print={item} onClick={() => shelf.remember(day, item.id, true)} selected={item.id === print?.id}>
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

type Props = { day: string; print: Print | null; weeks: WeekInfo[] }

export default function Album({ day, print, weeks, view, browse }: Props & {
  view: string | null; browse: (value: string | null) => void
}) {
  return <PaperPage title="明信片册" description="选择当天的图片，查看每周安排，或编辑自己的分组。" closeLabel="关闭明信片册"
    contentClassName="print-album" open={view !== null} onOpenChange={v => browse(v ? '' : null)}
    trigger={<button className="print-name" aria-label="打开明信片册" title={(print?.title || '每日摄影') + ' · 查看明信片与换图方式'}>
      <span aria-live="polite">{print?.title || '每日摄影'}</span><ChevronDown />
    </button>}>
    {view !== null && <Pages day={day} print={print} weeks={weeks} start={view} close={() => browse(null)} />}
  </PaperPage>
}

function Pages({ day, print, weeks, start, close }: Props & { start: string; close: () => void }) {
  const shelf = usePostcards()
  const { state, available, skin, today } = shelf
  const [tab, setTab] = useState<Tab>(start === 'modes' ? '换图方式' : '选图')
  const [year, setYear] = useState((day > today ? today : day).slice(0, 4))
  const [show, setShow] = useState(start === 'modes' ? '' : start)
  const scroll = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => { scroll.current?.scrollTo({top: 0, behavior: 'instant'}) }, [show, tab])
  const liked = !!print && !!state.favorites[print.id]
  const pinned = !!print && ((state.mode === 'fixed' && state.fixed === print.id) || (state.mode === 'auto' && skin?.id === print.id))
  const manual = !!(state.choices[day] ?? legacyChoice(day))
  const slides = reel(shelf, day, print)
  function choose(p: Print) { shelf.remember(day, p.id, true) }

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
          return <Thumb key={date} print={p} onClick={() => { close(); shelf.visit(date) }}>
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
        {liked.map(p => <Thumb key={p.id} print={p} selected={p.id === print?.id} onClick={() => choose(p)} />)}
      </div>
  }

  return <div className="album-spread">
    <aside className="album-overview">
      {print ? <div className="album-intro">
        <PictureViewer day={day} slides={slides} index={slides.findIndex(p => p.id === print.id)}>
          <button className="album-picture" type="button" aria-label={'查看大图 · ' + print.title} title="点击查看大图">
            <img src={print.src} alt={print.title} />
          </button>
        </PictureViewer>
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
              onClick={() => shelf.change(day, pinned ? 'daily' : 'fixed', pinned ? undefined : print.id)}>
              <Pin />{pinned ? '取消固定' : '固定这张'}
            </Button>
          </div>
          {(manual || shelf.note(day, print) === 'archive') && <button className="restore-print" onClick={() => shelf.follow(day)}>
            <RotateCcw />恢复当天安排
          </button>}
        </div>
      </div> : <div className="album-letter waiting-letter">
        <small>{day.slice(5).replace('-', ' / ')}　每日摄影</small>
        <h3>{dailyPhoto(day).title}</h3>
        <p>{!shelf.ready || shelf.downloading ? '正在取图…' : '照片还没有缓存。联网后可重试，也可以手动选图。'}</p>
      </div>}
      <WeekLinks weeks={weeks} show={tab === '选图' ? show : ''} select={id => { setShow(id); setTab('选图') }} />
    </aside>
    <div className="album-browser">
      <nav aria-label="明信片分类" className="print-tabs">{tabs.map(t =>
        <button key={t} aria-pressed={t === tab} onClick={() => setTab(t)}>{t}</button>
      )}</nav>
      <div className="album-scroll" key={tab} ref={scroll}>
        {tab === '选图' && <Collection day={day} print={print} weeks={weeks} show={show} select={setShow} />}
        {tab === '换图方式' && <Sources day={day} print={print} />}
        {tab === '收藏' && favorites()}
        {tab === '年册' && annual()}
      </div>
    </div>
  </div>
}
