import { Check, ImagePlus } from 'lucide-react'
import type { ReactNode } from 'react'
import { usePostcards } from './Postcards'
import type { Print } from './gallery'

export function Thumb({ print, onClick, children, selected, number }: {
  print: Print; onClick: () => void; children?: ReactNode; selected?: boolean; number?: number
}) {
  return <button type="button" className="print-thumb" onClick={onClick} aria-pressed={selected}>
    <img alt="" src={print.src} loading="lazy" />
    <span>{children || print.title}</span>
    {selected && (number ? <b aria-hidden>{number}</b> : <Check aria-hidden />)}
  </button>
}

export function Categories({ names, current, select, children }: {
  names: string[]; current: string; select: (value: string) => void; children?: ReactNode
}) {
  return <div className="series-index" role="group" aria-label="选择明信片系列">
    {['', ...names].map(name => <button key={name} type="button" aria-pressed={current === name}
      onClick={() => select(name)}>{name || '全部'}</button>)}
    {children}
  </div>
}

export function AddPhotos({ onAdd }: {
  onAdd?: (prints: Print[]) => void
}) {
  const { ready, album, add, adding } = usePostcards()
  const full = album.length >= 24
  const disabled = adding || !ready || full
  return <label aria-disabled={disabled} className="file-pick">
    <ImagePlus />{adding ? '正在添加' : full ? '相册已满' : '添加照片'}
    <input type="file" accept="image/jpeg,image/png,image/webp" multiple disabled={disabled}
      onChange={async e => {
        const files = Array.from(e.currentTarget.files || [])
        e.currentTarget.value = ''
        if (!files.length) return
        const prints = await add(files)
        if (prints.length) onAdd?.(prints)
      }} />
  </label>
}
