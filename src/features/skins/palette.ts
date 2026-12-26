import { useLayoutEffect, useState } from 'react'

export function frameRatio(width: number, height: number) {
  // Keep standard portrait, square, landscape and 9:16 phone shots intact.
  return width > 0 && height > 0 ? Math.max(.55, Math.min(2.25, width / height)) : 1.2
}

// Select a dominant colour family instead of averaging a portrait and its
// background into a muddy grey. Lightness is set by the day/night ink rules.
export function photoTone(pixels: Uint8ClampedArray) {
  const bins = Array.from({ length: 24 }, () => ({ weight: 0, delta: 0 }))
  let total = 0
  for (let i = 0; i + 3 < pixels.length; i += 4) {
    const r = pixels[i], g = pixels[i + 1], b = pixels[i + 2]
    const max = Math.max(r, g, b), min = Math.min(r, g, b), chroma = max - min
    if (chroma < 16 || max < 35 || min > 221 || pixels[i + 3] < 128) continue
    const angle = 60 * (max === r ? (g - b) / chroma : max === g ? 2 + (b - r) / chroma : 4 + (r - g) / chroma)
    const index = Math.round(angle / 15)
    const bin = bins[(index + bins.length) % bins.length]
    bin.weight += chroma
    bin.delta += (angle - index * 15) * chroma
    total += chroma
  }
  if (total < pixels.length * .75) return { hue: 0, saturation: 0 }
  let best = 0
  for (let i = 1; i < bins.length; i++) if (bins[i].weight > bins[best].weight) best = i
  const hue = Math.round(best * 15 + bins[best].delta / bins[best].weight)
  return { hue: (hue + 360) % 360, saturation: Math.min(62, 33 + Math.round(2 * total / pixels.length)) }
}

export type PhotoTone = ReturnType<typeof photoTone>
const neutral: PhotoTone = { hue: 0, saturation: 0 }

// Main and mini windows use the same inks. The mini window only receives
// these two numbers, never the photo, its crop or an arbitrary CSS string.
export function applyPhotoTone(tone: PhotoTone | null) {
  const root = document.documentElement
  if (tone) {
    root.dataset.personal = ''
    root.style.setProperty('--photo-hue', String(tone.hue))
    root.style.setProperty('--photo-chroma', tone.saturation + '%')
  } else {
    delete root.dataset.personal
    root.style.removeProperty('--photo-hue')
    root.style.removeProperty('--photo-chroma')
  }
}

// The analysis is a small, disposable local sample. Neither pixels nor colours
// are written to the gallery, CSS storage, a server or the backup.
export function usePhotoPalette(src?: string) {
  const [sample, setSample] = useState(neutral)
  const tone = src ? sample : null
  useLayoutEffect(() => {
    applyPhotoTone(tone)
    return () => applyPhotoTone(null)
  }, [tone])
  useLayoutEffect(() => {
    if (!src) return
    const root = document.documentElement
    const image = new Image()
    image.onload = () => {
      root.style.setProperty('--photo-ratio', String(frameRatio(image.naturalWidth, image.naturalHeight)))
      const sample = document.createElement('canvas')
      sample.width = sample.height = 32
      const ctx = sample.getContext('2d')
      if (!ctx) return
      ctx.drawImage(image, 0, 0, 32, 32)
      setSample(photoTone(ctx.getImageData(0, 0, 32, 32).data))
    }
    image.src = src
    return () => {
      image.onload = null
      root.style.removeProperty('--photo-ratio')
      setSample(neutral)
    }
  }, [src])
  return tone
}
