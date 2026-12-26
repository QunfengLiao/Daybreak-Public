import { useRef, useState, type ChangeEvent } from 'react'
import { ArrowRight, Bookmark, ImagePlus, Layers, Timer } from 'lucide-react'
import { Button } from '../../../controls/src/components/ui/fields'
import { festival } from '../life/lunar'
import { photoStyle, readPhoto, type Photo, type Skin } from '../skins/appearance'
import OccasionArt from '../life/OccasionArt'
import type { useNotebook } from './Notebook'
import { jackets, jacketFor } from './jackets'
import JacketShelf from './JacketShelf'
import './react-cover.css'

type Props = {
  book: ReturnType<typeof useNotebook>
  first: string
  today: string
  skin: Skin
  bookmark?: string
  timerNote?: string
  onTurn?: () => void
  onToday?: () => void
  linked: Photo | null
  unlink: () => Promise<boolean>
  preview?: boolean
}

export default function BookCover({ book, first, today, skin, bookmark, timerNote, onTurn, onToday, linked, unlink, preview }: Props) {
  const input = useRef<HTMLInputElement>(null)
  const [warning, setWarning] = useState('')
  const [trying, setTrying] = useState<Skin>()
  const jacket = trying ?? jacketFor(skin, book.data.jacket)
  const holiday = festival(today)
  const mode = holiday ? (/七夕|情人/.test(holiday) ? 'together' : 'annual') : 'until'
  const disabled = book.busy || book.processing || !book.ready
  const cover = linked?.src ?? book.data.cover

  async function choose(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file || disabled) return
    setWarning('')
    book.setProcessing(true)
    try {
      const result = await readPhoto(file)
      await book.save({ ...book.data, cover: result.src })
    } catch (error) {
      setWarning(error instanceof Error ? error.message : '未能读取封面。')
    } finally {
      book.setProcessing(false)
    }
  }

  return (
    <section className="hardcover" data-jacket={jacket} aria-label="手帐封面" inert={preview}>
      <div className="linen">
        <div className="cover-tools" data-no-turn>
          {preview ? <Button variant="ghost"><Layers />换书皮</Button> :
            <JacketShelf book={book} skin={skin} photo={cover} preview={setTrying} />}
          {!preview && (
            <input
              hidden
              id="cover-photo"
              ref={input}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={choose}
            />
          )}
          {linked ? (
            <Button variant="ghost" disabled={disabled} onClick={async () => {
              setWarning('')
              if (!await unlink()) setWarning('暂未取消封面同步，请重试。')
            }}>取消封面同步</Button>
          ) : cover && (
            <Button
              variant="ghost"
              disabled={disabled}
              onClick={() => {
                setWarning('')
                void book.save({ ...book.data, cover: null })
              }}
            >
              恢复插画
            </Button>
          )}
          <Button
            variant="ghost"
            hidden={!!linked}
            disabled={disabled}
            onClick={() => input.current?.click()}
            aria-label="更换封面照片"
          >
            <ImagePlus />
            {book.processing ? '处理中…' : '换照片'}
          </Button>
        </div>
        <div className="cover-design" key={jacket}>
          <div className="cover-date">
            <i />
            {holiday && !cover ? holiday : 'DAILY JOURNAL'}
            <i />
          </div>
          <strong>Daybreak</strong>
          <div className={'cover-stamp' + (linked ? ' linked' : '')}>
            <div className="cover-image">
              {linked ? <img className="occasion-art" style={photoStyle(linked)} src={linked.src} alt="皮肤照片" />
                : cover || !holiday ? <img className="occasion-art" src={cover || jackets[jacket].image}
                  alt={cover ? '封面照片' : jackets[jacket].name} draggable={false} />
                : <OccasionArt mode={mode} />}
            </div>
          </div>
          <time dateTime={first}>始于 {first.replaceAll('-', ' . ')}</time>
        </div>
        <div className="cover-bottom">
          {(bookmark || timerNote) && <div className="cover-place">
            {bookmark && <span><Bookmark />{bookmark}</span>}
            {timerNote && <span><Timer />{timerNote}</span>}
          </div>}
          <div className="cover-open">
            <Button variant="ghost" onClick={onTurn} disabled={book.processing || book.busy}>
              翻开手帐 <ArrowRight />
            </Button>
            {onToday && (
              <Button variant="ghost" className="cover-now" disabled={book.processing || book.busy} onClick={onToday}>
                回到今天
              </Button>
            )}
          </div>
        </div>
        {(book.error || warning) && (
          <div className="cover-error" role="status">
            {book.error || warning}
            {book.error && (
              <Button variant="ghost" onClick={() => book.load()}>
                重新读取
              </Button>
            )}
          </div>
        )}
      </div>
    </section>
  )
}
