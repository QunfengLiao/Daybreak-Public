import { useId } from 'react'

// Tapered brush strokes keep the silhouettes legible at the size of a bookplate.
const pine = 'M0 0q1-9-3-14l-3-2-7 1 2-2-5 .2q2-4 7-3l2-1 4 2 2-3-4 .7 1-1-8 1 2-2-6 1q3-4 7-4l4-2 5 1 2 2 2-.2 2 2-2 1H1l-2 5 3 2 2-2 6 1 2 2-3-.2 1 1-6-.2-4-1Q2-7 2 0ZM-2-14l1-3-5-.5Z'

export function WestCoast({ dark }: { dark: boolean }) {
  return (
    <svg className="west-coast" viewBox="0 0 520 133" width="100%" style={{ height: 'auto' }} aria-hidden="true" focusable="false">
      <WestScene dark={dark} />
    </svg>
  )
}

function WestScene({ dark }: { dark: boolean }) {
  const id = useId()
  const ink = (day: string, night: string) => dark ? night : day
  const deep = ink('#20464a', '#0a212b')
  const foam = ink('#fff8da', '#a1c8c6')
  return (
    <g>
      <defs>
        <radialGradient id={id + 'sky'}>
          <stop stopColor={ink('#ffc493', '#597792')} stopOpacity=".46"/>
          <stop offset="1" stopColor={ink('#ffdbb1', '#325b76')} stopOpacity="0"/>
        </radialGradient>
        <linearGradient id={id + 'water'} x2="0" y2="1">
          <stop stopColor={ink('#b7d5cb', '#4a7382')}/>
          <stop offset="1" stopColor={ink('#5b9a9b', '#1b424f')}/>
        </linearGradient>
      </defs>
      <ellipse cx="266" cy="85" rx="250" ry="70" fill={`url(#${id}sky)`}/>
      {dark ? (
        <g fill="#f9e9c2" opacity=".86">
          <circle cx="63" cy="34" r=".6"/><circle cx="118" cy="25" r=".9"/>
          <circle cx="145" cy="32" r=".6"/><circle cx="223" cy="24" r=".7"/>
          <circle cx="292" cy="45" r=".85"/><circle cx="316" cy="38" r=".6"/>
          <circle cx="366" cy="25" r=".9"/><circle cx="445" cy="33" r=".8"/>
        </g>
      ) : (
        <path fill={deep} d="M87 41q4-1 8 1 2-4 7-5-4 2-6 7-4-3-9-3Zm23-10q5-1 8 2 2-4 9-4-6 2-8 6-3-3-9-4Zm24 13q3 0 5 2 1-3 5-3-3 1-5 5-2-3-5-4Z"/>
      )}
      <path fill={ink('#fff9e7', '#8097a6')} opacity={dark ? .34 : .92}
        d="m52 53 26-2 19 2Zm129-14 31-2 23 2Zm92 19 25-2 21-4q18-2 24 2l25 1 18 3Zm60-16 23-1q12-4 24-1l34 2Z"/>
      <path fill={ink('#ccd8ca', '#3e5666')}
        d="M0 64 35 70 54 67 64 69 89 63 107 64 139 56 151 57 177 46 187 44 201 51 223 60 247 66 257 65 310 78 331 80 356 86H0Z"/>
      <path fill={ink('#fff8e9', '#637887')} opacity=".88"
        d="M153 56 177 46 187 44 201 51 217 58 200 54 198 56 186 49 184 53 176 51 165 57 168 53Z"/>
      <path fill={ink('#fff9e7', '#5b7180')} opacity=".72"
        d="m94 63 40-1 16-2 31 3Zm88 5 27-3 24 1 20 2Z"/>

      {/* Four strata meet the other half of the spread at y = 44, 46, 62, 78. */}
      <path fill={ink('#b9cfc2', '#405969')}
        d="M0 48q12 5 30 6l30 11 21-1 24 6 23-1 44 11 29 6H0ZM224 86l28-9 32-3 16 2 36-11 20 2 39-9 8 1 11-4 21 2 22-7 18 2Q504 44 520 44v42Z"/>
      <path fill={ink('#81acaa', '#284a5d')}
        d="M0 55 19 61 40 64 58 71 71 70 113 81 149 86H0ZM304 86l34-5 28-8 15 2 44-11 17 1 48-13 8-1 10-3 12-2v40Z"/>
      <path fill={`url(#${id}water)`} d="M0 86h520v47H0z"/>
      <path fill={ink('#487c7e', '#1c3748')}
        d="M0 64q33 0 66 16l14 1 8 4 35 4H0Zm350 27 29-4 10-4 32-2 27-10 21-3 19-7 15-2 17 3v29Z"/>
      <path fill={ink('#325c60', '#112c3c')}
        d="M0 75 47 80 97 94H0Zm427 20 25-3 14-6 14-1 24-8 16 1v17Z"/>
      <path fill={foam} opacity=".7"
        d="m122 92 47-1-3 1Zm63-3 93-2 41 2H214Zm-18 9 71-1-13 1Zm84-5h48l-25 1Zm59 8 27-1 21 1Zm50-7 33-2 45 1Zm-25 17 55-2-5 2Zm70-11 37-2 25 1Zm23 20 38-2-12 2Zm24-8 43-1-21 2ZM98 104l50-1-28 2Zm121 5 67-1-29 2Zm-96 9 56-2-11 2Zm131 7 37-1-20 2Zm64 4 58-1-28 2Z"/>
      <path fill={ink('#28616b', '#0c3040')} opacity=".44"
        d="m124 111 45-1-26 2Zm16 15 89-2-23 2Zm32-24 30-1-1 1Zm100-2 40-1-14 2Zm7 14h45l-22 2Zm80-13 34-1-15 2Zm13 20 33-1-21 2Zm47 7 84-1-23 3Zm66-23 35-1v2Z"/>

      {/* Tide pools and a low, wind-shaped grove. */}
      <path fill={deep} d="M0 78 27 80 33 87 56 91 66 99 81 105 104 109 119 117 144 123 156 133H0Z"/>
      <path fill={ink('#577578', '#233944')} d="M0 93 29 90 55 101 59 115 83 121 103 133H64L45 119 34 113 8 108Z"/>
      <path fill={ink('#a88e6b', '#40515b')} d="m37 91 23 4 9 9 23 5 7 8 24 6-31-2-12-8-18-3Z"/>
      <path fill={ink('#dabc87', '#556374')} d="m46 91 14 4 9 9 23 5-27-2Z"/>
      <path fill={ink('#5a7d59', '#224444')} d="M0 71 26 75 39 81 55 85 66 98 29 92 12 94 0 91Z"/>
      <path fill={ink('#afba71', '#386059')} d="M0 75 26 77 40 80 58 87 68 99 48 90 29 89 40 86Z"/>
      <g fill={deep}>
        <path d="M0 61 12 68 17 65 20 70 29 69 38 78 48 79 52 85 26 80 19 83 0 84Z"/>
        <path transform="translate(25 79) scale(-1.24 1.24)" d={pine}/>
        <path transform="translate(48 86) scale(-.74 .74)" d={pine}/>
        <path d="M0 116 13 114 28 124 37 122 52 133H0Zm151 5 10-5h8l7 5Zm43 6 6-3 12 3Z"/>
      </g>
      <path fill={foam} d="m102 110 26 3-17-1Zm19 8 31 4-14-.3Zm23 3 47 .3-17 1Zm16 10 24-1-12 2Z"/>
    </g>
  )
}

export default function Coast({ dark }: { dark: boolean }) {
  return (
    <svg className="coast" viewBox="0 0 520 133" width="100%" style={{ height: 'auto' }} aria-hidden="true" focusable="false">
      <EastScene dark={dark} />
    </svg>
  )
}

function EastScene({ dark }: { dark: boolean }) {
  const id = useId()
  const ink = (day: string, night: string) => dark ? night : day
  const deep = ink('#20464a', '#0a212b')
  const foam = ink('#fff8da', '#a1c8c6')
  const light = ink('#ffe596', '#ffd280')
  const red = ink('#c45436', '#99483a')
  const paper = ink('#fff5dc', '#adc2be')
  const shade = ink('#a3bcb8', '#527681')
  const pane = dark ? light : deep
  return (
    <g>
      <defs>
        <radialGradient id={id + 'sky'}>
          <stop stopColor={ink('#ffc083', '#597792')} stopOpacity=".65"/>
          <stop offset="1" stopColor={ink('#ffd68d', '#325b76')} stopOpacity="0"/>
        </radialGradient>
        <linearGradient id={id + 'water'} x2="0" y2="1">
          <stop stopColor={ink('#b7d5cb', '#4a7382')}/>
          <stop offset="1" stopColor={ink('#5b9a9b', '#1b424f')}/>
        </linearGradient>
        <linearGradient id={id + 'beam'}>
          <stop stopColor={light} stopOpacity="0"/>
          <stop offset="1" stopColor={light} stopOpacity=".48"/>
        </linearGradient>
      </defs>
      <ellipse cx="246" cy="85" rx="242" ry="84" fill={`url(#${id}sky)`}/>
      {dark && (
        <g fill="#f9e9c2" opacity=".86">
          <circle cx="112" cy="42" r=".8"/><circle cx="156" cy="28" r=".65"/>
          <circle cx="190" cy="51" r=".9"/><circle cx="284" cy="24" r=".7"/>
          <circle cx="318" cy="33" r="1"/><circle cx="340" cy="60" r=".7"/>
          <circle cx="364" cy="19" r=".7"/><circle cx="451" cy="30" r=".85"/>
        </g>
      )}
      <circle className="disc" cx="248" cy={dark ? 48 : 72} r={dark ? 13 : 19} fill={ink('#f49864', '#fff1cc')}/>
      <path fill={ink('#fff9e7', '#8097a6')} opacity={dark ? .32 : .88}
        d="M96 54q25-1 39-4 15-2 24 1 18-1 27 1l33 2Zm79 12 42-3q9-3 15-1l7 2 15 1Zm79 9 17-2 7-3q9-4 19 0l33 2 24 3ZM26 40l31-3 11 1 16 2Z"/>
      {!dark && (
        <path fill={deep} d="M298 40q5-1 8 1 2-4 7-4-5 2-6 6-4-3-9-3Zm23-9q5-2 9 0 3-4 9-4-6 2-9 6-5-3-9-2Zm8 15q3-1 6 1 1-3 5-3-3 1-5 5-2-2-6-3Z"/>
      )}
      {dark && <path fill={`url(#${id}beam)`} d="M411 28 201 9v23l210-2Z"/>}

      {/* The headlands get paler as they recede towards the horizon. */}
      <path fill={ink('#b9cfc2', '#405969')} d="M0 44q18 0 37 10l29-2 31 9 10-1 21 7 9-1 32 9 10-1 18 6 32 6H0Zm281 42 35-9 16 1 31-12 9 1 33-11 40 4 21-6 54 3v30Z"/>
      <path fill={ink('#81acaa', '#284a5d')} d="m0 46 25 9 23 2 17 6 20 1 38 13 24-1 19 5 21 2 11 4H0Zm318 41 20-6 18-2 36-13 18 5 37-8 22 4 51-10v30Z"/>
      <path fill={`url(#${id}water)`} d="M0 86h520v47H0z"/>
      <path fill={ink('#487c7e', '#1c3748')} d="m0 62 18 3 16 7 26 2 19 8 28 2 16 5 24 2H0Z"/>
      <path fill={ink('#325c60', '#112c3c')} d="m0 78 20 1 9 5 18 2 8 5 26 4H0Z"/>
      <path fill={foam} opacity=".7" d="m33 94 63 1-52 1Zm55-3h69l-19 1Zm99-3 97-2 53 1-83 1ZM0 99l63 1-52 1Zm79 3 47-1-15 1Zm80-5h45l-20 1Zm132-3 47-.8-11 1.6ZM19 112l52-1-25 2Zm78 9 52-1-34 2Zm82-13 30-1-15 2Zm-33 21 57-1-23 2Z"/>
      <path fill={ink('#28616b', '#0c3040')} opacity=".44" d="m0 104 32 1-32 1Zm56 3 66 1-43 1Zm86-5h37l-16 1Zm18 12 46-1-28 2Zm-153 12 88-1-27 2Zm201-26 22 1-34 .4Zm71 12 33-1-17 2Zm-2 12h37l-25 2Z"/>
      <path fill={ink('#ffe9a8', '#bad9d3')} d="m225 87 20-1h26l-7 2-14 1 19 1-31 1 4-1-18-1 13-1Zm10 5 31 .8-9 1-42-.8Zm-5 4 18-1 32 1-17 1 2 1-30-1Zm-12 5 31-2 9 1-21 2Zm30 3 16-1 12 1-10 1Zm-13 4 23-2 6 1-18 2Zm-14 4 23-1-6 2Zm22 4 30-2-18 3Zm-22 5 37-2-3 2Zm34 3 21-1-7 2Zm-23 6 29-2-19 3Z"/>

      {/* Cutter and its reflection */}
      <g transform="translate(131 82)">
        <g className="cutter">
          <path stroke={deep} strokeWidth=".85" d="M1 0v26"/>
          <path fill={paper} d="M0 3v19l-11 1Q-5 16 0 3Zm2 2q9 11 10 17L2 21Z"/>
          <path fill={red} d="M1 0v3l-6-1Z"/>
          <path fill={deep} d="m-13 24 27 1-5 3H-8Z"/>
          <path fill={foam} d="m-29 28 50-.2-21 1.6Zm21 4 17-1-4 2Zm3 3 10 .5-5 1.5Z"/>
        </g>
      </g>

      {/* A rising cliff with a sheltered shingle beach at its foot. */}
      <path fill={deep} d="m255 133 13-3 3-4 16-4 8-8 32-4 20-15 49-19 26-3 98-4v64Z"/>
      <path fill={ink('#577578', '#233944')} d="m281 128 12-11 28-6 16-8 16-10 30-12-20 25-9 3-12 14-9 2 4-9-18 7-17-1Z"/>
      <path fill={ink('#a88e6b', '#40515b')} d="m343 133 14-9 9-13 16-15 8-14 65-8-21 31-32 11-22 17Zm-48-18 25-3 9-1-12 6Z"/>
      <path fill={ink('#dabc87', '#556374')} d="m352 128 15-22 14-8 11-13 20-1-23 20-16 5-6 10Zm-37-15 23-11 20-6-23 15Z"/>
      <path fill={ink('#5a7d59', '#224444')} d="m305 113 36-18 25-7 19-13 22-3 52-1 61-11v73H379l14-10 32-8 11-14-15-9-43-3-18 6Z"/>
      <path fill={ink('#afba71', '#386059')} d="m306 113 37-18 24-8 20-12 20-3h49l64-11v9l-49 11-33 5-26-3-30 4-19 7 11-6-25 11Z"/>
      <path fill={ink('#e9cc91', '#77857b')} d="M419 76q-34 10 26 10c64 0 12 28-38 47h35c29-18 99-52 13-50-39 1-48-1-32-7Z"/>
      <path fill={ink('#31594d', '#103032')} d="m445 133 31-15 14-12 30-12v39Zm-65-52 5-6 12-6 10 2-9 6Zm-35 49-18 3h-23l9-3 8-1 3-4 9 3Z"/>
      <path fill={foam} d="m255 127 15-3 7-2 15-1-12 2-8 3Zm11 5 23-5 30-2-25 4Z"/>
      <g fill={deep}>
        <path d="m371 83 4-7 6 1 3-9 5 2 3-3 5 8Zm77-12 17-7 5-8 4 2 6-5 6 4 6-12 9 7 7-7 12-3v22l-36 7Z"/>
        <path transform="translate(393 76) scale(.78)" d={pine}/>
        <path transform="translate(481 70) scale(1.06)" d={pine}/>
        <path transform="translate(505 65) scale(1.55)" d={pine}/>
        <path transform="translate(521 64) scale(1.12)" d={pine}/>
        <path d="m467 133 11-9-2-5 7 3 9-7 5 2 2-4 3 1 2-6 10 1 6-5v29Z"/>
      </g>

      <g className="landmark">
        {/* Keeper's house */}
        <path fill={paper} d="M430 75V63l9-10 9 10v12Z"/>
        <path fill={shade} d="M448 63h19v11l-19 1Z"/>
        <path fill={red} d="m427 64 12-13h19l12 13h-23l-8-10-9 10Z"/>
        <path fill={deep} d="M451 52v-6h4v10Zm-15 23v-9h5v9Z"/>
        <path fill={pane} d="M438 59h2v3h-2Zm13 8h4v4h-4Zm9 0h4v4h-4Z"/>
        {/* Lighthouse */}
        <g transform="translate(415 0)">
          <path fill={paper} d="m-6 37-4 39h20L6 37Z"/>
          <path fill={shade} d="m1 37 1 39h8L6 37Z"/>
          <path fill={red} d="m-7 44-.7 7H7.7L7 44Z"/>
          <path fill={deep} d="M-11 76v-3h22v3Zm7-2v-8a2 2 0 0 1 4 0v8Zm-6-40h20l-3 5H-7Zm4 0V24H6v10Z"/>
          <path fill={light} d="M-4.5 25h4v7h-4Zm5 0h3v7h-3Z"/>
          <path fill={pane} d="M-3 54h2v4h-2Z"/>
          <path fill={red} d="m-8 24 2-3 6-4 6 4 2 3Z"/>
          <path fill="none" stroke={deep} strokeWidth=".85" d="M0 18v-6m-8 12H8m-18 10v-4h20v4m-3-4v4m-14-4v4"/>
          <circle cy="13" r="1" fill={deep}/>
        </g>
      </g>
    </g>
  )
}

// Print both continuous shores on one plane. A two-unit bleed at the shared
// headland covers antialiasing at fractional widths, zoom and device scales.
export function Panorama({ dark }: { dark: boolean }) {
  return (
    <svg className="panorama" viewBox="0 0 1038 133" preserveAspectRatio="none" aria-hidden="true" focusable="false">
      <WestScene dark={dark} />
      <g transform="translate(518 0)"><EastScene dark={dark} /></g>
      {/* The ridge lines continue across the bleed, above the water wash. */}
      <path fill={dark ? '#284a5d' : '#81acaa'} d="M512 51l13 1v30h-13Z"/>
      <path fill={dark ? '#1c3748' : '#487c7e'} d="M511 60.4l16 3.1V91h-16Z"/>
      <path fill={dark ? '#112c3c' : '#325c60'} d="M511 77.5l16 1V95h-16Z"/>
    </svg>
  )
}
