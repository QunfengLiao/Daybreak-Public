import { useId, type ReactNode } from 'react'

type Light = { dark: boolean }

// The paper itself is the sky. Keep the upper edge transparent where the
// illustration meets the task list, including on short and wide displays.
function Print({ children }: { children: ReactNode }) {
  return <svg viewBox="0 0 1038 133" preserveAspectRatio="none" focusable="false">{children}</svg>
}

// Correct the proportions on the instance, outside the SVG use shadow tree.
function Plant({ id, x, y, scale, tilt = 0 }: { id: string; x: number; y: number; scale: number; tilt?: number }) {
  return <g transform={`translate(${x} ${y}) rotate(${tilt}) scale(${scale})`}>
    <use className="tree" href={'#' + id} />
  </g>
}

export function PineWood({ dark }: Light) {
  const id = useId()
  const trees = (count: number, y: number, height: number) => Array.from({ length: count }, (_, i) => {
    const x = 1038 * i / (count - 1)
    const edge = Math.abs(x - 520) / 520
    const scale = height * (.5 + .23 * Math.sin(17 * i) + edge * .46)
    return <Plant key={i} id={id + 'fir'} x={x} y={y + 5 * Math.cos(x / 53) - 10 * edge} scale={scale} />
  })
  return <Print>
    <defs>
      <radialGradient id={id + 'haze'} cx=".68" cy="1" r=".78">
        <stop stopColor={dark ? '#bac18c' : '#efc18c'} />
        <stop offset=".6" stopColor={dark ? '#799889' : '#92b7a7'} stopOpacity=".47" />
        <stop offset="1" stopColor="#85a997" stopOpacity="0" />
      </radialGradient>
      <radialGradient id={id + 'moon'}>
        <stop stopColor="#ffecb8" stopOpacity=".65" />
        <stop offset="1" stopColor="#fff4cd" stopOpacity="0" />
      </radialGradient>
      <path id={id + 'fir'} d="M0 -100 -10 -72 -5 -74 -16 -55 -8 -58 -21 -37 -13 -39 -26 -9 -3 -13 -3 0H3V-13L23 -10 12 -40 20 -37 8 -59 15 -55 4 -74 10 -72Z" />
    </defs>
    <path fill={`url(#${id}haze)`} d="M0 0H1038V133H0Z" />
    <circle className="disc" cx="700" cy="51" r="51" fill={`url(#${id}moon)`} />
    <circle className="disc" cx="700" cy="51" r="18" fill={dark ? '#ffefbd' : '#f09f62'} />
    {dark && <g fill="#fff1ba">
      {Array.from({ length: 42 }, (_, i) =>
        <circle key={i} cx={17 + i * 107 % 1005} cy={14 + (i * 29 + i * i) % 55} r={i % 5 ? .85 : 1.6} />)}
    </g>}
    <path fill={dark ? '#415e52' : '#86a69a'} d="M0 70 156 54 212 67 293 56 465 83 547 60 631 78 758 58 797 63 943 43 1038 58V133H0Z" />
    <path fill={dark ? '#30514a' : '#6a9182'} d="M0 60 168 91 280 68 413 92 469 73 550 93 762 72 831 85 1038 56V133H0Z" />
    <g fill={dark ? '#254841' : '#537b69'}>
      {trees(122, 103, .28)}
      <path d="M0 78Q189 106 289 92T510 98Q681 109 827 92T1038 86V133H0Z" />
    </g>
    <g fill={dark ? '#193b35' : '#396251'}>
      {trees(61, 119, .57)}
      <path d="M0 96Q145 111 278 106T510 109Q630 121 793 104T1038 96V133H0Z" />
    </g>
    <g className="cutter">
      <path fill="#17312d" d="M777 111V78L794 64H826L842 80V112Z"/>
      <path fill="#b86d40" d="M777 108V78L794 67 810 79V110Z"/>
      <path fill="#102729" d="M770 81 793 60H828L848 81H808L794 67 773 84ZM820 61V53H827V63Z"/>
      <path fill="#ffd783" d="M786 85H802V97H786ZM816 86H823V96H816ZM829 86H835V96H829Z"/>
      <path stroke="#935435" strokeWidth="2" d="M794 85V97M786 91H802"/>
      <path stroke={dark ? '#bdc4a5' : '#fcfaf1'} strokeWidth="2.5" opacity=".55" strokeLinecap="round" fill="none" d="M824 51Q832 45 822 41T817 29"/>
    </g>
    <g fill={dark ? '#0d2624' : '#254833'}>
      <path d="M0 113Q130 96 214 118T442 117Q533 104 644 121Q709 112 798 105Q895 101 1038 109V133H0Z"/>
      {[[7,1.11],[41,.74],[83,.94],[127,.58],[158,.77],[206,.5],[299,.42],[667,.56],[717,.63],[741,.9],[871,.84],[900,.51],[938,.91],[979,.66],[1010,1.06],[1034,.77]].map(([x, scale]) =>
        <Plant key={x} id={id + 'fir'} x={x} y={129} scale={scale} />)}
    </g>
    <path d="M795 108Q837 114 792 120T802 133H833Q772 125 809 121T795 108" fill="#efb769" opacity=".73" />
  </Print>
}

export function BlueCoast({ dark }: Light) {
  const id = useId()
  return <Print>
    <defs>
      <linearGradient id={id + 'sea'} x2="0" y2="1">
        <stop stopColor={dark ? '#458ba2' : '#78cbd8'} />
        <stop offset="1" stopColor={dark ? '#154456' : '#18759b'} />
      </linearGradient>
      <path id={id + 'sail'} d="M0 -57V-7H-26Q-13 -31 0 -57ZM4 -48Q10 -35 26 -9H4Z" />
    </defs>
    <path d="M0 62 118 39 145 44 176 42Q225 58 345 63L362 66H0ZM715 66Q832 55 869 37L891 42 927 34 958 43 1038 14V68Z" fill={dark ? '#29566f' : '#9bc3d1'} />
    <path d="M0 74V54L136 57 212 71ZM730 73L902 54 956 58 1038 30V75Z" fill={dark ? '#19394e' : '#6c9cb8'}/>
    <path d="M0 64H1038V133H0Z" fill={`url(#${id}sea)`} />
    <path fill={dark ? '#327682' : '#57bcc0'} d="M0 96Q136 72 248 98T518 116Q666 93 709 105Q865 126 1038 80V133H0Z"/>
    <path d="M0 110Q153 75 266 105T552 129Q730 110 851 122L1038 97V133H0Z" fill={dark ? '#3a888f' : '#a2dcd2'} />
    <path d="M0 110Q151 80 266 110T552 131Q706 114 851 126L1038 103V133H0Z" fill={dark ? '#6da2ad' : '#fff3cf'}/>
    <g stroke={dark ? '#a3d3d5' : '#ffffff'} strokeLinecap="round" fill="none">
      <path d="M0 104Q121 82 195 94M217 98Q254 100 302 116M349 122Q392 132 478 127M898 115Q973 111 1038 95" strokeWidth="2.6" />
      <path d="M260 73H405M203 78H257M429 82H493M711 72H777M862 75H988M287 90H349M603 95H693M821 100H880M944 85H987M482 110H540M634 108H715" opacity=".61" strokeWidth="1.5"/>
    </g>
    <g fill={dark ? '#cbe7ec' : '#fffdf2'}>
      <g className="cutter">
        <use href={'#' + id + 'sail'} x="753" y="104" />
        <path d="M716 101H786L777 108H726Z" fill="#153e57"/>
        <path fill="#ed764e" d="M752 46V37L733 41Z"/>
        <path d="M721 110H831L740 113ZM757 115H807L778 117Z"/>
      </g>
      <g className="cutter">
        <use href={'#' + id + 'sail'} transform="translate(433 85) scale(.53)"/>
        <path d="M415 84H453L447 88H422Z" fill="#28516d"/>
        <path d="M421 90H479L445 92Z"/>
      </g>
    </g>
    <path fill={dark ? '#0e2d40' : '#28627b'} d="M0 55 56 61 90 76 124 78 144 92 182 95 199 105 93 107 40 118 0 123Z"/>
    <g className="landmark">
      <path fill={dark ? '#7394a2' : '#fff9e8'} d="M35 74V34H63V44H88V67H111V85H73V74Z"/>
      <path fill={dark ? '#496d82' : '#bddeec'} d="M54 36H65V75H54ZM86 44H96V71H86ZM104 67H116V86H104Z"/>
      <path fill={dark ? '#304a78' : '#16629d'} d="M34 35A11 11 0 0 1 56 35ZM65 45V41H89V45ZM93 67A7 7 0 0 1 107 67Z"/>
      <path fill={dark ? '#ffdb8c' : '#1d6088'} d="M41 42H46V53H41ZM73 52H80V66H73ZM94 73H99V83H94Z"/>
    </g>
    <path d="M0 72 73 82 93 95 154 96 163 101 74 104 0 117Z" fill="#19465f" />
    <path d="M553 28q8 -3 15 4q4 -7 14 -9M589 39q5 -3 10 1q3 -5 9 -6M217 25q6 -4 14 2q5 -5 12 -5" fill="none" stroke="currentColor" opacity=".7" strokeWidth="2"/>
  </Print>
}

export function Blossom({ dark }: Light) {
  const id = useId()
  return <Print>
    <defs>
      <g id={id + 'cherry'}>
        <path d="M-4 4Q0 -20 -8 -38L-34 -58 -11 -46 -15 -65 -1 -40Q9 -48 16 -71L10 -49 34 -63 12 -40Q1 -30 7 4Z" fill={dark ? '#4b3743' : '#77524d'}/>
        <path fill={dark ? '#974c69' : '#ed8e9c'} d="M-46 -61Q-54 -79 -31 -81Q-24 -97 -3 -90Q15 -105 29 -84Q54 -84 51 -66Q68 -50 47 -46Q44 -27 23 -40Q8 -27 0 -45Q-15 -33 -28 -45Q-59 -40 -46 -61Z"/>
        <path fill={dark ? '#cd7392' : '#ffbbc3'} d="M-52 -65Q-63 -81 -39 -87Q-35 -108 -10 -101Q9 -118 29 -98Q53 -101 48 -81Q67 -73 56 -60Q39 -50 26 -63Q16 -48 -4 -59Q-14 -45 -30 -58Q-46 -50 -52 -65Z"/>
        <path fill={dark ? '#f8afbd' : '#ffece0'} d="M-35 -92Q-37 -104 -18 -104Q-6 -118 10 -108Q29 -109 35 -96Q32 -86 16 -92Q5 -76 -7 -90Q-29 -80 -35 -92ZM17 -72q10 -13 17 -4q-4 8 -17 4ZM-36 -74q4 -9 12 -2q-4 8 -12 2Z"/>
        <path d="M-19 -61l7 -5 3 6 -7 4ZM3 -76l-7 1 1 5 8 -1ZM41 -63l-5 3 1 5 6 -3Z" fill="#ffebd8"/>
      </g>
      <path id={id + 'petal'} d="M-7 0Q-4 -6 7 -2L4 0 7 2Q-3 7 -7 0Z"/>
    </defs>
    <circle className="disc" cx="303" cy="70" r="28" fill={dark ? '#ffe7be' : '#ffdca6'} />
    <path d="M0 86Q162 41 350 73T688 71Q771 35 1038 79V133H0Z" fill={dark ? '#644555' : '#f5c9c3'} />
    <path d="M0 82Q106 54 211 88Q343 107 470 76Q588 51 786 87Q909 62 1038 61V133H0Z" fill={dark ? '#435b59' : '#b6c9a1'} />
    <path d="M0 92Q149 61 287 91T583 93Q747 64 879 88L1038 74V133H0Z" fill={dark ? '#40534d' : '#99b38a'}/>
    {[[15,91,.75],[78,87,.49],[114,88,.61],[258,97,.4],[314,97,.31],[652,86,.33],[682,84,.42],[726,84,.32],[878,86,.54],[1013,80,.67]].map(([x,y,s]) =>
      <Plant key={x} id={id + 'cherry'} x={x} y={y} scale={s} />)}
    <path d="M0 87Q179 120 390 99T732 105Q856 114 1038 75V133H0Z" fill={dark ? '#223d3b' : '#708f72'} />
    <path d="M643 88Q552 95 649 103T661 133H754Q791 112 682 104T651 88Z" fill={dark ? '#c7938e' : '#ffdfbb'} />
    <Plant id={id + 'cherry'} x={190} y={109} scale={.84} />
    <Plant id={id + 'cherry'} x={66} y={121} scale={1.05} />
    <Plant id={id + 'cherry'} x={933} y={116} scale={1.03} />
    <Plant id={id + 'cherry'} x={1023} y={101} scale={.8} />
    <g className="cutter">
      <path d="M798 88H804V126H798Z" fill="#624d47" />
      <path fill="#bc4657" d="M784 94V76A10 10 0 0 1 794 66H813Q823 66 823 77V94Z" />
      <path fill="#ec6c68" d="M807 94V76Q807 66 815 66H794Q783 66 783 77V94Z" />
      <path d="M788 74H802V77H788Z" fill="#733338"/>
      <path d="M789 76H801V85H789Z" fill="#fff6da"/><path d="M789 77L795 81 801 77" fill="none" stroke="#c98c79"/>
    </g>
    <path fill={dark ? '#4c6050' : '#87a175'} d="M0 113Q140 100 212 123Q294 101 417 133H0ZM720 133Q759 114 842 119Q964 100 1038 108V133Z"/>
    <g fill={dark ? '#ef92b1' : '#ed8598'}>
      {[[157,25,31],[272,33,-18],[348,50,-39],[411,37,66],[589,42,-18],[746,36,23],[789,50,-25],[837,18,37],[861,70,-50],[978,64,34]].map(([x,y,r]) =>
        <use key={x} href={'#' + id + 'petal'} transform={`translate(${x} ${y}) rotate(${r}) scale(.81)`} />)}
    </g>
    {Array.from({length:44},(_,i)=>
      <use key={i} href={'#' + id + 'petal'} fill={i % 3 ? '#ffc5c6' : '#fff0dd'}
        transform={`translate(${16 + i * 173 % 1007} ${113 + 17 * Math.sin(i * 37) ** 2}) rotate(${i * 37}) scale(.52)`} />)}
  </Print>
}

export function Wisteria({ dark }: Light) {
  const id = useId()
  return <Print>
    <defs>
      <g id={id + 'cluster'}>
        <path stroke="#716092" strokeWidth="1.6" d="M0 0Q-4 30 2 70" fill="none"/>
        <path fill={dark ? '#8365b0' : '#8a66af'} d="M0 14Q-14 0 -16 18Q-11 26 0 19Q14 28 15 12Q8 6 0 14ZM0 31Q-14 20 -13 37Q-7 42 0 35Q11 46 13 30Q6 25 0 31Z" />
        <path fill={dark ? '#ae85da' : '#ae8ed1'} d="M-1 4Q-7 -3 -17 6Q-15 17 -1 10Q12 14 17 3Q10 -4 -1 4ZM0 23Q-17 13 -17 25Q-12 34 0 27Q13 36 15 23Q11 17 0 23ZM0 46Q-11 34 -11 49Q-6 54 0 49Q11 57 10 43Q7 39 0 46Z"/>
        <path fill={dark ? '#d9b0ff' : '#dcc3ef'} d="M-2 12Q-14 15 -5 22Q7 22 7 13ZM0 35Q-10 33 -6 41Q3 46 6 37ZM0 56Q-12 47 -8 58Q-6 64 0 61Q14 62 7 53ZM1 64Q-4 72 3 76Q11 70 1 64Z" />
        <path fill="#fbede2" d="M0 9l-4 4 6 2 2 -4ZM-4 32l4 4 4 -5ZM-1 51l3 4 3 -6Z"/>
      </g>
      <g id={id + 'trail'}>
        <path stroke={dark ? '#8473a8' : '#75608c'} strokeWidth="3" fill="none" d="M-5 15Q60 36 136 21T282 55Q305 65 330 52M109 25Q178 39 230 18" />
        {[[10,19,.84],[41,23,1.13],[69,26,.83],[92,25,1.18],[119,27,.55],[140,23,.91],[165,20,.74],[190,23,.53],[222,29,.76],[245,36,.54],[268,49,.65],[290,56,.4],[315,56,.29]].map(([x,y,s]) =>
          <use key={x} href={'#' + id + 'cluster'} transform={`translate(${x} ${y}) rotate(${x % 13 - 7}) scale(${s})`}/>)}
        <path fill={dark ? '#63998b' : '#759a85'} d="M0 17Q23 -10 46 16Q23 29 0 17ZM21 23Q59 10 70 32Q46 39 21 23ZM75 25Q84 1 116 10Q109 25 75 25ZM123 26Q151 -1 173 10Q160 25 123 26ZM191 24Q221 -1 247 13Q228 30 191 24ZM253 40Q267 19 292 30Q279 44 253 40ZM293 58Q315 42 342 49Q320 67 293 58Z"/>
      </g>
    </defs>
    <path d="M0 94Q102 69 256 105Q334 78 456 99T715 97Q800 63 1038 88V133H0Z" fill={dark ? '#55476c' : '#e5d6ee'}/>
    <path d="M0 110Q175 83 319 112T609 100Q768 67 1038 104V133H0Z" fill={dark ? '#4c5d68' : '#bccfc8'}/>
    <g fill={dark ? '#262b43' : '#858ba4'}>
      {[[314,19],[372,32],[585,24],[620,41],[800,27],[837,55]].map(([x,h]) =>
        <ellipse key={x} cx={x} cy={119 - h/2} rx={h/5} ry={h/2} />)}
      <path d="M0 117Q88 75 256 117Q314 93 436 121L649 114Q771 98 901 104L1038 77V133H0Z"/>
    </g>
    <g className="cutter" fill="none" stroke={dark ? '#dbc9da' : '#826998'} strokeWidth="5">
      <path d="M662 118V82a34 34 0 0 1 68 0V118M671 118V82a25 25 0 0 1 50 0V118M657 83H675M717 83H735"/>
      <path strokeWidth="3" d="M663 103H673M719 103H731M664 67l11 4M716 71l10 -5M696 48V57"/>
    </g>
    <path fill={dark ? '#3c3658' : '#a299bc'} d="M0 113Q170 102 241 124Q356 109 456 127T667 109Q807 138 1038 94V133H0Z"/>
    <path fill={dark ? '#b699b1' : '#f6e1d7'} d="M692 113Q718 117 683 121T652 133H698Q674 127 708 122T700 113Z"/>
    <use href={'#' + id + 'trail'}/>
    <use href={'#' + id + 'trail'} transform="translate(1038 -2) scale(-.86 .96)"/>
    {Array.from({length:26},(_,i)=>
      <ellipse key={i} cx={17 + (i*43) % 997} cy={121 + (i*67) % 12} rx={3.6} ry={1.7}
        fill={i % 2 ? '#f3d1ed' : '#dac3ff'} />)}
  </Print>
}
