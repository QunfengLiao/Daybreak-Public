import { invoke } from '@tauri-apps/api/core'
import { readPhoto } from '../skins/appearance'
import { emptyGallery, photoIndex, type Gallery, type Print } from './gallery'
import { readGroups } from './groups'

const preferenceKey = 'daybreak.gallery.v1'
const media = 'pictures'

export function loadGallery(): Gallery {
  try {
    const state: Gallery = JSON.parse(localStorage.getItem(preferenceKey) || 'null')
    if (!['auto', 'daily', 'online', 'album', 'fixed'].includes(state?.mode)) return emptyGallery
    for (const record of [state.history, state.choices, state.favorites]) {
      if (!record || typeof record !== 'object' || !Object.values(record).every(v => typeof v === 'string'))
        return emptyGallery
    }
    return { ...state, ...readGroups(state) }
  } catch {
    return emptyGallery
  }
}

export function saveGallery(state: Gallery) {
  localStorage.setItem(preferenceKey, JSON.stringify(state))
}

export function legacyChoice(day: string) {
  try { return localStorage.getItem('daybreak.picture.' + day) } catch { return null }
}

// The separate per-install cache never goes into a notebook backup or the OS photo roll.
let connection: Promise<IDBDatabase> | undefined
function openCache() {
  return connection ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('daybreak-postcards', 1)
    request.onupgradeneeded = () => request.result.createObjectStore(media, { keyPath: 'id' })
    request.onsuccess = () => {
      const db = request.result
      db.onversionchange = () => { db.close(); connection = undefined }
      resolve(db)
    }
    request.onerror = () => { connection = undefined; reject(request.error) }
  })
}

async function transact<T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>) {
  const db = await openCache()
  return new Promise<T>((resolve, reject) => {
    const tx = db.transaction(media, mode)
    const operation = action(tx.objectStore(media))
    tx.oncomplete = () => resolve(operation.result)
    tx.onabort = () => reject(tx.error)
  })
}

export async function cachedPictures(): Promise<Print[]> {
  const results: Print[] = await transact('readonly', store => store.getAll())
  return results.filter(p => p.src?.startsWith('data:image/jpeg;base64,')
    && (p.personal ? p.id.startsWith('mine-') : photoIndex.has(p.id)))
}

export const addPicture = (p: Print) => transact('readwrite', store => store.put(p))
export const removePicture = (id: string) => transact('readwrite', store => store.delete(id))

const pending = new Map<string, Promise<Print>>()
export function fetchPrint(id: string): Promise<Print> {
  const active = pending.get(id)
  if (active) return active
  const job = (async () => {
    const item = photoIndex.get(id)
    if (!item) throw Error('图片未收录')
    const bytes = await invoke<ArrayBuffer>('fetch_postcard', { id })
    const { src } = await readPhoto(new File([bytes], 'postcard.jpg', { type: 'image/jpeg' }))
    return { id, src, title: item.title, chapter: item.chapter, author: item.author, source: item.source, caption: '' }
  })().finally(() => pending.delete(id))
  pending.set(id, job)
  return job
}
