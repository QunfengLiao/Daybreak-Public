import { invoke } from '@tauri-apps/api/core'
import type { compose } from './paint'

type Artwork = ReturnType<typeof compose>

export function png(canvas: HTMLCanvasElement) {
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('生成图片失败，请重试。'))), 'image/png'),
  )
}

export async function copyPage(canvas: HTMLCanvasElement) {
  if (!navigator.clipboard?.write || typeof ClipboardItem === 'undefined')
    throw new Error('暂时无法复制，请保存图片。')
  await navigator.clipboard.write([new ClipboardItem({ 'image/png': png(canvas) })])
}

export function packet(frames: Blob[]) {
  if (frames.length === 1) return frames[0]
  const parts: BlobPart[] = []
  for (const frame of frames) {
    const size = new DataView(new ArrayBuffer(4))
    size.setUint32(0, frame.size, true)
    parts.push(size.buffer, frame)
  }
  return new Blob(parts)
}

export async function save(day: string, artwork: Artwork, preview: HTMLCanvasElement, page: number, all: boolean) {
  const count = all ? artwork.count : 1
  if (count > 20) throw new Error('一次最多保存 20 张。请缩短摘录或逐张保存。')
  const frames: Blob[] = []
  // Copy the exact visible frame. Generate only the remaining pages on the spare canvas.
  for (let i = 0; i < count; i++) frames.push(await png(!all || i === page ? preview : artwork.draw(i)))
  const output = packet(frames)
  if (output.size > 64 * 1024 * 1024) throw new Error('组图过大，请逐张保存。')
  const raw = new Uint8Array(await output.arrayBuffer())
  try {
    return await invoke<boolean>('save_poster', raw, {
      headers: { 'x-daybreak-date': day, 'x-daybreak-pages': String(count) },
    })
  } catch (err) {
    if (err === 'stale') throw new Error('同名图片已存在，请换个文件名。')
    if (err === 'invalid_page') throw new Error('请保存为 PNG 图片。')
    throw new Error('无法保存，请选择可写入的位置。')
  }
}
