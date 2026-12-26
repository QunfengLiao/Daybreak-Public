import {
  createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode,
} from 'react'
import { toast } from 'sonner'
import { readPhoto, type Photo } from '../skins/appearance'
import type { Occasion } from '../life/dates'
import {
  classic, dailyPhoto, drawings, forgetPhoto, nextPhotos, photoNote, selection, withSkin, type Gallery, type Print, type Shelf,
} from './gallery'
import { addPicture, cachedPictures, fetchPrint, legacyChoice, loadGallery, removePicture, saveGallery } from './cache'
import { removeGroup, saveGroup, setWeek, type PrintGroup } from './groups'

const albumLimit = 24

type Postcards = Shelf & {
  ready: boolean
  previewing: boolean
  activatePhoto: () => void
  downloading: boolean
  cached: number
  adding: boolean
  retry: () => void
  setDailyLine: (show: boolean) => void
  change: (day: string, mode: Gallery['mode'], id?: string) => void
  remember: (day: string, id: string, manual?: boolean) => void
  favorite: (day: string, id: string) => void
  add: (files: File[]) => Promise<Print[]>
  arrange: (day: string, id?: string) => void
  follow: (day: string) => void
  saveGroup: (group: PrintGroup) => void
  deleteGroup: (id: string) => void
  remove: (id: string) => Promise<void>
  current: (day: string) => Print | null
  note: (day: string, print: Print | null) => ReturnType<typeof photoNote>
  visit: (day: string) => void
}

const Context = createContext<Postcards | null>(null)
export function usePostcards() {
  const shelf = useContext(Context)
  if (!shelf) throw Error('Missing postcard shelf')
  return shelf
}

type Props = {
  children: ReactNode
  photo: Photo | null
  previewing: boolean
  previewCard: boolean
  today: string
  selected: string
  events: Occasion[]
  visit: (day: string) => void
}

export default function PostcardProvider({ children, photo, today, selected, events, visit, previewing, previewCard }: Props) {
  const [saved, update] = useState(loadGallery)
  const state = withSkin(saved, today, !!photo?.presentation, previewCard)
  const [extra, setExtra] = useState<Print[]>([])
  const [ready, setReady] = useState(false)
  const [adding, setAdding] = useState(false)
  const importing = useRef(false)
  const [downloading, setDownloading] = useState(false)
  const [round, setRound] = useState(0)
  const stored = useRef(new Set<string>())
  const warned = useRef(false)
  const retry = useCallback(() => {
    if (!navigator.onLine) {
      toast.info('当前离线，联网后会自动重试')
      return
    }
    setRound(r => r + 1)
  }, [])

  useEffect(() => {
    let live = true
    cachedPictures().then(results => {
      if (!live) return
      stored.current = new Set(results.map(p => p.id))
      setExtra(results)
    }).catch(() => {
      if (live) toast.error('暂时无法读取本机相册，请稍后重试')
    }).finally(() => { if (live) setReady(true) })
    return () => { live = false }
  }, [])

  useEffect(() => {
    if (!ready) return
    try { saveGallery(saved) } catch {
      if (!warned.current) toast.error('本机存储空间不足，明信片选择仅在此次打开时有效')
      warned.current = true
    }
  }, [saved, ready])

  // Cache today's print first, then the next six. A different selected date only
  // needs its own photo. Leaving online mode immediately stops the queue.
  useEffect(() => {
    if (!ready || previewing || state.mode !== 'online') { setDownloading(false); return }
    let live = true
    const queue = new Set([dailyPhoto(selected || today).id, ...nextPhotos(today).map(p => p.id)])
    async function load() {
      setDownloading(true)
      let misses = 0
      for (const id of queue) {
        if (!live || !navigator.onLine) break
        if (stored.current.has(id)) continue
        try {
          const print = await fetchPrint(id)
          if (!live) return
          await addPicture(print)
          if (stored.current.has(id)) continue
          stored.current.add(id)
          setExtra(rows => [...rows, print])
          misses = 0
        } catch {
          // Do not hold the whole screen on a slow connection. Retry on reconnect
          // or on explicit request, never in a background polling loop.
          if (++misses >= 2 || !navigator.onLine) break
        }
      }
      if (live) setDownloading(false)
    }
    void load()
    window.addEventListener('online', retry)
    return () => { live = false; window.removeEventListener('online', retry) }
  }, [ready, state.mode, today, selected, round, retry, previewing])

  const skin = useMemo<Print | null>(() => photo && ({
    id: 'skin', personal: true, position: photo, title: '我的照片', chapter: '皮肤照片', src: photo.src, caption: '',
  }), [photo])
  const album = useMemo(() => extra.filter(p => p.personal).sort((a, b) => a.id.localeCompare(b.id)), [extra])
  const available = useMemo(() => {
    const rows = [...drawings, ...classic, ...extra]
    if (skin) rows.push(skin)
    return new Map(rows.map(p => [p.id, p]))
  }, [extra, skin])

  const remember = useCallback((day: string, id: string, manual = false) => {
    update(old => {
      const override = manual && old.skinRule === day
      if (!override && old.history[day] === id && (!manual || old.choices[day] === id)) return old
      return {
        ...old, history: { ...old.history, [day]: id },
        skinRule: override ? undefined : old.skinRule,
        choices: manual ? { ...old.choices, [day]: id } : old.choices,
      }
    })
  }, [])

  function follow(day: string) {
    update(old => {
      const history = { ...old.history }
      delete history[day]
      return { ...old, history, choices: { ...old.choices, [day]: '' } }
    })
  }

  function change(day: string, mode: Gallery['mode'], id?: string) {
    update(old => {
      const choices = { ...old.choices, [day]: '' } // explicitly opt out of a legacy per-day override
      const history = { ...old.history }
      delete history[day]
      const rotation = mode === 'daily' && id ? { id, from: day } : undefined
      return {
        ...setWeek(old, day), mode, choices, history, rotation,
        skinRule: false, fixed: mode === 'fixed' ? id : old.fixed,
      }
    })
  }

  function favorite(day: string, id: string) {
    update(old => {
      const favorites = { ...old.favorites }
      if (favorites[id]) delete favorites[id]
      else favorites[id] = day
      return { ...old, favorites }
    })
  }

  async function add(files: File[]) {
    if (!ready || importing.current) return []
    importing.current = true
    setAdding(true)
    try {
      return await importPhotos(files)
    } finally {
      importing.current = false
      setAdding(false)
    }
  }

  async function importPhotos(files: File[]) {
    const successes: Print[] = []
    let message = ''
    for (const file of files) {
      if (successes.length + album.length >= albumLimit) { message = '相册最多存放 24 张'; break }
      try {
        const { src } = await readPhoto(file, true)
        if (album.some(item => item.src === src) || successes.some(item => item.src === src)) {
          message = '已跳过重复图片'
          continue
        }
        const p: Print = {
          id: 'mine-' + Date.now() + '-' + crypto.randomUUID(), title: '相册照片',
          src, chapter: '我的相册', caption: '', personal: true,
        }
        await addPicture(p)
        successes.push(p)
      } catch (e) {
        message = e instanceof DOMException ? '本机存储空间不足' : e instanceof Error ? e.message : '无法添加这张照片'
      }
    }
    if (successes.length) {
      setExtra(rows => [...rows, ...successes])
      toast.success('已加入 ' + successes.length + ' 张照片' + (message ? ' · ' + message : ''))
    } else if (message) toast.error(message)
    return successes
  }

  async function remove(id: string) {
    if (!album.some(p => p.id === id)) return
    try {
      await removePicture(id)
      setExtra(rows => rows.filter(row => row.id !== id))
      update(old => {
        const next = forgetPhoto(old, id)
        if (next.mode === 'album' && album.length === 1) next.mode = 'daily'
        return next
      })
    } catch { toast.error('无法移除照片，请重试') }
  }

  const shelf = { state, today, events, skin, album, available }
  const cached = nextPhotos(today).filter(p => available.has(p.id)).length
  const current = (day: string) => selection(shelf, day, legacyChoice(day))
  const note = (day: string, print: Print | null) => photoNote(shelf, day, print, legacyChoice(day))
  return <Context.Provider value={{
    ...shelf, current, note, ready, adding, downloading, cached, retry, change, remember, favorite, add, remove, visit,
    setDailyLine: showDailyLine => update(old => ({ ...old, showDailyLine })),
    arrange: (day, id) => update(old => setWeek(old, day, id)),
    follow,
    saveGroup: group => update(old => saveGroup(old, group)),
    deleteGroup: id => update(old => removeGroup(old, id)),
    previewing, activatePhoto: () => update(old => ({ ...old, skinRule: today })),
  }}>{children}</Context.Provider>
}
