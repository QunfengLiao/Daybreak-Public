import { useLayoutEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, FolderPlus, Pencil, Trash2, X } from 'lucide-react'
import { Button, Input } from '../../../controls/src/components/ui/fields'
import { PaperPage } from '../../../controls/src/components/ui/layers'
import { usePostcards } from './Postcards'
import { moveMember, nameError, type PrintGroup } from './groups'
import { AddPhotos, Categories, Thumb } from './PrintTiles'
import { photoIndex } from './gallery'
import './group-editor.css'

type Props = { group?: PrintGroup; onDone: (id: string) => void }

function useOrderStrip(ids: string[]) {
  const strip = useRef<HTMLOListElement>(null)
  const reveal = useRef('')
  const [edges, setEdges] = useState({ back: false, next: false })
  useLayoutEffect(() => {
    const el = strip.current
    if (!el) return
    const index = ids.indexOf(reveal.current)
    reveal.current = ''
    if (index >= 0) {
      // Move only the selected row. The library below must retain its scroll
      // position so a user can keep picking neighbouring pictures.
      const item = el.children[index].getBoundingClientRect()
      const row = el.getBoundingClientRect()
      if (item.left < row.left) el.scrollLeft += item.left - row.left - 2
      else if (item.right > row.right) el.scrollLeft += item.right - row.right + 2
    }
    let width = el.clientWidth
    let atEnd = false
    const measure = () => {
      if (atEnd && width !== el.clientWidth) el.scrollLeft = el.scrollWidth
      width = el.clientWidth
      const back = el.scrollLeft > 1
      const next = el.scrollLeft + el.clientWidth < el.scrollWidth - 1
      atEnd = !next && (back || index === ids.length - 1)
      setEdges(old => old.back === back && old.next === next ? old : { back, next })
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    el.addEventListener('scroll', measure, { passive: true })
    return () => { observer.disconnect(); el.removeEventListener('scroll', measure) }
  }, [ids])
  function page(dir: -1 | 1) {
    const el = strip.current
    if (!el || el.children.length < 2) return
    const step = el.children[1].getBoundingClientRect().left - el.children[0].getBoundingClientRect().left
    el.scrollBy({ left: dir * Math.max(1, Math.floor(el.clientWidth / step)) * step,
      behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' })
  }
  return { strip, reveal, edges, page }
}

export function GroupEditor({ group, onDone }: Props) {
  const [open, setOpen] = useState(false)
  const { ready, adding: busy } = usePostcards()
  return <PaperPage open={open} onOpenChange={next => { if (!busy) setOpen(next) }}
    title={group ? '编辑分组' : '新建分组'} closeLabel="关闭分组编辑"
    contentClassName="group-editor" description="按选图顺序轮换。添加的照片存入本机相册，取消分组也会保留。"
    trigger={<Button variant="ghost" disabled={!ready || busy} className="edit-series">
      {group ? <><Pencil />编辑分组</> : <><FolderPlus />新建分组</>}
    </Button>}>
    {open && <Editor group={group} busy={busy}
      cancel={() => setOpen(false)} onDone={id => { setOpen(false); onDone(id) }} />}
  </PaperPage>
}

function Editor({ group, onDone, busy, cancel }: Props & {
  busy: boolean; cancel: () => void
}) {
  const shelf = usePostcards()
  const { album, available, state } = shelf
  const [name, setName] = useState(group?.name || '')
  const [ids, setIds] = useState(group?.ids || [])
  const { strip, reveal, edges, page } = useOrderStrip(ids)
  const [filter, setFilter] = useState('')
  const [confirm, setConfirm] = useState(false)
  const [attempt, setAttempt] = useState(false)
  // A cropped skin can be replaced without a permanent ID. Never add this
  // mutable reference or a path to a personal collection.
  const library = [...album, ...Array.from(available.values()).filter(p => !p.personal)]
  const names = [...new Set(library.map(p => p.chapter))]
  const visible = filter ? library.filter(p => p.chapter === filter) : library
  const reserved = ['全部', '我的相册', '皮肤照片', '固定图片', ...names, ...Array.from(photoIndex.values(), p => p.chapter)]
  const error = nameError(name, state.groups || [], reserved, group?.id)
  function toggle(id: string) {
    if (!ids.includes(id)) reveal.current = id
    setIds(old => old.includes(id) ? old.filter(item => item !== id) : [...old, id])
  }
  function move(i: number, dir: -1 | 1) {
    reveal.current = ids[i]
    setIds(moveMember(ids, i, dir))
  }
  function submit() {
    setAttempt(true)
    if (error || !ids.length || busy) return
    const id = group?.id || 'group-' + crypto.randomUUID()
    shelf.saveGroup({ id, name, ids })
    onDone(id)
  }

  return <>
    <div className="group-name">
      <Input placeholder="分组名称，如「旅行的夏天」" aria-label="分组名称" maxLength={24} autoFocus value={name}
        aria-invalid={!!error && attempt} onChange={e => setName(e.target.value)}
        onKeyDown={e => { if (e.key === 'Enter' && !e.nativeEvent.isComposing && e.keyCode !== 229) submit() }} />
      <AddPhotos onAdd={prints => {
        reveal.current = prints[prints.length - 1].id
        setIds(old => [...new Set([...old, ...prints.map(p => p.id)])])
        setFilter('我的相册')
      }} />
    </div>
    {attempt && (error || !ids.length) && <p role="alert">{error || '请至少选一张图'}</p>}
    <div className="group-selection">
      <span aria-live="polite">已选 {ids.length} 张</span>
      {ids.length > 1 && (edges.back || edges.next) ? <div className="order-nav">
        <button aria-label="向前查看已选图片" disabled={!edges.back} onClick={() => page(-1)}><ChevronLeft /></button>
        <small>查看已选</small>
        <button aria-label="向后查看已选图片" disabled={!edges.next} onClick={() => page(1)}><ChevronRight /></button>
      </div> : <small>{ids.length > 1 ? '用箭头调整顺序' : ids.length ? '可继续选图' : '从下方选择图片'}</small>}
    </div>
    {ids.length > 0 && <ol ref={strip} className="group-order" aria-label="轮换顺序">
      {ids.map((id, i) => {
        const p = available.get(id)
        return <li key={id}>
          {p ? <img src={p.src} alt={p.title} /> : <span>缺图</span>}
          <b>{i + 1}</b>
          <button className="unpick" aria-label={'移出第 ' + (i + 1) + ' 张'} onClick={() => toggle(id)}><X /></button>
          <button aria-label={'前移第 ' + (i + 1) + ' 张'} disabled={!i}
            onClick={() => move(i, -1)}><ChevronLeft /></button>
          <button aria-label={'后移第 ' + (i + 1) + ' 张'} disabled={i === ids.length - 1}
            onClick={() => move(i, 1)}><ChevronRight /></button>
        </li>
      })}
    </ol>}
    <div className="album-scroll group-library">
      <Categories names={names} current={filter} select={setFilter} />
      <div className="print-grid" key={filter}>
        {visible.map(p => <Thumb key={p.id} print={p} selected={ids.includes(p.id)} number={ids.indexOf(p.id) + 1}
          onClick={() => toggle(p.id)}>{p.personal ? '照片 ' + (album.indexOf(p) + 1) : p.title}</Thumb>)}
      </div>
    </div>
    <div className="group-actions">
      {confirm && group ? <>
        <p>原图保留，使用此分组的安排将恢复默认。</p>
        <Button variant="ghost" onClick={() => setConfirm(false)}>返回</Button>
        <Button className="remove-group" disabled={busy} onClick={() => { shelf.deleteGroup(group.id); onDone('') }}>确认删除</Button>
      </> : <>
        {group && <Button variant="ghost" className="remove-group" disabled={busy}
          onClick={() => setConfirm(true)}><Trash2 />删除分组</Button>}
        <Button variant="ghost" disabled={busy} onClick={cancel}>取消</Button>
        <Button variant="primary" disabled={busy} onClick={submit}>保存分组</Button>
      </>}
    </div>
  </>
}
