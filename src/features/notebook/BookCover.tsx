import { useState } from 'react'
import { ArrowRight, Bookmark, Layers, Pause } from 'lucide-react'
import { Button } from '../../../controls/src/components/ui/fields'
import { festival } from '../life/lunar'
import { photoStyle, type Photo, type Skin } from '../skins/appearance'
import OccasionArt from '../life/OccasionArt'
import type { useNotebook } from './Notebook'
import type { useDeskCard } from './MorningDesk'
import { jackets, jacketFor } from './jackets'
import JacketShelf, { type JacketProof } from './JacketShelf'
import './react-cover.css'

const resume = { plans: '继续看日程', focus: '回到心流', journal: '继续写手记', life: '回到岁时' }
type Props = {
  book: ReturnType<typeof useNotebook>
  card: ReturnType<typeof useDeskCard>
  first: string
  today: string
  skin: Skin
  bookmark?: { panel: keyof typeof resume; day?: string }
  timer?: { left: string; paused: boolean }
  onTurn?: () => void
  onToday?: () => void
  linked: Photo | null
  unlink: () => Promise<boolean>
  preview?: boolean
}

function pageDate(day: string, today: string) {
  const year = day.slice(0, 4) === today.slice(0, 4) ? '' : day.slice(0, 4) + ' 年 '
  return year + Number(day.slice(5, 7)) + ' 月 ' + Number(day.slice(8)) + ' 日'
}

export default function BookCover({ book, card, first, today, skin, bookmark, timer, onTurn, onToday, linked, unlink, preview }: Props) {
  const [proof, setProof] = useState<JacketProof>()
  const jacket = jacketFor(skin, proof ? proof.jacket : book.data.jacket)
  const holiday = festival(today)
  const mode = holiday ? (/七夕|情人/.test(holiday) ? 'together' : 'annual') : 'until'
  const synced = proof?.disconnect ? null : linked
  const cover = synced?.src ?? (proof ? proof.cover : book.data.cover)
  const date = bookmark?.day ? pageDate(bookmark.day, today) : pageDate(today, today)
  const action = timer && bookmark?.panel === 'focus' ? '回到专注' : bookmark ? resume[bookmark.panel] : '翻开手帐'
  const label = bookmark?.day ? '上次 · ' + date : bookmark ? date : '始于 ' + first.replaceAll('-', ' . ')

  return (
    <section className="hardcover" data-jacket={jacket} data-timed={!!timer || undefined} aria-label="手帐封面" inert={preview}>
      <div className="cover-back" aria-hidden />
      <div className="cover-pages" aria-hidden />
      <i className="cover-silk" aria-hidden />
      <div className="cover-tools" data-no-turn>
        {preview ? <button type="button" className="cover-tab"><Layers /><span>换封面</span></button>
          : <JacketShelf book={book} skin={skin} card={card} linked={linked} unlink={unlink} preview={setProof} />}
      </div>
      <div className="linen">
        <div className="cover-design">
          <div className="cover-date"><i />{holiday && !cover ? holiday : 'DAILY JOURNAL'}<i /></div>
          <strong>Daybreak</strong>
          <div className={'cover-stamp' + (synced ? ' linked' : '')}>
            <div className="cover-image">
              {synced ? <img className="occasion-art" style={photoStyle(synced)} src={synced.src} alt="皮肤照片" draggable={false} />
                : cover || !holiday ? <img className="occasion-art" src={cover || jackets[jacket].image}
                  alt={cover ? '封面照片' : jackets[jacket].name} draggable={false} />
                : <OccasionArt mode={mode} />}
            </div>
          </div>
        </div>
        <div className="cover-bottom">
          <div className="cover-place" aria-live="off">
            {timer ? timer.left ? <span className="cover-time" role="timer" aria-label={timer.paused ? '已暂停' : '专注中'}>
              {timer.paused && <small><Pause />已暂停</small>}{timer.left}
            </span> : <span>专注时间到</span> : <span><Bookmark />{label}</span>}
          </div>
          <div className="cover-open">
            <button type="button" aria-label="翻开手帐" aria-description={action} onClick={onTurn} disabled={book.processing || book.busy}>
              {action} <ArrowRight />
            </button>
            {onToday && <button type="button" className="cover-now" disabled={book.processing || book.busy} onClick={onToday}>
              翻到今天
            </button>}
          </div>
        </div>
        {book.error && !proof && !preview && (
          <div className="cover-error" role="alert" data-no-turn>
            {book.error}
            <Button variant="ghost" onClick={() => void book.load()}>重新读取</Button>
          </div>
        )}
      </div>
    </section>
  )
}
