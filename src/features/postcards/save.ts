import { invoke } from '@tauri-apps/api/core'
import { png } from '../share/export'

// Draw only the decoded picture. Framing, filters, page text, photo metadata
// and the current magnification must not be part of the exported file.
export function pixelSize(img: HTMLImageElement) {
  const longest = Math.max(img.naturalWidth, img.naturalHeight)
  // The three original landscapes are rescalable SVGs without a fixed raster size.
  const vector = img.src.startsWith('data:image/svg+xml') || img.src.endsWith('.svg')
  const scale = vector ? 1800 / longest : Math.min(1, 2200 / longest)
  return {
    width: Math.max(1, Math.round(img.naturalWidth * scale)),
    height: Math.max(1, Math.round(img.naturalHeight * scale)),
  }
}

export async function savePicture(img: HTMLImageElement, day: string, position: number) {
  if (!img.complete || !img.naturalWidth) throw new Error('图片还没有加载好，请稍后重试。')
  const canvas = document.createElement('canvas')
  const { width, height } = pixelSize(img)
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('暂时无法读取图片，请重试。')
  let bytes: Uint8Array
  try {
    ctx.drawImage(img, 0, 0, width, height)
    bytes = new Uint8Array(await (await png(canvas)).arrayBuffer())
  } finally {
    canvas.width = canvas.height = 0
  }
  try {
    return await invoke<boolean>('save_postcard', bytes, {
      headers: { 'x-daybreak-date': day, 'x-daybreak-picture': String(position) },
    })
  } catch (err) {
    if (err === 'stale') throw new Error('同名图片已存在，请换个文件名。')
    if (err === 'invalid_page') throw new Error('请保存为 PNG 图片。')
    throw new Error('无法保存，请选择可写入的位置。')
  }
}
