import { memo, useId } from 'react'
import type { Skin } from '../skins/appearance'

export type FocusScene = Skin | 'personal'

type Light = { dark: boolean }
type Scenery = { scene: Exclude<FocusScene, 'paper'> } & Light

// Keep each print still while the clock ticks. Only the shared light and
// boat move. All shores meet the water at y=204, above the route at y=284.
export const Landscape = memo(function Landscape({ scene, dark }: Scenery) {
  switch (scene) {
    case 'petal': return <Spring dark={dark} />
    case 'coast': return <Islands dark={dark} />
    case 'lilac': return <Garden dark={dark} />
    case 'forest': return <Evergreen dark={dark} />
    case 'editorial': return <Etching dark={dark} />
    case 'cinema': return <Film dark={dark} />
    case 'poster': return <Poster dark={dark} />
    case 'personal': return <Wash dark={dark} />
  }
})

function Sky({ x, dark, y = 104, radius = 48, birds = false }: Light & {
  x: number; y?: number; radius?: number; birds?: boolean
}) {
  const glow = useId()
  return <>
    <defs>
      <radialGradient id={glow}>
        <stop stopColor="var(--sunlight)" stopOpacity=".84" />
        <stop offset=".48" stopColor="var(--sunlight)" stopOpacity=".23" />
        <stop offset="1" stopColor="var(--sunlight)" stopOpacity="0" />
      </radialGradient>
    </defs>
    {dark && <g fill="var(--star)">
      {Array.from({length: 38}, (_, i) => (
        <circle key={i} cx={65 + i * 193 % 870} cy={4 + (i * 73 + i * i) % 124}
          r={i % 5 ? 1.5 : 2.6} opacity={.4 + .13 * (i % 5)} />
      ))}
      <path d="M307 10l2 8 7 2-7 1-2 8-2-8-7-1 7-2ZM710 44l2 6 5 2-5 1-2 7-1-7-6-1 6-2Z"/>
    </g>}
    <g transform={'translate(' + x + ' ' + y + ')'}>
      <g className="setting">
        <g className="round">
          <circle r={radius * 2.8} fill={'url(#' + glow + ')'} />
          <circle r={radius} fill="var(--sunlight)" />
          <circle className="late" r={radius} fill="var(--sunset)" />
        </g>
      </g>
    </g>
    <g fill={dark ? '#fff2e3' : '#fffdf6'} opacity={dark ? .12 : .8}>
      <path d="M-5 54h114q13-8 26-5 19-18 42-4 10-2 21 7l101 6H0Zm192 13h170l-43 4h-68ZM673 91l69-6q13-12 30-7 26-23 59-6 29-2 43 11l127 4v6Z" />
      <path d="M249 104l81-5 42 3 39 1-23 3H219Zm377-82 50-4h67l49 4ZM428 126l42-5 8 2 68-2 61 5Z" />
    </g>
    {birds && <g fill={dark ? '#f9e9ce' : '#394754'}>
      <path d="M436 50q13-1 20 7 4-8 17-10-11 4-16 16-8-9-21-13Zm63-24q9 2 13 7 6-6 15-6-11 3-15 11-3-6-13-12Zm-7 42q7-1 11 3 3-4 10-5-7 3-10 9-4-5-11-7Z"/>
    </g>}
  </>
}

function Lake({ x }: { x: number }) {
  const id = useId()
  return <>
    <defs>
      <linearGradient id={id} x2="0" y2="1">
        <stop stopColor="var(--water)" />
        <stop offset="1" stopColor="var(--depth)" />
      </linearGradient>
    </defs>
    <path d="M0 204H1000V376H0Z" fill={'url(#' + id + ')'} />
    <path d="M0 204H1000" stroke="#fffbe0" strokeOpacity=".74" strokeWidth="2" />
    <g transform={'translate(' + x + ' 0)'} fill="#ffeabd">
      <g className="glimmer">
        <path d="M-91 205H87l-9 3-122 1Zm37 9 54-3 43 1 17 2-93 3ZM-23 221h58l-4 3-85 1Zm-56 12 104-4 60 3-14 2-98 2ZM-46 243h86l-16 4-33 1Z" />
        <g className="swell">
          <path opacity=".78" d="M-77 257l18-3 28 1 17-3 36 4 46 2-59 1-24 4-37-4ZM-44 271l21-5 58 4-18 2-44 1Zm48 21 33-3 13 4-13 1Zm-59 10 38-5 21 3-13 3Z" />
          <path opacity=".42" d="M-37 316l34-4 38 4-19 3-31-2ZM-44 334l15-6 30 4-7 3Zm70 15 18-3 13 2-15 3Z" />
        </g>
      </g>
    </g>
    <g strokeLinecap="round" stroke="#fff8e2" opacity=".59">
      <path strokeWidth="2" d="M92 230h55m20 2h15m33-16h41m40 7h12m147 2h69m11-5h44m46 15h52m-110 6h17m115 8h31m45-14h18m48 17h95M73 258h18m208-12h55m19-13h25m-27 32h46" />
      <path className="swell" strokeWidth="3" opacity=".78" d="M46 344h84m25-24h52m9-13h18m136 38h22m-7-35h50m20-54h15m-24 78h122m-43-65h64m16 44h28m47 31h77m-50-28h32m38-45h13m3 43h55m45 27h38M150 250h31m24 9h41" />
    </g>
    <path fill="var(--depth)" opacity=".48" d="M0 298l129 3-71 5H0Zm278 39 60-3 28 1-36 4Zm242-41 34-2 68 1-52 4Zm210-37 124-3-12 4-63 1Zm67 93 62-6 34 2 109-5v11Zm-399 9 156-3-31 6h-66Z"/>
  </>
}


// A few branches can enter the margins. The centre is reserved for the digits.
export const Bough = memo(function Bough({ scene, dark }: { scene: FocusScene } & Light) {
  const id = useId()
  if (scene === 'petal') return (
    <svg className="bough left" aria-hidden viewBox="0 0 160 116" fill="none">
      <defs>
        <g id={id}>
          <path d="M0 0Q-10-5-6-14L-2-13 0-16Q6-16 6-7Q11-14 16-8L15-5 17-3Q16 3 6 3Q14 8 8 15L5 14 3 16Q-2 14-2 6Q-4 16-13 12L-12 8-15 7Q-15 1-6-1Q-17 0-16-8L-12-9-11-12Q-5-12 0 0Z" />
          <circle r="3.5" fill={dark ? '#ffd2ab' : '#d5777c'} />
        </g>
      </defs>
      <path d="M-8 65Q17 19 71 12L96-3M32 27Q28 18 36-8M45 20Q91 20 110 8M7 44L56 42 81 30"
        stroke={dark ? '#633b51' : '#97565b'} strokeWidth="2.6" />
      {[[5,7,1.6],[24,5,1.1],[17,23,1.15],[39,17,.9],[62,3,.85],[76,13,.52],[45,5,.78],[92,9,.48],
        [5,45,.74],[16,43,.6],[2,58,.74],[46,42,.48],[52,35,.67],[70,30,.44],[112,7,.43]].map(([x,y,s],i) =>
        <use key={i} href={'#' + id} transform={'translate(' + x + ' ' + y + ') rotate(' + i * 31 + ') scale(' + s + ')'}
          fill={(dark ? ['#a05877','#d787a0','#e9a3b3'] : ['#e98b9b','#fff1e8','#ffb1bc'])[i%3]} />)}
      <path fill={dark ? '#e7a2ac' : '#eb8e9e'} d="M27 69q5-10 11-6l-1 3 1 1Q36 71 27 69Zm61-31q7-8 12-3l-1 2 1 2q-6 3-12-1Zm-69 66q-4-10 3-12l2 3 2-1q2 5-7 10ZM130 21q4-7 10-5l-1 2 2 2q-4 3-11 1Z" />
    </svg>
  )
  if (scene !== 'lilac') return null
  return <>{['left','right short'].map((side, index) =>
    <svg key={side} className={'bough ' + side} aria-hidden viewBox="0 0 172 177" fill="none">
      <defs>
        <g id={id + index}>
          <path d="M0 0Q-5 54 5 88" stroke={dark ? '#696b66' : '#797d75'} strokeWidth="1.4" />
          {Array.from({length:10}, (_, i) => (
            <path key={i} d="M0 0Q-22 3-13 16Q-6 21 0 0Z"
              transform={'translate(' + (i<5 ? -1 : i-5) + ' ' + (i*8) + ') scale(' + ((i%2 ? -1:1)*(1.13-i*.067)) + ' ' + (1.13-i*.067) + ')'}
              fill={(dark ? ['#8f7ebf','#c1a1eb','#74669c'] : ['#9877ba','#b59bdb','#e0b6e6'])[i%3]} />
          ))}
        </g>
      </defs>
      <path d="M-10 26Q31 3 73 8T164-12M-5 47Q29 27 40 11" stroke={dark ? '#75867a' : '#596b5a'} strokeWidth="4" />
      {[[7,32,1.27],[25,23,1.05],[39,16,.67],[56,11,1.02],[75,10,.52],[90,11,.76],[105,6,.43],[128,1,.64],[145,0,.29]].map(([x,y,s]) =>
        <use key={x} href={'#' + id + index} transform={'translate(' + x + ' ' + y + ') scale(' + s + ')'} />)}
      <path fill={dark ? '#709582' : '#809e80'} d="M-3 5Q29-2 40 13Q17 24-3 5ZM7 22Q22 35 8 52Q-2 34 7 22ZM48 9Q63 6 74 22Q51 24 48 9ZM89 7Q95-5 122 1Q105 11 89 7ZM115 8Q145 4 164 19Q133 27 115 8Z" />
    </svg>,
  )}</>
})

function Spring({ dark }: Light) {
  const tree = useId()
  const branch = dark ? '#49293c' : '#7f4846'
  const petals = dark ? '#ed9fad' : '#e88592'
  return <>
    <defs>
      <g id={tree}>
        <path fill={branch} d="M-9 4Q2-18-9-50L-38-72-16-64-22-85-4-59 0-76 5-43 28-66 44-76 23-55 9-36 5-10 11 4ZM8-49Q44-70 42-91L49-70Z" />
        <path fill={dark ? '#8c4864' : '#df7586'} d="M-72-59Q-82-82-54-86Q-63-99-41-107Q-41-124-17-121Q5-137 23-119Q48-126 51-103Q79-99 70-78Q88-61 66-50Q57-33 33-41Q12-28 0-48Q-21-31-41-53Q-67-42-72-59Z" />
        <path fill={dark ? '#c77793' : '#fba2af'} d="M-72-77Q-80-92-57-101Q-58-115-39-116Q-35-132-13-126Q7-142 27-125Q50-126 51-109Q67-113 67-96Q85-91 72-71Q66-59 44-65Q32-45 13-63Q-1-54-13-68Q-28-54-42-69Q-62-59-72-77Z" />
        <path fill={dark ? '#efa5b4' : '#ffcad0'} d="M-66-96Q-67-113-43-112Q-44-132-14-128Q3-146 21-128Q44-133 48-112Q67-115 65-97L51-95Q46-80 25-92Q13-79-3-92Q-16-78-30-92Q-51-78-66-96ZM-65-70q6-12 17-6-4 10-17 6ZM2-74q16-12 26 2-19 8-26-2Z" />
        <path fill={dark ? '#ffd3bf' : '#fff2df'} d="M-41-111q3-12 19-8 15-16 29-7 13-7 25 4-1 11-17 7-12 13-31 3-16 10-25 1ZM30-99l10-5 9 6-10 4ZM-43-93l8-4 6 5-9 4ZM50-78l8-4 4 4-7 4ZM-28-63l7-3 5 4-6 3Z" />
        <path fill={branch} d="M-5-35-10-66-22-82-6-70 2-54 11-76 10-55 34-70 6-39Z" />
      </g>
    </defs>
    <Sky x={365} dark={dark} radius={dark ? 38 : 54} />
    <path fill={dark ? '#86536c' : '#ecc2bd'} d="M0 132Q66 100 160 126T287 139Q350 136 446 174Q490 166 528 170Q592 154 655 114Q754 54 900 118L1000 122V211H0Z"/>
    <path fill={dark ? '#664457' : '#ce999f'} d="M0 120Q96 95 235 164T453 184Q509 169 586 179Q684 149 782 142Q867 105 1000 122V211H0Z" />
    <path fill={dark ? '#48514f' : '#99a590'} d="M0 137Q90 139 176 166Q202 163 318 192Q403 208 485 191Q550 173 675 180Q847 118 1000 133V212H0Z"/>
    {[[123,174,.52],[164,181,.37],[198,186,.41],[257,198,.31],[524,193,.33],[571,195,.42],[610,188,.28],[752,171,.46],[829,185,.64]].map(([x,y,s]) =>
      <use key={x} href={'#'+tree} transform={'translate(' + x + ' ' + y + ') scale(' + s + ')'} />)}
    <path fill={dark ? '#453c48' : '#808d77'} d="M0 155Q209 180 357 204H441Q564 182 714 182T1000 153V211H0Z"/>
    <Lake x={365} />
    <path opacity=".32" fill={branch} d="M0 206l284 5-93 6 19 6-196 25Zm585 3 415-1v41l-181-10-53-12 25-7Z" />
    <g>
      <path fill={dark ? '#4b2438' : '#823642'} fillRule="evenodd" d="M485 204Q677 97 870 204H814Q689 123 537 204Z"/>
      <path d="M480 193Q677 85 875 193M492 173Q677 68 863 173" stroke={dark ? '#df7474' : '#c94d43'} strokeWidth="7" />
      <path stroke={dark ? '#ef937b' : '#b24440'} strokeWidth="5" d="M520 151v27m30-42v30m32-41v30m35-38v30m38-35v32m42-32v32m39-28v31m38-21v30m34-20v31m32-15v31" />
      <path d="M484 191Q676 86 871 191" stroke="#ffdbac" strokeWidth="2.5" />
      <path fill="#ffe7b3" d="M544 136h12v-12h-12Zm105-24h12v-12h-12Zm117 13h12v-12h-12Z" />
    </g>
    <path fill={dark ? '#31423f' : '#74795b'} d="M0 170Q122 160 248 201L307 210H0ZM434 211Q459 192 532 188L560 207ZM764 211Q815 171 1000 160V233L937 228 902 216Z" />
    <path fill={dark ? '#253131' : '#52574a'} d="M0 180Q148 179 222 203L259 211 0 231ZM748 215Q850 186 1000 174V246L941 236 911 221Z"/>
    {[[49,192,1.02],[119,190,.83],[178,194,.53],[462,199,.37],[884,199,.89],[807,195,.62],[948,197,1.33],[1015,199,1.12]].map(([x,y,s]) =>
      <use key={x} href={'#'+tree} transform={'translate(' + x + ' ' + y + ') scale(' + s + ')'} />)}
    <path fill={dark ? '#657562' : '#999c67'} d="M0 197Q139 181 213 202L154 198 59 211H0ZM775 209Q840 183 991 185L901 193 865 205 815 202Z" />
    <g fill={petals}>
      {[[75,22,15],[150,78,27],[187,42,-30],[245,96,38],[263,58,-20],[489,122,15],[703,60,34],[766,82,-19],[818,29,23],[925,42,15],[209,268,10],[689,306,-7],[833,328,32]].map(([x,y,r]) =>
        <path key={x} d="M-10 0Q-6-7 9-4L6-1 10 1Q2 7-10 0Z" transform={'translate(' + x + ' ' + y + ') rotate(' + r + ')'} />)}
    </g>
    <path fill="#ffdfd7" d="M115 237l18-6 18 3-20 5Zm552 12 24-4 11 6-23 1ZM777 230l22-5 6 3-14 5ZM201 342l28-4 8 3-18 4ZM611 351l23-7 8 3-16 5ZM856 362l21-5 12 5-23 3Z"/>
  </>
}


function Islands({ dark }: Light) {
  const wall = dark ? '#7395b3' : '#fffdf0'
  const side = dark ? '#355579' : '#bdd9ed'
  const roof = dark ? '#204579' : '#1961a5'
  const window = dark ? '#ffd89a' : '#145888'
  const boat = useId()
  return <>
    <defs>
      <g id={boat}>
        <path d="M-3-67V-6H-44Z M2-56Q27-26 22-8H2Z" fill={wall} />
        <path d="M-43-1H28L15 6H-35ZM-5-68H-2V0H-5Z" fill={roof} />
      </g>
    </defs>
    <Sky x={618} y={86} radius={dark ? 39 : 51} dark={dark} birds />
    <path fill={dark ? '#38617e' : '#84bcd3'} d="M0 111 131 136 290 165 354 146 383 151 431 177 469 181 530 203H671L777 156 829 152 897 114 1000 99V211H0Z" />
    <path fill={dark ? '#204d6c' : '#4593b6'} d="M0 86 239 154 320 159 375 179 412 181 489 206H715L787 174 838 171 883 156 959 110 1000 95V216H0Z" />
    <Lake x={618} />
    <path d="M0 111 207 148 251 164 291 170 303 189 358 207 373 229 245 239 202 231 170 241 121 230 0 246Z" fill={dark ? '#153956' : '#286182'} />
    <path d="M1000 95 936 116 901 151 853 161 826 189 765 203 752 211 797 215 858 214 898 232 1000 249Z" fill={dark ? '#143852' : '#236987'} />
    <path d="M797 208 827 201 852 172 899 156 943 118 975 112 939 127 907 184 869 183 854 200 825 200Z" fill={dark ? '#466f79' : '#88b3a6'} />
    <g transform="translate(188 185)">
      <g className="round">
        <path fill={wall} d="M-184-86H-124V-59H-104V-34H-29V15H-178ZM-14-65H41V-20H65V14H-14Z" />
        <path fill={side} d="M-144-86H-123V-59H-144ZM20-65H41V-17H20Z"/>
        <path fill={roof} d="M-187-86V-92H-121V-86ZM-16-65A18 18 0 0 1 20-65Z"/>
        <path fill={window} d="M-172-78h11v16h-11ZM-8-54h11v20H-8Z" />
        <path fill={wall} d="M-97-99h74V16h-74Z" />
        <path fill={side} d="M-44-99h21V11h-21Z" />
        <path fill={roof} d="M-103-97v-8h86v8ZM-97-105a37 36 0 0 1 74 0Z" />
        <path d="M-93-109q7-30 31-31-11 9-11 31Z" fill={dark ? '#41648a' : '#3f9cd8'} />
        <path d="M-60-140v-20m-7 6h14" stroke={roof} strokeWidth="4"/>
        <path fill={window} d="M-81-54v-15a8 8 0 0 1 16 0v15Zm5 45v-13a12 12 0 0 1 24 0v13Z" />
        <path fill={wall} d="M-144-34h56V9h-56ZM2-23h56v35H2Zm64 6h54v41H66Z" />
        <path fill={side} d="M-106-34h18V9h-18ZM45-23h13v36H45Zm59 6h16v32h-16Z" />
        <path fill={window} d="M-131-25h12v12h-12ZM13-12h14v19H13Zm61 4h11V6H74Z" />
        <path fill={roof} d="M-146-37h60v5h-60ZM0-26h60v5H0Zm63 9a23 20 0 0 1 46 0Z"/>
        <path fill={dark ? '#172f40' : '#376455'} d="M-14 9q-9-51 1-67 11 25 6 67Zm72-1q-4-42 6-58 8 15 5 58ZM-106 8q-9-52 3-78 9 31 6 77Z"/>
      </g>
    </g>
    <path fill={dark ? '#244662' : '#4f8693'} d="M0 181 70 176 119 191 234 189 272 197 306 196 353 224 294 211 262 220 154 213 120 221 0 210Z" />
    <path fill={dark ? '#101f3b' : '#21435b'} d="M0 167 118 204 188 212 247 209 291 222 326 222 354 232 260 228 124 241 0 258Z" />
    <path d="M63 242l124-5 26-4h49l41-3 72 3-35 4-72-3-136 12Zm942-2-101-13-22-11-52-1-37 5 98 2 28 14 41 4Z" fill={dark ? '#88b8c7' : '#f6ffff'} />
    <use href={'#'+boat} transform="translate(752 204) scale(.4)" />
    <use href={'#'+boat} transform="translate(421 204) scale(.26)" />
    <path d="M741 212h21l-15 3-11 2ZM412 210h17l-13 3Z" fill="#fff9de" opacity=".65" />
    <path className="swell" d="M59 333Q156 342 243 325T477 336Q252 319 173 346L81 345ZM484 368Q599 331 747 348T995 326L993 339Q840 369 723 352T501 371Z" fill="#d4fffb" opacity=".32"/>
  </>
}

function Garden({ dark }: Light) {
  const ivy = useId()
  const stone = dark ? '#dbc0cb' : '#765783'
  const hedge = dark ? '#273040' : '#53566a'
  return <>
    <defs>
      <g id={ivy}>
        <path fill={hedge} d="M-9 0Q-25-37 1-101Q21-22 8 0Z" />
        <path fill={dark ? '#475b61' : '#889790'} d="M-10-17Q-17-57 0-100L-3-21Z" />
      </g>
    </defs>
    <Sky x={608} y={99} radius={dark ? 43 : 53} dark={dark} />
    <path fill={dark ? '#675683' : '#c5b1d4'} d="M0 95Q113 63 247 133Q319 98 482 157Q539 179 608 172Q818 102 1000 91V214H0Z" />
    <path fill={dark ? '#544a76' : '#ad99c1'} d="M0 134Q193 150 307 106Q402 127 441 164Q520 152 708 194Q806 121 1000 123V207H0Z" />
    <path fill={dark ? '#444260' : '#83879f'} d="M0 161Q113 124 283 148T512 192L656 201Q776 140 1000 162V215H0Z" />
    <Lake x={608} />
    <path d="M0 202L334 202 469 214 322 222 218 228 25 242ZM743 209L997 197V229L904 237Z" fill={hedge} opacity=".46" />
    <g fill={hedge}>
      {[[70,185,1.04],[105,191,1.2],[138,191,.73],[174,190,1.5],[208,190,.85],[376,201,.66],[405,205,.44],[811,199,.61],[844,203,1.19],[868,201,.92],[933,183,1.45],[962,181,1.2]].map(([x,y,s]) =>
        <use key={x} href={'#'+ivy} transform={'translate(' + x + ' ' + y + ') scale(' + s + ')'} />)}
      <path d="M0 173Q123 158 165 178L322 185Q376 179 430 206L460 211H0ZM730 215Q775 194 844 196L1002 154V235L908 226 844 218Z" />
    </g>
    <g transform="translate(293 191)">
      <g className="round">
        <path d="M-61 5V-61a61 61 0 1 1 122 0V5M-46 5V-61a46 46 0 1 1 92 0V5" stroke={stone} strokeWidth="7"/>
        <path d="M-76 4H76M-72-5H72M-68-57h25m86 0h25M-60-85l18 8M60-85l-18 8M0-104v-23M-61-31h15m92 0h15" stroke={stone} strokeWidth="5"/>
        <path d="M-28-9v-18h56v18M-39-32h78m-73-9h68" fill="none" stroke={dark ? '#efcfb2' : '#594158'} strokeWidth="5" />
        <path fill={dark ? '#aa86b5' : '#9a70b5'} d="M-63-60Q-73-91-50-103Q-39-136-16-122Q0-138 15-121Q31-126 39-105Q26-91 17-102Q-6-94-14-107Q-24-101-36-96Q-37-71-63-60Z" />
        <path stroke={dark ? '#e7bcdb' : '#d3ade7'} strokeWidth="7" strokeDasharray="4 3" strokeLinecap="round"
          d="M-58-85l2 37M-41-102l2 51M-28-106l2 23M-7-113l-1 36M12-115l2 29M23-113l3 17"/>
      </g>
    </g>
    <path fill={dark ? '#35444a' : '#657e73'} d="M0 169Q99 141 121 184Q165 148 219 188L275 198 252 212H0ZM789 210Q856 179 907 184Q920 146 991 171L1000 233 896 221Z" />
    <path fill={dark ? '#0f2130' : '#515961'} d="M0 188Q92 171 173 208L284 209 374 207 425 216H290L65 227H0ZM733 221L870 207Q938 181 1000 197V243Z" />
    <path fill="#f5d2ec" opacity=".65" d="M178 227l114-6 89 3-40 3h-65Zm550 0 56-4 49 6-16 1ZM185 249l42-4 71 2-35 3Z"/>
    {[[96,192],[144,205],[193,197],[357,201],[410,209],[821,211],[900,197],[945,188]].map(([x,y]) =>
      <g key={x} transform={'translate(' + x + ' ' + y + ')'}>
        <path fill={dark ? '#8765ad' : '#9566ae'} d="M-32 0Q-29-23-14-19Q-1-41 11-19Q26-22 33 1Z" />
        <path fill="#d6b5ed" d="M-16-13q-1-9 9-11 11-9 17 3 12-1 12 8-12 5-22 0-8 6-16 0Z" />
      </g>)}
    <g fill={dark ? '#365752' : '#819282'}>
      {[[278,339],[427,311],[668,352],[831,326],[815,344],[139,358]].map(([x,y],i) =>
        <g key={x} transform={'translate(' + x + ' ' + y + ')'}>
          <ellipse rx={26-i} ry="5" />
          {i%2===0 && <path fill="#ffcee4" d="M0 2Q-16-1-18-11L-6-7 0-19 6-7 18-10Q13 0 0 2Z" />}
        </g>)}
    </g>
  </>
}


function Evergreen({ dark }: Light) {
  const fir = useId()
  const front = dark ? '#0d2425' : '#1c4236'
  const ridge = dark ? '#365755' : '#6a9788'
  function pines(count: number, size: number, left: number, width: number, base: number) {
    return Array.from({length:count}, (_,i) => {
      const x = left + width*i / (count-1)
      const scale = size * (.56 + Math.sin(17*i)*.23 + Math.abs(500-x)*.001)
      return <use key={i} href={'#'+fir} transform={'translate(' + x + ' ' + (base - Math.sin(.5*i)*5) + ') scale(' + scale + ')'}/>
    })
  }
  return <>
    <defs>
      <path id={fir} d="M-2 0V-15L-28-10-14-32-23-29-11-49-18-46-7-66-11-64 0-106 12-66 8-68 19-43 11-47 24-27 15-31 29-9 3-16 3 0Z" />
    </defs>
    <Sky x={416} y={79} radius={dark ? 44 : 50} dark={dark} />
    <path fill={dark ? '#52716d' : '#a1bfa9'} d="M0 180 119 85 201 135 297 75 339 99 362 93 466 152 537 120 588 119 683 55 703 58 744 27 929 144 1000 155V209H0Z" />
    <path fill={dark ? '#91a79b' : '#fff9d8'} d="M586 119 683 55 703 58 744 27 862 102 759 56 764 70 730 47 686 89 701 66 668 82 659 79ZM240 111 297 75 339 99 362 93 425 129 357 106 338 112 299 88 311 107 284 94Z" />
    <path fill={ridge} d="M0 85 192 99 327 162 451 142 547 155 669 104 793 139 900 103 1000 133V209H0Z" />
    <g fill={dark ? '#20423e' : '#507866'}>
      {pines(93,.53,0,1000,191)}
      <path d="M0 172Q146 202 407 188T1000 172V208H0Z" />
    </g>
    <Lake x={416}/>
    <path fill={front} opacity=".45" d="M0 203H354L243 218 287 224 111 237 169 244 66 258H0ZM535 215L1000 204V269L909 260 935 251 747 234 800 229Z" />
    <g fill={dark ? '#15332e' : '#315d48'}>
      {pines(25,.91,8,263,202)}{pines(21,.82,564,226,205)}{pines(17,1.2,821,180,192)}
      <path d="M0 171Q113 204 309 200L354 203 104 224H0ZM533 214Q735 173 1000 165V235Z" />
    </g>
    <g transform="translate(745 198)">
      <g className="round">
        <path d="M-68 6V-54L-26-82H41L74-45V6Z" fill="#3f2926" />
        <path d="M-65 2V-50L-26-80 12-50V2Z" fill={dark ? '#87503a' : '#ad663e'} />
        <path d="M-63-44H8M-63-38H8M-63-32H8M-63-26H8M-63-20H8M-63-14H8M-63-8H8" stroke="#472c28" strokeWidth="2" opacity=".6" />
        <path d="M-77-49-28-94H44L88-47H10L-28-83-68-46ZM33-88v-19h12v25Z" fill={front}/>
        <path d="M-76-49-28-93H44L87-48" stroke="#ddae79" strokeWidth="3"/>
        <path d="M-53-6v-33h19v33ZM-15-21v-17H2v17Zm41-18h14v19H26Zm25 0h14v19H51Z" fill="#ffcb65" />
        <path d="M-49-40v36m-6-24h24M-6-39v22m-12-13H4m29-10v22m25-22v22" stroke="#633b2a" strokeWidth="2" />
        <path d="M38-115q-21-12-5-24t-22-23" stroke="#fff7d4" strokeOpacity=".48" strokeLinecap="round" strokeWidth="4" />
      </g>
    </g>
    <g fill={front}>
      {[[7,245,2.3],[46,225,1.51],[81,236,2.06],[116,215,1.15],[145,226,1.63],[182,219,.73],[210,216,1.01],[255,210,.56],[311,208,.24],[613,212,.35],[636,206,.79],[674,205,.51],[841,212,1.29],[879,221,1.68],[922,223,1.02],[956,241,2.17],[1003,226,1.5]].map(([x,y,s]) =>
        <use key={x} href={'#'+fir} transform={'translate(' + x + ' ' + y + ') scale(' + s + ')'} />)}
      <path d="M0 207Q165 226 227 209L346 205 290 212 113 230 0 252ZM543 222Q740 161 1000 209V249L854 228 749 213Z" />
    </g>
    <path fill="#ffc476" opacity=".9" d="M669 208l60-13 40 10 36-5-26 10-46-3-14 6 37 5-58-4Zm22 19 65-5 14 4-25 4Zm35 12 16-3 28 4-23 3Zm-24 17 12-4 20 3-13 3Z"/>
  </>
}

function Film({ dark }: Light) {
  const id = useId()
  const ink = '#221a23'
  return <>
    <defs>
      <pattern id={id + 'film'} width="32" height="21" patternUnits="userSpaceOnUse" y="354">
        <rect x="5" y="6" width="17" height="10" rx="2.4" fill="#f1c38c" opacity=".63" />
      </pattern>
      <linearGradient id={id + 'beam'}>
        <stop stopColor="#ffe6af" stopOpacity=".84" />
        <stop offset="1" stopColor="#ffcf74" stopOpacity="0" />
      </linearGradient>
      <radialGradient id={id + 'flare'}>
        <stop stopColor="#ffde8c" stopOpacity=".9"/>
        <stop offset=".5" stopColor="#e97439" stopOpacity=".42"/>
        <stop offset="1" stopColor="#df603a" stopOpacity="0"/>
      </radialGradient>
    </defs>
    <ellipse cx="678" cy="165" rx="396" ry="222" fill={'url(#' + id + 'flare)'} />
    <Sky x={663} y={119} radius={68} dark={dark} />
    <path fill={dark ? '#9a4939' : '#c56c40'} d="M0 138 229 76 320 94 351 84 437 129 505 135 638 206 677 192 721 166 774 153 862 86 976 48 1000 47V213H0Z" />
    <path fill={dark ? '#643540' : '#9d5038'} d="M0 119 119 79 236 138 286 126 365 157 423 148 591 202 668 202 765 174 843 111 951 118 1000 67V207H0Z"/>
    <path fill={dark ? '#3c2430' : '#613239'} d="M0 92 153 151 243 151 310 170 360 168 565 204H756L886 142 973 133 1000 114V215H0Z"/>
    <Lake x={663} />
    <path d="M22 210 157 231 288 199 314 211 377 200 555 206 362 220 405 226 129 263ZM752 229L1000 202V278L931 257 766 238 873 228Z" opacity=".63" fill="#50232e" />
    <g fill={ink}>
      <path d="M0 134 126 164 175 162 227 189 318 186 387 200 541 208 306 215 213 232 80 251 0 268ZM723 216L802 199 866 186 897 157 940 153 1000 113V247Z" />
      <g transform="translate(254 190)">
        <g className="round">
          <path d="M-22 0-13-94H13L23 0ZM-22-99H22V-90H-22ZM-15-100V-127H15V-100ZM-21-127 0-146 21-127ZM23-2V-36L48-60H89L114-35V0Z"/>
          <path d="M0-146v-13M-26-101v-7h52v7" stroke={ink} strokeWidth="3" />
          <path fill="#ffdc8a" d="M-11-122h9v19h-9Zm13 0h9v19H2ZM-3-74h6v10h-6Zm42 43h10v11H39Zm34 0h9v11h-9ZM92-31h9v11h-9Z"/>
          <path className="late" d="M15-119 265-170V-66L15-109Z" fill={'url(#' + id + 'beam)'} />
        </g>
      </g>
      <path d="M116 176l9-48 9 48ZM143 180l13-79 13 83ZM360 198l12-59 12 60ZM911 163l11-68 11 64Z"/>
    </g>
    <path d="M0 354H1000V376H0Z" fill="#131318" />
    <path d="M0 354H1000V375H0Z" fill={'url(#' + id + 'film)'} />
  </>
}


function Etching({ dark }: Light) {
  const id = useId()
  const ink = dark ? '#252322' : '#3d3c36'
  const vellum = dark ? '#baa889' : '#f0ebdc'
  const wash = dark ? '#625c55' : '#c2bbad'
  return <>
    <defs>
      <pattern id={id+'lines'} width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(34)">
        <path d="M0 0V7" stroke={ink} strokeWidth="3" />
      </pattern>
      <pattern id={id+'tide'} width="260" height="28" patternUnits="userSpaceOnUse">
        <path stroke={ink} strokeWidth="1.6" d="M0 0h110m26 0h124M14 8h50m65-1h80m-182 7h73m22 0h124M12 21h95m46-1h76" />
      </pattern>
    </defs>
    <Sky x={320} y={89} radius={49} dark={dark} birds/>
    <path fill={wash} d="M0 38 142 97 212 102 362 178 507 117 554 121 600 89 683 163 763 142 858 162 1000 141V212H0Z"/>
    <path fill={'url(#'+id+'lines)'} opacity=".55" d="M0 48 141 104 150 122 230 135 307 187 232 160 153 150 97 125 0 119ZM358 185L519 124 541 132 598 96 552 153 449 170 390 195Z"/>
    <path fill={ink} opacity=".6" d="M0 98 174 151 257 153 370 200 488 166 585 161 673 180 759 136 1000 153V212H0Z" />
    <Lake x={320} />
    <path fill={'url(#'+id+'tide)'} opacity=".62" d="M0 205H1000V375H0Z"/>
    <path fill={ink} d="M0 130L93 147 116 168 178 169 198 195 273 204 244 213 0 246ZM502 213L603 182 813 167 1000 116V230L785 211 684 220Z" />
    <g transform="translate(734 202)">
      <g className="round" stroke={ink} strokeWidth="3.2">
        <path fill={vellum} d="M-125-2V-35H-83V-76H-12V-104H48V-53H91V-27H124V0Z"/>
        <path fill={ink} d="M-132-35l13-13h32l6 13ZM-93-74l19-16h67v16ZM-16-104l33-24 37 24ZM46-53l5-13h28l16 13ZM92-27l9-11h19l10 11Z" />
        <path fill={vellum} d="M-59-2V-125H-27V0ZM-62-129V-136H-25V-129ZM-57-136Q-57-159-43-171Q-29-155-29-136Z" />
        <path d="M-43-171v-11m-5 4h10M-58-105h30m-29 7h27m-27 44h28M-43-101v98M-56-68h25M6-91v78M28-91v78M51-43v42" />
        <path fill={ink} d="M-102-27h5v11h-5Zm29-32h6v14h-6Zm23-54q6-16 13 0v5h-13ZM14-45h7v20h-7ZM61-43h7v10h-7Zm13 0h6v11h-6Z" />
        <path fill={'url(#'+id+'lines)'} d="M-44-99H-28V0H-44ZM34-92H47V-5H34ZM82-43H91V0H82Z" />
      </g>
    </g>
    <path fill={ink} d="M0 205Q99 176 176 216L304 204 284 215 0 246ZM506 217Q660 186 781 201T1000 165V242L853 222 569 220Z" />
    <path fill={ink} opacity=".76" d="M123 191Q99 143 128 47Q148 148 138 191ZM174 199Q164 144 181 108Q195 148 188 199ZM566 203Q543 166 571 115Q592 143 576 205ZM890 201Q868 155 888 72Q906 157 901 200ZM930 219Q901 137 933 32Q955 145 944 199Z" />
    <path d="M43 247l92-6 27-7M554 220l112 1 27 4h82m-219 5 155 3m58 10h89m-88 12h136" stroke={ink} strokeWidth="3" opacity=".8" />
  </>
}

// Personal paper uses the existing local colour sample, never the photograph.
function Wash({ dark }: Light) {
  const pigment = (lightness: number) => 'hsl(var(--pigment) ' + (dark ? lightness * .48 : lightness) + '%)'
  return <>
    <Sky x={389} y={113} radius={56} dark={dark} birds />
    <path d="M0 152Q163 127 247 94T496 166Q600 156 694 80T1000 85V213H0Z" fill={pigment(79)} />
    <path d="M0 114Q112 66 246 139T497 186Q800 120 851 120L1000 80V209H0Z" fill={pigment(64)} />
    <path d="M0 101Q57 107 111 149T337 196Q396 209 565 171T823 140L1000 164V212H0Z" fill={pigment(52)} />
    <Lake x={389}/>
    <path fill={pigment(35)} d="M0 157Q112 183 155 179T311 209L143 218 24 238 0 236ZM515 216Q580 208 635 183Q710 145 799 175T1000 88V226L825 213 660 227Z"/>
    <g transform="translate(728 193)">
      <g className="round">
        <path d="M-74 8V-4H74V8ZM-58-4V-73H-51V-4ZM-34-4V-73H-29V-4ZM29-4V-73H34V-4ZM51-4V-73H58V-4Z" fill={pigment(22)} />
        <path d="M-64-10V-29H64V-9M-47-28v21M-22-28v21M0-28v21M22-28v21M46-28v21" stroke={pigment(22)} strokeWidth="4" />
        <path d="M-98-87Q-58-70-7-114L0-133 7-114Q58-70 98-87L60-67H-60Z" fill={pigment(20)} />
        <path d="M-12-64H12V-43H-12Z" fill={dark ? '#ffcd87' : '#d25430'} />
        <path d="M0-70v7M-6-42H6M0-42v8" stroke={pigment(17)} strokeWidth="3" />
      </g>
    </g>
    <g fill={pigment(23)}>
      {[[76,173,1.22],[126,192,.88],[173,196,.55],[230,205,.43],[574,215,.43],[611,200,.64],[843,187,.85],[876,188,1.47],[910,183,1.04],[948,181,1.59]].map(([x,y,s]) =>
        <path key={x} transform={'translate('+x+' '+y+') scale('+s+')'} d="M-2 7V-17L-29-12-18-33-23-32-10-54-15-50 0-99 17-48 11-51 25-32 17-34 31-13 3-17 3 7Z" />)}
    </g>
    <path fill={pigment(19)} d="M0 162Q162 193 295 218H143L0 250ZM554 222Q676 195 795 185T1000 128V246L922 230 851 222 722 215Z"/>
  </>
}


function Poster({ dark }: Light) {
  const ink = dark ? '#ebe7d6' : '#191817'
  const paper = dark ? '#313030' : '#f7f4ea'
  return <>
    <g transform="translate(704 169)">
      <g className="setting">
        <g className="round">
          <circle r="143" fill="var(--sunlight)" />
          <circle r="143" fill="var(--sunset)" className="late" />
        </g>
      </g>
    </g>
    <path fill={ink} d="M0 83 220 204H0ZM132 204 331 66 497 204ZM486 204 523 157 581 204ZM795 204 1000 85V204Z"/>
    <path fill={paper} d="M258 204 331 66 443 204ZM882 204 1000 113V204Z"/>
    <path fill={ink} d="M280 204 331 66 352 204ZM96 204 160 145 241 204Z"/>
    <path fill="var(--water)" d="M0 204H1000V376H0Z" />
    <g transform="translate(704 204)">
      <g className="glimmer">
        <g className="round" fill="var(--sunlight)">
          <path d="M-139 0H139L137 11H-137ZM-135 20H135L132 29H-132ZM-128 40H128L124 47H-124ZM-112 62H112L107 69H-107Z" />
        </g>
      </g>
    </g>
    <path d="M0 204H1000M0 218H1000M0 237H1000M0 259H1000" stroke={dark ? '#242322' : '#f4f1df'} strokeWidth="5" />
    <path d="M0 330H1000M0 354H1000" stroke={dark ? '#393735' : '#eeebd9'} strokeWidth="4" />
    <path d="M369 204H412V149ZM420 204H442L420 163Z" fill="var(--sunlight)" />
  </>
}
