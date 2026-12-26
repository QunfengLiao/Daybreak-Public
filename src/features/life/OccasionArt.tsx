import { memo, useId } from 'react'
import type { Mode } from './dates'
import harbor from '../../assets/beacon.svg'

const range = (length: number) => Array.from({ length }, (_, i) => i + 1)

export default memo(function OccasionArt({ mode, image }: { mode: Mode; image?: string }) {
  const uid = useId()
  if (image || mode === 'until' || mode === 'since') {
    return (
      <img
        src={image || harbor}
        alt=""
        className={!image && mode === 'since' ? 'occasion-art amber' : 'occasion-art'}
      />
    )
  }
  return (
    <svg className="occasion-art" aria-hidden="true" viewBox="0 0 600 400" preserveAspectRatio="xMidYMid slice">
      <defs>
        <linearGradient id={uid + 'sky'} x1="0" x2="0.1" y1="0" y2="1">
          <stop stopColor={mode === 'together' ? '#ad7b92' : '#173f5c'} />
          <stop offset=".58" stopColor={mode === 'together' ? '#ffc6a2' : '#829ebb'} />
          <stop offset="1" stopColor="#ffa881" />
        </linearGradient>
        <pattern
          id={uid + 'cloth'}
          width="34"
          height="34"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(12)"
        >
          <rect width="34" height="34" fill="#f8e5c9" />
          <path d="M0 8H34M9 0V34" opacity=".32" stroke="#d46b51" strokeWidth="15" />
        </pattern>
        <g id={uid + 'berry'}>
          <path d="M-16 2Q-23-19 0-30Q21-28 17-1Q10 9-16 2" fill="#d34b39" />
          <path d="M-6-13l3 2m9-9 2 3m-4 9 3 3m-20-1 3 2" stroke="#ffc486" strokeWidth="2.7" />
          <path d="M-2-27q-12-13-16-8l12 10q5-13 16-15l-8 12" fill="#436756" />
        </g>
        <g id={uid + 'flower'}>
          {range(5).map((n) => (
            <path
              key={n}
              transform={'rotate(' + n * 72 + ')'}
              d="M0 0Q-17-22-5-26L0-22 5-25Q16-20 0 0"
              fill="#ffebce"
            />
          ))}
          <circle r="5" fill="#f39b51" />
        </g>
      </defs>
      {mode === 'birthday' ? (
        <g>
          <path fill="#92bdc4" d="M0 0h600v400H0z" />
          <circle cx="168" cy="140" r="100" fill="#fbddaa" />
          <path d="M0 70L320 231 600 90V0H0Z" fill="#b4d7ca" opacity=".4" />
          <path d="M0 249L600 218V400H0Z" fill={'url(#' + uid + 'cloth)'} />
          <ellipse cx="318" cy="313" rx="201" ry="42" fill="#8d5840" opacity=".32" />
          <ellipse cx="293" cy="303" rx="184" ry="39" fill="#fcf1ca" />
          <ellipse cx="296" cy="304" rx="150" ry="28" fill="#d6af80" />
          <path d="M169 192H421V294C388 323 212 324 169 294Z" fill="#e4a468" />
          <path d="M169 220Q277 256 421 220V257Q278 295 169 255Z" fill="#fff0be" />
          <path d="M170 240Q327 281 420 237" stroke="#e16c50" strokeWidth="9" fill="none" />
          <path
            d="M169 182Q285 142 421 181V217Q400 240 387 217Q361 243 345 225Q321 256 304 230Q280 251 256 227Q228 245 215 220Q182 238 169 215Z"
            fill="#fff3cc"
          />
          <ellipse cx="295" cy="183" rx="126" ry="28" fill="#fffae2" />
          {range(6).map((n) => (
            <use
              key={n}
              href={'#' + uid + 'berry'}
              transform={
                'translate(' +
                (194 + n * 31) +
                ' ' +
                (183 + 13 * Math.sin(n * 2)) +
                ') rotate(' +
                (-20 + n * 6) +
                ')'
              }
            />
          ))}
          {range(3).map((n) => (
            <g key={n} transform={'translate(' + (216 + n * 40) + ' ' + (n % 2 ? 110 : 87) + ')'}>
              <path d="M-5 0h10v70h-10Z" fill="#f7eee4" />
              <path d="M-5 5l10 6m-10 8 10 6m-10 8 10 6m-10 8 10 6" stroke="#df634e" strokeWidth="6" />
              <path d="M0-41Q-22-9 0-5Q21-9 0-41" fill="#e98237" />
              <path d="M0-29Q-11-7 0-6Q10-7 0-29" fill="#ffe5a0" />
            </g>
          ))}
          <path
            d="M430 246Q497 194 504 68M484 164Q527 121 563 122M511 170Q449 142 445 67"
            fill="none"
            stroke="#45644d"
            strokeWidth="5"
          />
          {range(7).map((n) => (
            <use
              key={n}
              href={'#' + uid + 'flower'}
              transform={
                'translate(' +
                (490 + 56 * Math.cos(n * 2)) +
                ' ' +
                (54 + n * 18) +
                ') scale(' +
                (n % 3 === 0 ? 1.3 : 0.78) +
                ')'
              }
            />
          ))}
          <path d="M466 166h56q-2 29 14 57v33q-38 16-86 1v-31q21-33 16-60" fill="#43657b" opacity=".95" />
          <path d="M454 226h79M451 239h83" stroke="#bed1cc" strokeWidth="4" />
        </g>
      ) : (
        <g>
          <path fill={'url(#' + uid + 'sky)'} d="M0 0h600v400H0z" />
          {mode === 'annual' && (
            <g fill="#fffed6">
              {range(50).map((n) => (
                <circle key={n} cx={(n * 139) % 553} cy={(n * n * 53) % 197} r={n % 3 === 0 ? 1.8 : 1} />
              ))}
            </g>
          )}
          <circle cx={mode === 'annual' ? 320 : 357} cy="148" r="70" fill="#fff0bd" />
          <path
            d="M0 123q43-8 66-2 38-17 70-6 49-8 88 15l-137 4zm328 42 77-8q54-29 104-15l91-4v35z"
            fill="#ffedd0"
            opacity=".68"
          />
          <path d="M0 173l91-29 99 43 53-17 55 30 130-15 70-38 102 25v101H0z" fill="#986f85" />
          <path d="M0 168l60 12 41-12 83 35 129 18 149-25 97-38 41-9v113H0" fill="#595775" />
          <path d="M0 212h600v169H0z" fill="#c98e87" />
          <path
            d="M0 238q79 6 150 0m162-20h100m-81 6h64m-132 10h158m-125 8h62m-53 7h82m-52 8h69m-113 13h111m-94 12h57"
            stroke="#ffdc9d"
            strokeWidth="4"
            fill="none"
          />
          <path d="M0 263l178 8 100 39 126-14 196-49v153H0z" fill="#424558" />
          <path d="M0 264q84 65 211 74 153 5 233-23l156-48v133H0z" fill="#253947" />
          <path d="M0 210Q76 158 92 94L237 2L143 27L158 0H0Z" fill="#4c3743" />
          <path
            d="M40 177Q43 87 256 74M31 104Q87 66 95 7M453 32Q520 80 600 64"
            fill="none"
            stroke="#633c4f"
            strokeWidth="9"
          />
          {range(96).map((n) => (
            <circle
              key={n}
              cx={n % 4 ? (n * 77) % 285 : 600 - ((n * 97) % 148)}
              cy={n % 4 ? ((n * 17) % 122) - n * 1.62 : ((n * 19) % 94) - 40}
              r={24 + (n % 11)}
              fill={['#945062', '#dc8279', '#f4ab8c', '#c06770'][n % 4]}
            />
          ))}
          {range(36).map((n) => (
            <path
              key={n}
              transform={'translate(' + ((n * 167) % 600) + ' ' + ((n * 257) % 355) + ') rotate(' + n * 39 + ')'}
              d="M-4 0Q0-4 7-2Q1 4-4 0"
              fill="#ffe1b2"
            />
          ))}
          <path
            d="M329 61q10-3 18 5 5-12 17-12-10 4-16 18-9-9-19-11m44-7q6-3 14 1 2-10 14-9-9 4-12 13z"
            fill="#543b4b"
          />
          {mode === 'together' ? (
            <g>
              <path
                d="M176 272h222v9H176zm-1 18h225v11H175zm-8 29h240v11H167zm18 8h8v39h-8zm197 0h8v39h-8z"
                fill="#855144"
              />
              <path d="M230 321l-7 38 8 1 14-33 20 2-1 33 11 1 8-42 43-3 3 42 8-1 3-39z" fill="#152736" />
              <path d="M219 318l7-52q3-19 23-21h19q20 4 17 19l6 54Z" fill="#314a56" />
              <path d="M244 245q-13-16-2-33 15-17 38 1 5 11-4 30l-9 11z" fill="#352f38" />
              <path d="M281 317q-8-38-3-51 2-18 30-17t31 21l11 48z" fill="#eb915c" />
              <path d="M276 252q-9-25 1-35 18-14 34 2 6 8 9 37l6 20q-28 7-54-16z" fill="#462e3c" />
              <path d="M253 268q35 24 77 3" fill="none" stroke="#365360" strokeWidth="12" strokeLinecap="round" />
            </g>
          ) : (
            <g fill="#f9db99">
              <path d="M115 281L208 204 275 279z" fill="#273145" />
              <path d="M137 278h116v48H137Z" fill="#273145" />
              <path d="M168 277h18v20h-18zm37 0h18v20h-18zm148-150 5 16 15 4-15 5-5 16-4-16-16-5 16-4z" />
            </g>
          )}
        </g>
      )}
    </svg>
  )
})
