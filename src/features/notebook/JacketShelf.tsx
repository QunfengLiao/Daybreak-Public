import { useRef, useState, type ChangeEvent } from 'react'
import { Check, ImagePlus, Layers } from 'lucide-react'
import { Button, Switch } from '../../../controls/src/components/ui/fields'
import { PaperPage } from '../../../controls/src/components/ui/layers'
import { readPhoto, skins, type Photo, type Skin } from '../skins/appearance'
import { jacketFor, jackets } from './jackets'
import type { useDeskCard } from './MorningDesk'
import type { useNotebook } from './Notebook'

export type JacketProof = { jacket?: Skin; cover: string | null; disconnect?: boolean }

interface Props {
  book: ReturnType<typeof useNotebook>
  card: ReturnType<typeof useDeskCard>
  skin: Skin
  linked: Photo | null
  unlink: () => Promise<boolean>
  preview: (next?: JacketProof) => void
}

export default function JacketShelf({ book, card, skin, linked, unlink, preview }: Props) {
  const [draft, setDraft] = useState<JacketProof>()
  const [showCard, setShowCard] = useState(card.visible)
  const [warning, setWarning] = useState('')
  const input = useRef<HTMLInputElement>(null)
  const jacket = jacketFor(skin, draft?.jacket)
  const synced = !!linked && !draft?.disconnect
  const photo = synced ? linked.src : draft?.cover
  const disabled = !book.ready || book.busy || book.processing
  const changed = draft && (draft.jacket !== book.data.jacket || draft.cover !== book.data.cover)
  function proof(next?: JacketProof) {
    setDraft(next)
    preview(next)
    setWarning('')
  }
  function show(next: boolean) {
    if (book.busy || book.processing || (next && !book.ready)) return
    setShowCard(card.visible)
    proof(next ? { jacket: book.data.jacket, cover: book.data.cover } : undefined)
  }
  async function choose(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file || disabled || !draft) return
    setWarning('')
    book.setProcessing(true)
    try {
      const result = await readPhoto(file)
      proof({ ...draft, cover: result.src })
    } catch (error) {
      setWarning(error instanceof Error ? error.message : '未能读取封面。')
    } finally {
      book.setProcessing(false)
    }
  }
  async function apply() {
    if (!draft || disabled) return
    book.setProcessing(true)
    try {
      const { jacket, cover, disconnect } = draft
      if (changed && !await book.save({ ...book.data, jacket, cover })) return
      if (disconnect && linked && !await unlink()) {
        setWarning((changed ? '独立封面已保存。' : '') + '暂未取消封面同步，请重试。')
        return
      }
      card.show(showCard)
      proof()
    } finally {
      book.setProcessing(false)
    }
  }
  return (
    <PaperPage title="换封面" description="只更换封面，内页的纸张和文字保持原样。"
      contentClassName="jacket-shelf" closeLabel="关闭封面设置" open={!!draft} onOpenChange={show}
      trigger={<button className="cover-tab" type="button" disabled={disabled}><Layers /><span>换封面</span></button>}>
      {draft && <>
        <div className="jacket-grid" role="group" aria-label="手帐书皮">
          {skins.map(({ key, title }) => (
            <button key={key} type="button" aria-pressed={jacket === key} aria-label={jackets[key].name}
              title={title + ' · ' + jackets[key].name} disabled={disabled} onClick={() => proof({ ...draft, jacket: key })}>
              <span className="jacket-sample" data-jacket={key}>
                <b>Daybreak</b>
                <img alt="" src={photo ?? jackets[key].image} draggable={false} />
              </span>
              <span className="sample-title">{jacket === key && <Check />}{jackets[key].name}</span>
            </button>
          ))}
        </div>
        <div className="jacket-settings">
          <div className="jacket-option">
            <label htmlFor="follow-paper">跟随皮肤</label>
            <Switch id="follow-paper" aria-label="跟随皮肤" disabled={disabled} checked={!draft.jacket}
              onCheckedChange={follow => proof({ ...draft, jacket: follow ? undefined : jacket })} />
          </div>
          <div className="jacket-option">
            <label htmlFor="show-card">桌面日签</label>
            <Switch id="show-card" aria-label="桌面日签" disabled={disabled} checked={showCard} onCheckedChange={setShowCard} />
          </div>
        </div>
        <div className="jacket-photo">
          {synced ? <>
            <span>正在使用皮肤照片</span>
            <Button variant="ghost" disabled={disabled} onClick={() => proof({ ...draft, disconnect: true })}>取消封面同步</Button>
          </> : <>
            <input hidden id="cover-photo" ref={input} type="file" accept="image/jpeg,image/png,image/webp" onChange={choose} />
            <Button variant="ghost" disabled={disabled} onClick={() => input.current?.click()}>
              <ImagePlus />{book.processing ? '处理中…' : photo ? '更换照片' : '用自己的照片'}
            </Button>
            {photo && <Button variant="ghost" disabled={disabled} onClick={() => proof({ ...draft, cover: null })}>恢复插画</Button>}
          </>}
        </div>
        {(warning || book.error) && <p role="alert">{warning || book.error}</p>}
        <div className="jacket-preference">
          <Button variant="ghost" onClick={() => show(false)} disabled={book.busy || book.processing}>取消</Button>
          <Button variant="primary" disabled={disabled || (!changed && !draft.disconnect && showCard === card.visible)} onClick={() => void apply()}>保存封面</Button>
        </div>
      </>}
    </PaperPage>
  )
}
