import { Landscape, Bough, type FocusScene } from './FocusArt'
import './focus-art.css'

type Props = { scene: FocusScene; dark: boolean; progress: number; paused: boolean }

export default function Seascape({ scene, dark, progress, paused }: Props) {
  return (
    <>
      <Bough scene={scene} dark={dark} />
      <svg
        className={paused ? 'horizon still' : 'horizon'}
        aria-hidden="true"
        focusable="false"
        viewBox="0 0 1000 375"
        preserveAspectRatio="none"
        fill="none"
      >
        {scene === 'paper' ? <Lighthouse progress={progress} /> : <Landscape scene={scene} dark={dark} />}
        <Voyage progress={progress} />
      </svg>
    </>
  )
}

function Voyage({ progress }: { progress: number }) {
  return (
    <g className="voyage">
      <path
        d="M111 284H866"
        stroke="var(--route, #eff8ed)"
        strokeWidth="2"
        strokeLinecap="round"
        strokeDasharray="2 9"
        opacity=".74"
      />
      <path
        id="fs-voyage"
        d="M111 284H866"
        stroke="var(--wake, #f6dc93)"
        strokeWidth="2.5"
        strokeDasharray={`${progress * 755} 756`}
        strokeLinecap="round"
      />
      <circle cx="111" cy="284" r="4" fill="var(--wake, #f6dc93)" />
      <circle cx="866" cy="284" r="6" stroke="var(--finish, #fff5cb)" strokeWidth="2.6" />
      <g id="fs-boat" transform={`translate(${111 + progress * 755} 284)`}>
        <g className="vessel">
          <path d="M-35 10 7 6 32 7 9 11l-26 2 33 6-28 1-6 6-7-9 5-3Z" fill="#fbdfba" opacity=".24" />
          <g className="sail">
            <path d="M-31-6 34-8 23 2-20 3Z" fill="var(--hull, #142f47)" />
            <path d="M-31-8 35-10 34-6-29-4Z" fill="var(--flag, #dc5538)" />
            <path d="M-4-7v-65m-27 63 26-54 36 53" stroke="#254259" strokeWidth="1.7" />
            <path d="M-8-60Q-26-30-27-14l20 1Zm7 2Q24-33 27-16l-28 3Z" fill="var(--canvas, #fff9db)" />
            <path d="M-1-22 3-48 22-19Z" fill="var(--fold, #ead4b0)" />
            <path d="M-4-73v10l-20-5Z" fill="var(--flag, #d4472d)" />
            <path d="m-52 2 30-2 13 4L26 0l11 1-10 3-58 1Z" fill="#fef8d9" />
          </g>
        </g>
      </g>
    </g>
  )
}

function Lighthouse({ progress }: { progress: number }) {
  return (
    <>
      <defs>
        <linearGradient id="fs-water" x1="0" x2="0" y1="0" y2="1">
          <stop stopColor="#71b6b5" />
          <stop offset=".19" stopColor="#3d959e" />
          <stop offset=".59" stopColor="#216986" />
          <stop offset="1" stopColor="#10374e" />
        </linearGradient>
        <linearGradient id="fs-twilight" x1="0" x2="0" y1="0" y2="1">
          <stop stopColor="#ffbe91" />
          <stop offset=".38" stopColor="#a59598" />
          <stop offset="1" stopColor="#10374e" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="fs-light">
          <stop stopColor="#fff9bf" stopOpacity="0" />
          <stop offset="1" stopColor="#fff9bf" />
        </linearGradient>
        <radialGradient id="fs-glow">
          <stop stopColor="#fff6af" />
          <stop offset="1" stopColor="#fff4b1" stopOpacity="0" />
        </radialGradient>
        <g id="fs-pine">
          <path d="M-2 2 0-48 3 1" fill="#233d43" />
          <path d="m-4-6-4-11 3-18 6-26 3 13 4 18 1 15-5 12Z" fill="#245453" />
          <path d="m0-54-4 20-3 16 4 9 2-1-1-19Z" fill="#66835f" />
        </g>
        <g id="fs-house">
          <path d="M-2 0v-26l17-17 19 17V0" fill="#fff0c7" />
          <path d="M34 0v-26h33V0" fill="#c5bca4" />
          <path d="m-6-25 20-21h37l20 21H33L15-42-2-25Z" fill="#c6492c" />
          <path d="M12 0v-17h8V0m24-11v-8h6v8m7 0v-8h6v8M13-24v-6h5v6" fill="#214152" />
        </g>
        <path id="fs-gull" d="M-16-5Q-6-5 0 2 4-6 16-8 5-4 0 6-5 0-16-5Z" fill="#264d64" />
      </defs>
      <g id="fs-day-star" transform={`translate(${224 + progress * 65} ${111 + progress * 90})`}>
        <g className="round">
          <circle r="115" fill="url(#fs-glow)" opacity=".7" />
          <circle r="52" fill="#ffca68" />
          <circle r="52" fill="#f7734b" className="late" />
          <circle cx="-3" cy="-1" r="50" fill="#fff2a2" opacity=".21" />
        </g>
      </g>
      <g fill="#fffbed" opacity=".78">
        <path d="M-10 67h227l-58-5q-6-8-28-8-7-11-18-10c-3-7-13-12-28-9Q61 9 24 29L-10 14Z" />
        <path d="m132 76 119 1 34 3-158 1-58-2ZM4 108h44l36 3H0ZM441 129l66-5q17-13 39-9 22-22 44-7 24-6 34 12l38 6 72 3Z" />
        <path d="m641 137 154 2-40-5h-98Zm-245 4 104-2 11 3H393ZM844 36q27-3 33-12 14-13 26-8 16-18 44-8 17-11 41 2h22v31H804Z" />
        <path d="M678 56h97l12 3H675Zm97-8h230v4H811ZM286 155l81-4 41 5H263Z" />
      </g>
      <use href="#fs-gull" transform="translate(276 43) rotate(-11) scale(.85)" />
      <use href="#fs-gull" transform="translate(325 24) rotate(9) scale(.58)" />
      <use href="#fs-gull" transform="translate(324 65) rotate(11) scale(.45)" />
      <path
        d="M0 201v-92l65 19 18 14 32-6 29 10 40 6 30 14 28 2 25 12 35 2 6 9 48 4 42 10Zm342 3 53-9 10-5 17 1 23-6 16 3 19 6 32-6 34-19 25-1 34-15 21-2 37-19 34 16 56 19 246 19v24Z"
        fill="#99b4b4"
      />
      <path
        d="m0 133 50 5 28 14 30 3 18 17 31 4 18 9 59 13 20 11H0Zm450 75 92-10 78-24 17 1 34-9 47-16 57 23 55 6 170-21v53Z"
        fill="#56869a"
      />
      <path d="M0 154q44 2 75 25l36 6 8 6 17 2 49 14H0Z" fill="#2a667a" />
      <path d="M0 204h1000v172H0Z" fill="url(#fs-water)" />
      <path d="M0 204h1000v111H0Z" fill="url(#fs-twilight)" className="late" opacity=".8" />
      <path d="M0 204h622" stroke="#fff7d1" strokeOpacity=".65" strokeWidth="2" />
      <g id="fs-reflect" transform={`translate(${224 + progress * 65} 0)`} fill="#ffeaab">
        <path
          d="m-56 205 122 1-38 4h-57Zm14 8h78l13 2-86 1Zm10 7h53l-13 3h-70Zm-27 11 48-3 54 2-11 2Zm36 7 38-1 11 2-54 2Z"
          opacity=".94"
        />
        <g className="swell">
          <path
            d="m-64 250 62-4 72 2-36 3-51-1Zm41 9 66-2-8 3h-57Zm-8 11 16-4 25 1 10 2-15 1Zm-37 7 22-3 32 4-19 1Zm103 3 43-3 8 2-20 3Z"
            opacity=".75"
          />
          <path
            d="m-45 300 20-4h42l24 4-30-2-12 3Zm116 10 23-4 10 3-19 2Zm-143 7 19-4 49 2-6 2Zm9 21 12-3 21 1-7 3Z"
            opacity=".55"
          />
        </g>
      </g>
      <path
        d="M0 207h155l24 2-74 2-36-2H0Zm0 11 41-3 70 5-53-1-58 5Zm1000-9-257-8-184 10 34 3-52 4 80-1-3 4 154 9 123 19 76 22h29Z"
        fill="#285672"
        opacity=".44"
      />
      <g strokeLinecap="round" stroke="#f7efd6">
        <path
          d="m306 211 72 1m17-1h8m79 4h54m-122 6h47m-86 3h48m97 2h67m-277 8 39 1m-237-8h25m-42 0h7m586 14h81m5 0h14m72 16h36M20 232l49 1"
          opacity=".8"
          strokeWidth="1.6"
        />
        <path
          className="swell"
          d="M40 255h68m335-1h110m-211-10h54m232 4h29m103 26h32m-451 5h40m403 25h56m-287 14h23m106-12h35M32 327h78m169 4h20m14-36h54m221-33h53m291 39h46m-660 43h35m44-1h27m133-7h135"
          opacity=".5"
          strokeWidth="2.25"
        />
      </g>
      <g>
        <path className="late beam" d="M795 71 382 10v118L795 78Z" fill="url(#fs-light)" />
        <use href="#fs-pine" transform="translate(968 149) scale(1.3)" />
        <use href="#fs-pine" transform="translate(948 156) scale(1.08)" />
        <use href="#fs-pine" transform="translate(931 161) scale(.71)" />
        <use href="#fs-pine" transform="translate(742 157) scale(.77)" />
        <use href="#fs-pine" transform="translate(726 159) scale(.48)" />
        <path d="M769 152 782 86h25l13 69Z" fill="#fff6dd" />
        <path d="M798 85h9l13 69h-15Z" fill="#bec7b7" />
        <path d="m776 112 4-17h29l3 17Zm-5 30 3-15h41l3 15Z" fill="#d64c31" />
        <path d="m798 95 11 0 3 17h-12Zm4 32h13l3 15h-15Z" fill="#a0412f" />
        <path d="M775 83h39l-5 7h-29Zm8-1V67h23v15Zm-4-15 15-13 15 13Z" fill="#1a3944" />
        <path d="M777 83v-6h35v6m-32-6v6m29-6v6m-15-28V47" stroke="#233a3d" strokeWidth="2" />
        <path d="M785 69h12v10h-12Zm15 0h4v10h-4Z" fill="#ffcb64" />
        <circle cx="790" cy="74" r="40" fill="url(#fs-glow)" className="late" />
        <path d="M788 123v-8h5v8Zm-1 32v-10h7v10Z" fill="#1e444d" />
        <use href="#fs-house" transform="translate(817 153) scale(.67)" />
        <use href="#fs-pine" transform="translate(871 159) scale(.69)" />
        <use href="#fs-house" transform="translate(884 160) scale(.43)" />
        <path
          d="m557 209 30-19 40-2 45-20 71-11 37-9 60 7 50-5 38 9 28-9 48-11v106l-91-12-42-18-119-27-99 20Z"
          fill="#687e48"
        />
        <path
          d="m565 207 28-20 38-2 40-18 73-13 25-6 21 2-89 20-31 12-29 4-29 14Zm140-27 27-10 69-12 29 1-61 10-33 17Z"
          fill="#b6bb65"
        />
        <path
          d="m602 210 52-21 47-9 12 1-41 16-20 12Zm66 0 53-20 15-11 38-5 43-19 19 1-46 21-15 32Z"
          fill="#466444"
        />
        <path
          d="m528 213 25-3 19-10 13-1 35 6 22-2 9-12 37-3 44-9 29 8 31-17 24 1 20-12 44 9 26-4 35 10 59-18v110l-51-16-23-12-37-7-64-2-56-13-63 1-9-4Z"
          fill="#183f4a"
        />
        <path
          d="m606 207 24-13 32-5 37 1 11-8 58-8-19 7-23 19-44 6-1-7-26 7Zm141-8 16-18 26-10 27-6 32-9 47 7-35 7-13 13-33 11-23 15-58 1Zm105 22 35-48 23-12 35 6-31 42Z"
          fill="#a07854"
        />
        <path
          d="m600 207 42-13 20-4-12 6-12 9Zm94-6 29-21 43-7-34 11-15 10Zm61-10 36-21 47-13-41 18-28 18-21 11Zm101-13 17-12 26-6 29 2-31 5-25 19-7 16-28 7Z"
          fill="#edc183"
        />
        <path
          d="m708 217 36-17 25-7 14-10-11 18 37-9 15-15-1 16-12 19 20 4 14-13 27-7-19 14-8 13 52-2 16-26 18-6 22-26 47-4v113l-41-21-54-11-34-10-66-2-20-11Z"
          fill="#22515a"
        />
        <path
          d="m845 223 12-9 13 1 6-6 28 0 15 13 35-2 46-30v72l-53-8-33-20Zm-200-10 10-8 18-2 17 12Z"
          fill="#163845"
        />
        <path
          d="M510 214h94l36-2 97 5-49 2h-94Zm167 8 87-3 31 3-21 3Zm89 4 62 1 45 6-69-2Zm62 11 82-3 39 9 33 12-53-11-36-5Z"
          fill="#f7f0cf"
        />
      </g>
      <g fill="#a9e1dd" opacity=".25" className="swell">
        <path d="m0 242 37 3 30-1 58 3-87 2-38-2Zm390 37 77-2 82 2-91 2Zm304 52 88-5 56 2 122 5-105 2-55-5Zm-627 8 53-5 68 3 46-1-75 4-34-2Zm472-101 38-2 62 2-49 2Zm-129 63 106-2 36 4-46-2Zm492-9 68-3 30 5Z" />
      </g>
    </>
  )
}
