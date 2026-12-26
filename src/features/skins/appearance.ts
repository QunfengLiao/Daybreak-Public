export const skins = [
  { key:'paper', title:'纸上手帐' },
  { key:'petal', title:'春日来信' },
  { key:'coast', title:'海盐蓝调' },
  { key:'lilac', title:'紫藤手笺' },
  { key:'editorial', title:'杂志原版' },
  { key:'poster', title:'瑞士海报' },
  { key:'cinema', title:'电影暗房' },
  { key:'forest', title:'松林夜读' },
] as const
export type Skin = typeof skins[number]['key']
export type Presentation =
  | { mode: 'postcard' }
  | { mode: 'personal'; cover: boolean }
  | { mode: 'background'; card: boolean }

export interface Photo {
  src: string
  x: number
  y: number
  zoom: number
  opacity: number
  enabled: boolean
  presentation?: Presentation
}
export interface Appearance { kind:'appearance'; skin:Skin; photo:Photo | null }
export const initial: Appearance = { kind:'appearance', skin:'paper', photo:null }
export const center = { x:50, y:50, zoom:1 }

// Legacy photos used one crop for both the desk and the standard postcard.
// Reading or changing the paper must not silently upgrade them.
export function presentation(photo: Photo): Presentation {
  return photo.presentation ?? (photo.opacity
    ? { mode: 'background', card: true }
    : { mode: 'postcard' })
}

export function photoTargets(photo: Photo | null) {
  const current = photo?.enabled ? photo : null
  const layout = current && presentation(current)
  const personal = layout?.mode === 'personal'
  return {
    card: layout?.mode === 'background' && !layout.card ? null : current,
    background: layout?.mode === 'background' && current?.opacity ? current : null,
    cover: personal && layout.cover ? current : null,
    personal: personal ? current : null,
  }
}

export function photoStyle({ x, y, zoom }: Photo) {
  const pos = x + '% ' + y + '%'
  return { objectPosition:pos, transformOrigin:pos, transform:'scale(' + zoom + ')' }
}

// Object-fit:cover plus scaling around the same anchor has a single, bounded overhang per axis.
export function overhang(width: number, height: number, imageWidth: number, imageHeight: number, zoom: number) {
  const scale = Math.max(width / imageWidth, height / imageHeight) * zoom
  return { x: imageWidth * scale - width, y: imageHeight * scale - height }
}
export function pan(start: number, delta: number, overflow: number) {
  return overflow < 0.5 ? start : Math.min(100, Math.max(0, start - 100 * delta / overflow))
}

export async function readPhoto(file: File, postcard = false): Promise<Photo> {
  if (!['image/jpeg','image/png','image/webp'].includes(file.type)) throw new Error('请选择 JPG、PNG 或 WebP 照片。')
  if (file.size > 20 * 1024 * 1024) throw new Error('照片超过 20 MB，请选择较小的文件。')
  const bitmap = await createImageBitmap(file).catch(() => null)
  if (!bitmap) throw new Error('这张照片无法打开，请换一张试试。')
  try {
    const ratio = Math.min(1, (postcard ? 960 : 2200) / Math.max(bitmap.width, bitmap.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(bitmap.width * ratio))
    canvas.height = Math.max(1, Math.round(bitmap.height * ratio))
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('无法读取照片，请稍后再试。')
    ctx.fillStyle = '#faf7ef'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    // Persist pixels in the local notebook, never the path, metadata or original file.
    for (const quality of [.87, .77, .64]) {
      const src = canvas.toDataURL('image/jpeg', quality)
      if (src.startsWith('data:image/jpeg;base64,') && src.length < (postcard ? 800_000 : 4_000_000)) {
        return { ...center, src, opacity:16, enabled:true }
      }
    }
    throw new Error('图片处理后仍然过大，请选择较小的照片。')
  } finally {
    bitmap.close()
  }
}
