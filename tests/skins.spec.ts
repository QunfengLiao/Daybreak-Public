import { describe, expect, it } from 'vitest'
import { overhang, pan, photoStyle, photoTargets, readPhoto, skins, center } from '../src/features/skins/appearance'
import { frameRatio, photoTone } from '../src/features/skins/palette'

describe('personal paper', () => {
  const photo = { ...center, src:'mine', opacity:16, enabled:true }
  it('keeps legacy crops on the desk and postcard, never on the cover', () => {
    expect(photoTargets(photo)).toEqual({card:photo,background:photo,cover:null,personal:null})
    expect(photoTargets({...photo,opacity:0}).background).toBeNull()
    expect(photoTargets({...photo,enabled:false})).toEqual(photoTargets(null))
  })
  it('only links the cover when explicitly requested and never changes independent photos', () => {
    const card = photoTargets({...photo,presentation:{mode:'postcard'}})
    expect(card).toMatchObject({background:null,card:photo,cover:null,personal:null})
    const personal = photoTargets({...photo,presentation:{mode:'personal',cover:false}})
    expect(personal).toMatchObject({background:null,card:photo,personal:photo,cover:null})
    const linked = photoTargets({...photo,presentation:{mode:'personal',cover:true}})
    expect(linked.cover).toBe(linked.card)
    expect(photoTargets({...linked.cover!,enabled:false})).toEqual(photoTargets(null))
    for (const withCard of [true,false]) {
      const bg = photoTargets({...photo,presentation:{mode:'background',card:withCard}})
      expect(bg).toMatchObject({background:photo,card:withCard ? photo : null,personal:null,cover:null})
    }
  })
  it('fits portraits, square photos and landscape images, bounding extreme panoramas', () => {
    for (const [w,h] of [[1080,1920],[900,1200],[900,900],[1200,900],[1600,900]]) {
      expect(frameRatio(w,h)).toBe(w/h)
    }
    expect(frameRatio(1,2000)).toBe(.55)
    expect(frameRatio(3000,1)).toBe(2.25)
    expect(frameRatio(0,0)).toBe(1.2)
  })
  it('chooses a local accent while rejecting almost black, white and transparent samples', () => {
    const blue = photoTone(Uint8ClampedArray.from([255,255,255,255, 0,0,255,255, 0,0,0,255, 255,0,0,0]))
    expect(blue.hue).toBe(240)
    expect(blue.saturation).toBeGreaterThan(0)
    expect(photoTone(Uint8ClampedArray.from([120,126,125,255])).saturation).toBe(0)
    expect(photoTone(Uint8ClampedArray.from([226,13,10,255, 225,15,21,255])).hue).toBe(0)
  })
  it('has eight distinct choices and a single paper default', () => {
    expect(new Set(skins.map(s => s.key)).size).toBe(8)
    expect(skins[0].key).toBe('paper')
  })
  it('maps a drag to actual pixels and prevents blank edges at every zoom', () => {
    const portrait = overhang(400,300,600,1200,1)
    expect(portrait).toEqual({ x:0, y:500 })
    expect(pan(50,30,portrait.x)).toBe(50)
    expect(pan(50,50,portrait.y)).toBe(40)
    const landscape = overhang(400,300,1200,600,2)
    expect(pan(50,400,landscape.x)).toBe(0)
    expect(pan(50,-1000,landscape.y)).toBe(100)
    const style = photoStyle({ ...center, src:'', opacity:0, enabled:true })
    expect(style.objectPosition).toBe(style.transformOrigin)
  })
  it('rejects unsupported files before decoding', async () => {
    await expect(readPhoto(new File(['...'], 'bad.svg', { type:'image/svg+xml' }))).rejects.toThrow('JPG')
    await expect(readPhoto({ type:'image/png', size:21 * 1024 * 1024 } as File)).rejects.toThrow('20 MB')
  })
})
