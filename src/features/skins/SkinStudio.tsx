import { memo, useRef, useState, type ChangeEvent } from 'react'
import { BookOpen, Check, ChevronLeft, ChevronRight, Eye, ImagePlus, Palette, Trash2, Undo2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '../../../controls/src/components/ui/fields'
import { Blossom, BlueCoast, PineWood, Wisteria } from '../../components/BookplateArt'
import { FolioDialog } from '../notebook/FolioDialog'
import { usePostcards } from '../postcards/Postcards'
import { usePage } from '../usePage'
import { initial, photoStyle, photoTargets, presentation, readPhoto, skins, type Appearance, type Presentation, type Skin } from './appearance'
import PhotoCrop from './PhotoCrop'
import beacon from '../../assets/beacon.svg'
import './react-skins.css'

const modes = [
  { mode: 'postcard', name: '仅换明信片' },
  { mode: 'personal', name: '个人专属皮肤' },
  { mode: 'background', name: '照片背景' },
] as const

const Sample = memo(function Sample({ skin }: { skin: Skin }) {
  return <span className="sample" data-sample={skin} aria-hidden>
    <i />
    <b>{skin === 'poster' ? '25' : skin === 'cinema' ? 'No. 25' : 'Daybreak'}</b>
    {skin === 'paper' && <img src={beacon} alt="" />}
    {skin === 'petal' && <Blossom dark={false} />}
    {skin === 'coast' && <BlueCoast dark={false} />}
    {skin === 'forest' && <PineWood dark />}
    {skin === 'lilac' && <Wisteria dark={false} />}
  </span>
})

export function useSkinEditor() {
  const page = usePage<Appearance>(initial)
  const [draft, setDraft] = useState<Appearance>()
  const [preview, setPreview] = useState<'spread' | 'cover' | null>(null)
  const value = draft ?? page.data
  const targets = photoTargets(value.photo)
  const previewCard = !!(targets.card?.presentation && draft?.photo && draft.photo !== page.data.photo)
  return { ...page, value, draft, setDraft, preview, setPreview, targets, previewCard }
}

export default function SkinStudio({ editor }: { editor: ReturnType<typeof useSkinEditor> }) {
  const { data, ready, busy, error, save, load, value, setDraft, preview, setPreview, previewCard } = editor
  const shelf = usePostcards()
  const [open, setOpen] = useState(false)
  const [adjust, setAdjust] = useState(false)
  const [processing, setProcessing] = useState(false)
  const [warning, setWarning] = useState('')
  const input = useRef<HTMLInputElement>(null)
  const request = useRef(0)
  const { photo } = value
  const layout = photo && presentation(photo)
  const disabled = processing || busy || !ready

  function show(next: boolean) {
    if (busy) return
    request.current++
    setProcessing(false)
    setWarning('')
    setAdjust(false)
    setPreview(null)
    setDraft(undefined)
    setOpen(next)
    if (next && !ready) void load()
  }

  function update(values: Partial<Appearance>) {
    setDraft({ ...value, ...values })
  }

  function setLayout(next: Presentation) {
    if (!photo) return
    update({ photo: { ...photo, presentation: next, enabled: true } })
  }

  async function choose(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file || disabled) return
    const id = ++request.current
    setWarning('')
    setProcessing(true)
    try {
      const result = await readPhoto(file)
      if (id !== request.current) return
      update({ photo: {
        ...result, opacity: photo?.opacity ?? 80,
        presentation: layout ?? { mode: 'personal', cover: false },
      } })
      setAdjust(true)
    } catch (e) {
      if (id === request.current) setWarning(e instanceof Error ? e.message : '无法读取这张照片。')
    } finally {
      if (id === request.current) setProcessing(false)
    }
  }

  async function apply() {
    if (disabled) return
    if (await save(value)) {
      if (previewCard) shelf.activatePhoto()
      show(false)
      if (value.photo && value.photo !== data.photo) toast.success('照片设置已保存')
    } else setPreview(null)
  }

  function reset() {
    setDraft({ ...initial, photo: photo ? { ...photo, enabled: false } : null })
    setAdjust(false)
    setWarning('')
  }

  return (
    <FolioDialog
      className="studio"
      title={adjust ? '调整照片' : '手帐皮肤'}
      open={open}
      onOpenChange={show}
      closeLabel="关闭"
      pending={busy}
      preview={!!preview}
      onEndPreview={() => setPreview(null)}
      leading={
        adjust && (
          <Button
            variant="ghost"
            className="close"
            aria-label="返回皮肤"
            disabled={disabled}
            onClick={() => setAdjust(false)}
          >
            <ChevronLeft />
          </Button>
        )
      }
      trigger={
        <Button variant="ghost" className="skin-trigger" title="皮肤" aria-label="皮肤" disabled={busy}>
          <Palette />
          <span className="tool-label">皮肤</span>
        </Button>
      }
    >
      <div className="studio-body">
        {error && (
          <div role="alert" className="studio-error">
            {error}
            {!ready && (
              <Button
                variant="ghost"
                disabled={busy}
                onClick={() => {
                  setDraft(undefined)
                  setAdjust(false)
                  void load()
                }}
              >
                重新读取
              </Button>
            )}
          </div>
        )}
        {ready && (
          <>
            <input
              hidden
              ref={input}
              id="skin-photo"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={choose}
            />
            {adjust && photo && layout ? (
              <>
                <div className="photo-modes" role="group" aria-label="照片用途">
                  {modes.map(({ mode, name }) => (
                    <button type="button" key={mode} aria-pressed={layout.mode === mode} disabled={disabled}
                      onClick={() => {
                        if (layout.mode === mode) return
                        if (mode === 'background') setLayout({ mode, card: false })
                        else if (mode === 'personal') setLayout({ mode, cover: false })
                        else setLayout({ mode })
                      }}>
                      {name}
                    </button>
                  ))}
                </div>
                <p className="mode-hint" role="status">
                  {layout.mode === 'personal' ? '相框跟随照片比例，手帐从照片取色，页脚插画变淡。'
                    : layout.mode === 'postcard' ? '只替换日程里的明信片，保留原来的纸张和背景。'
                    : photo.presentation ? '照片铺满日程的配图页，也用作桌面背景。文字区保留纸色。' : '正在沿用旧版桌面背景。调整后，照片也会铺满日程的配图页。'}
                </p>
                <PhotoCrop
                  photo={photo}
                  onChange={(p) => {
                    if (!disabled) update({ photo: { ...p, presentation: layout } })
                  }}
                />
                {layout.mode === 'personal' && (
                  <div className="photo-option">
                    <label>
                      <input type="checkbox" checked={layout.cover} disabled={disabled}
                        onChange={e => setLayout({ ...layout, cover: e.target.checked })} />
                      同步到手帐封面
                    </label>
                    {layout.cover && <Button variant="ghost" disabled={disabled} onClick={() => setPreview('cover')}>
                      <BookOpen />预览封面
                    </Button>}
                  </div>
                )}
                {layout.mode === 'background' && (
                  <div className="photo-option">
                    <label>
                      <input type="checkbox" checked={layout.card} disabled={disabled}
                        onChange={e => setLayout({ ...layout, card: e.target.checked })} />
                      明信片也用这张照片
                    </label>
                  </div>
                )}
                <div className="photo-links">
                  <Button variant="ghost" disabled={disabled} onClick={() => input.current?.click()}>
                    <ImagePlus />
                    换一张
                  </Button>
                  <Button
                    variant="ghost"
                    className="forget"
                    disabled={disabled}
                    onClick={() => {
                      update({ photo: null })
                      setAdjust(false)
                      setWarning('')
                    }}
                  >
                    <Trash2 />
                    移除照片
                  </Button>
                </div>
              </>
            ) : (
              <>
                <div className="swatches" role="group" aria-label="选择纸张">
                  {skins.map((skin) => (
                    <button
                      type="button"
                      key={skin.key}
                      className="swatch"
                      aria-label={skin.title}
                      aria-pressed={value.skin === skin.key}
                      disabled={disabled}
                      onClick={() => update({ skin: skin.key })}
                    >
                      <Sample skin={skin.key} />
                      <span className="sample-name">{skin.title}</span>
                      {value.skin === skin.key && (
                        <span className="tick">
                          <Check />
                        </span>
                      )}
                    </button>
                  ))}
                </div>
                {!photo ? (
                  <button className="pick-photo" disabled={disabled} onClick={() => input.current?.click()}>
                    <ImagePlus />
                    <span>
                      <b>用自己的照片</b>
                      <small>设为明信片、专属皮肤或背景 · 最大 20 MB</small>
                    </span>
                    <ChevronRight />
                  </button>
                ) : (
                  <div className="pick-photo saved-photo">
                    <span className="mini-photo">
                      <img src={photo.src} alt="" style={photoStyle(photo)} />
                    </span>
                    <span>
                      <b>我的照片</b>
                      <small>{photo.enabled ? modes.find(m => m.mode === layout?.mode)?.name : '已停用 · 仅保留在本机'}</small>
                    </span>
                    <Button
                      variant="ghost"
                      disabled={disabled}
                      onClick={() => {
                        update({ photo: { ...photo, enabled: true } })
                        setAdjust(true)
                      }}
                    >
                      调整
                    </Button>
                    <Button
                      variant="ghost"
                      disabled={disabled}
                      onClick={() => update({ photo: { ...photo, enabled: !photo.enabled } })}
                    >
                      {photo.enabled ? '停用' : '使用'}
                    </Button>
                  </div>
                )}
              </>
            )}
            {warning && (
              <p role="alert" className="studio-error">
                {warning}
              </p>
            )}
            <p className="studio-note" role="status">
              {processing ? '正在处理照片…'
                : adjust && layout?.mode === 'personal' && layout.cover ? '原封面会保留，取消同步即可恢复。'
                : adjust && editor.targets.card ? '应用后默认显示这张照片。停用后恢复原换图方式。'
                : '照片仅保存在本机。更换纸张不会改动记录。'}
            </p>
          </>
        )}
      </div>
      <div className="studio-bottom">
        {!preview && (
          <Button variant="ghost" disabled={disabled} onClick={reset}>
            恢复默认
          </Button>
        )}
        <Button variant="ghost" disabled={disabled} onClick={() => setPreview(preview ? null : 'spread')}>
          {preview ? (
            <>
              <Undo2 />
              返回调整
            </>
          ) : (
            <>
              <Eye />
              预览整页
            </>
          )}
        </Button>
        <Button variant="ghost" className="cancel-skin" disabled={busy} onClick={() => show(false)}>
          取消
        </Button>
        <Button variant="primary" disabled={disabled} onClick={apply}>
          应用皮肤
        </Button>
      </div>
    </FolioDialog>
  )
}
