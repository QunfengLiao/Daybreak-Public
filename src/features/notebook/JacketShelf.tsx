import { useState } from 'react'
import { Check, Layers } from 'lucide-react'
import { Button, Switch } from '../../../controls/src/components/ui/fields'
import { PaperPage } from '../../../controls/src/components/ui/layers'
import { skins, type Skin } from '../skins/appearance'
import { jacketFor, jackets } from './jackets'
import type { useNotebook } from './Notebook'

interface Props {
  book: ReturnType<typeof useNotebook>
  skin: Skin
  photo?: string | null
  preview: (key?: Skin) => void
}

export default function JacketShelf({ book, skin, photo, preview }: Props) {
  const [open, setOpen] = useState(false)
  const [pinned, setPinned] = useState<Skin>()
  const jacket = jacketFor(skin, pinned)
  const disabled = !book.ready || book.busy || book.processing
  function select(next?: Skin) {
    setPinned(next)
    preview(jacketFor(skin, next))
  }
  function show(next: boolean) {
    if (book.busy) return
    if (next) setPinned(book.data.jacket)
    else preview()
    setOpen(next)
  }
  async function apply() {
    if (disabled) return
    if (await book.save({ ...book.data, jacket: pinned })) {
      preview()
      setOpen(false)
    }
  }
  return (
    <PaperPage title="选择书皮" description={photo ? '换书皮会保留你的封面照片。' : '只更换封面，册内的纸张和文字保持原样。'}
      contentClassName="jacket-shelf" closeLabel="关闭书皮选择" open={open} onOpenChange={show}
      trigger={<Button variant="ghost" disabled={disabled} aria-label="换书皮"><Layers />换书皮</Button>}>
      <div className="jacket-grid" role="group" aria-label="手帐书皮">
        {skins.map(({ key, title }) => (
          <button key={key} type="button" aria-pressed={jacket === key} aria-label={jackets[key].name}
            title={title + ' · ' + jackets[key].name} disabled={disabled} onClick={() => select(key)}>
            <span className="jacket-sample" data-jacket={key}>
              <b>Daybreak</b>
              <img alt="" src={photo ?? jackets[key].image} draggable={false} />
            </span>
            <span className="sample-title">{jacket === key && <Check />}{jackets[key].name}</span>
          </button>
        ))}
      </div>
      <div className="jacket-preference">
        <label htmlFor="follow-paper">跟随皮肤</label>
        <Switch id="follow-paper" aria-label="跟随皮肤" disabled={disabled} checked={!pinned}
          onCheckedChange={follow => select(follow ? undefined : jacket)} />
        <Button variant="ghost" onClick={() => show(false)} disabled={book.busy}>取消</Button>
        <Button variant="primary" disabled={disabled || pinned === book.data.jacket} onClick={() => void apply()}>使用书皮</Button>
      </div>
      {book.error && <p role="alert">{book.error}</p>}
    </PaperPage>
  )
}
