import { memo, useId, useLayoutEffect, useRef } from 'react'
import { Panorama } from '../../controls/src/Coast'
import type { Skin } from '../features/skins/appearance'
import { Blossom, BlueCoast, PineWood, Wisteria } from './BookplateArt'
import './bookplate.css'

type Props = { skin: Skin; dark: boolean; date: string; page?: number }

// Only mount the current print. Several spreads can coexist during a turn.
export const Bookplate = memo(function Bookplate(props: Props) {
  const root = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const print = root.current!
    // Let the landscape fill a shallow gutter, but keep the sun round
    // and the tower upright even in wide, short desktop windows.
    const observer = new ResizeObserver(([{ contentRect: { width, height } }]) => {
      if (width && height) print.style.setProperty('--aspect-fix', String((1038 * height) / (133 * width)))
    })
    observer.observe(print)
    return () => observer.disconnect()
  }, [])
  return (
    <div ref={root} className="bookplate" data-print={props.skin} aria-hidden>
      <Artwork {...props} />
    </div>
  )
})

function Artwork({ skin, dark, date, page }: Props) {
  const id = useId()
  if (skin === 'petal') return <Blossom dark={dark} />
  if (skin === 'lilac') return <Wisteria dark={dark} />
  if (skin === 'coast') return <BlueCoast dark={dark} />
  if (skin === 'forest') return <PineWood dark={dark} />
  if (skin === 'editorial') {
    return (
      <div className="colophon">
        <i>Daybreak</i>
        <time dateTime={date}>{date.replaceAll('-', ' · ')}</time>
        <span>{page == null ? '年 度 手 帐' : 'P. ' + String(page).padStart(2, '0')}</span>
      </div>
    )
  }
  if (skin === 'poster') {
    return (
      <svg className="sun-print" viewBox="0 0 1038 133" preserveAspectRatio="none" focusable="false">
        <g fill="currentColor">
          <path d="M0 25 208 95H0zM172 95l151-42 150 42zm763 0 103-54v54z" />
          <path d="M0 99h1038v4H0zm0 9h1038v6H0zm0 12h1038v13H0z"/>
        </g>
        <path className="disc" fill="#f45428" d="M695 95a76 76 0 1 1 152 0zm0 4h152v4H695zm3 9h146v6H698zm6 12h134l-7 13H711z"/>
        <path fill="currentColor" d="M578 95h44V44zm51 0h28l-28-38z"/>
      </svg>
    )
  }
  if (skin === 'cinema') {
    return (
      <svg className="film-print" viewBox="0 0 1038 133" preserveAspectRatio="none" focusable="false">
        <defs>
          <radialGradient id={id + 'light'} cx=".72" cy="1" r=".68">
            <stop stopColor="#ffb467"/><stop offset=".36" stopColor="#bb603b"/>
            <stop offset=".78" stopColor="#413338"/><stop offset="1" stopColor="#202127"/>
          </radialGradient>
          <pattern id={id + 'strip'} width="26" height="16" patternUnits="userSpaceOnUse" y="117">
            <rect x="6" y="5" width="14" height="6" rx="1.8" fill="#d6a671" opacity=".56"/>
          </pattern>
        </defs>
        <path fill={`url(#${id}light)`} d="M0 0h1038v133H0z"/>
        <circle className="disc" cx="739" cy="75" r="33" fill="#ffda92"/>
        <path fill="#84493b" d="M0 88 335 42l57 13 108-21 54 23 34-2 39 15 30-2 100 23 90-46 83 7 108-32v112H0Z"/>
        <path fill="#462f30" d="M0 48 238 70l132-28 84 28 84-13 121 34h94l105-31 58 3 122-33v103H0Z"/>
        <path fill="#271f22" d="M0 26 193 56l83-7 83 31 57-5 31 9 109 5 75 18h168l64-22 41 1 89-42 45-9v98H0Z"/>
        <path fill="#111218" d="M0 65q131 27 237 20l92 18h369l90 9 46-6 14-7 57 1 133-27v60H0Z"/>
        <g fill="#151519" transform="translate(921 54)">
          <path d="M-8 49-5 3H5l3 46zm1-45v-2h14v2zm2-2V-8H5V2zm-2-10 7-6 7 6zM11 44V31l10-9h20l11 9v13z" />
          <path fill="#ffcc7b" d="M-4-7h3v6h-3zm5 0h3v6H1zm17 40h4v5h-4zm16 0h4v5h-4z"/>
        </g>
        <path fill="#f6a062" d="M635 91h149l-88 2zm97 3h28l-12 2zm-17 4h42l-24 2zm13 4h40l-27 1z"/>
        <path fill="#101012" d="M0 117h1038v16H0z"/>
        <path fill={`url(#${id}strip)`} d="M0 117h1038v16H0z"/>
      </svg>
    )
  }
  return <Panorama dark={dark} />
}
