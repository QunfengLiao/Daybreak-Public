// Artboard units are 480 × 400. Use one stable seed for each print.
export function studio(id) {
  let seed = 14329 + id * 281
  const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296,
    rn = (a, b) => Math.round(a + rnd() * (b - a)),
    one = (L) => L[Math.floor(rnd() * L.length)],
    n = (l, f) => Array.from({ length: l }, (_, k) => f(k)).join(''),
    tau = Math.PI * 2
  const rect = (x, y, w, h, c, r = 0, o = 1) =>
      '<rect x="' +
      x +
      '" y="' +
      y +
      '" width="' +
      w +
      '" height="' +
      h +
      '" fill="' +
      c +
      '" rx="' +
      r +
      '" opacity="' +
      o +
      '"/>',
    dot = (x, y, r, c, o = 1) =>
      '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + c + '" opacity="' + o + '"/>',
    oval = (x, y, w, h, c, o = 1) =>
      '<ellipse cx="' + x + '" cy="' + y + '" rx="' + w + '" ry="' + h + '" fill="' + c + '" opacity="' + o + '"/>',
    path = (d, c, o = 1) => '<path d="' + d + '" fill="' + c + '" opacity="' + o + '"/>',
    line = (d, c, w = 1, o = 1) =>
      '<path d="' +
      d +
      '" fill="none" stroke="' +
      c +
      '" stroke-width="' +
      w +
      '" stroke-linejoin="round" stroke-linecap="round" opacity="' +
      o +
      '"/>',
    g = (x, y, m, s, ang = 0) =>
      '<g transform="translate(' + x + ' ' + y + ') rotate(' + ang + ') scale(' + m + ')">' + s + '</g>',
    txt = (x, y, sz, s, c, bold = 700, sp = 2) =>
      '<text x="' +
      x +
      '" y="' +
      y +
      '" text-anchor="middle" font-family="Georgia,serif" letter-spacing="' +
      sp +
      '" font-weight="' +
      bold +
      '" font-size="' +
      sz +
      '" fill="' +
      c +
      '">' +
      s +
      '</text>',
    grad = (name, a, b, h = 400, y = 0) =>
      '<defs><linearGradient gradientUnits="userSpaceOnUse" id="' +
      name +
      id +
      '" x1="0" x2="0" y1="' +
      y +
      '" y2="' +
      (y + h) +
      '"><stop stop-color="' +
      a +
      '"/><stop offset="1" stop-color="' +
      b +
      '"/></linearGradient></defs>',
    url = (k) => 'url(#' + k + id + ')',
    sky = (a, b, h = 400) => grad('sk', a, b, h) + rect(0, 0, 480, 400, url('sk')),
    cloud = (x, y, m, c = '#fff1cc') =>
      g(
        x,
        y,
        m,
        path('M0 0Q9 -6 22 -5Q30 -16 44 -13Q63 -28 79 -16Q91 -16 99 -7Q123 -6 133 0Z', c, 0.85) + rect(22, 3, 62, 1, c),
      ),
    bird = (x, y, m, c) => g(x, y, m, line('M-14 -5Q-6 -5 0 1Q3 -6 14 -8', c, 2.7)),
    star = (x, y, m, c) => g(x, y, m, path('M0 -12Q1 -2 8 0Q1 2 0 12Q-1 2 -8 0Q-1 -2 0 -12', c)),
    leaves = (x, y, s, colors, count = 55) =>
      g(
        x,
        y,
        s,
        n(count, (k) => {
          let a = rnd() * tau,
            l = Math.sqrt(rnd()) * 52
          return g(
            +(Math.cos(a) * l).toFixed(1),
            +(Math.sin(a) * l * 0.75).toFixed(1),
            1,
            oval(0, 0, rn(5, 14), rn(4, 9), one(colors)),
            rn(-40, 40),
          )
        }),
      ),
    plant = (x, y, s, cs) =>
      g(
        x,
        y,
        s,
        n(11, () => {
          let angle = rn(-68, 66),
            len = rn(22, 58)
          return g(0, 0, 1, path('M0 0 Q-14 -' + len * 0.73 + ' 0 -' + len + 'Q12 -' + len * 0.55 + ' 0 0', one(cs)), angle)
        }),
      ),
    cat = (x, y, s, c = '#313737', ear = '#e59c82', back = false) =>
      g(
        x,
        y,
        s,
        line('M6 -6C28 3 42 3 39 -14Q35 -22 32 -11', c, 7) +
          path(
            'M-14 0Q-18 -8 -12 -24L-7 -36Q-19 -38 -15 -57L-5 -51Q0 -53 5 -51L14 -59L14 -45Q17 -37 8 -33L13 -22Q24 -2 12 0Z',
            c,
          ) +
          (back
            ? ''
            : path('M-12 -53L-8 -50L-12 -48ZM8 -50L12 -54V-48Z', ear) +
              dot(-7, -43, 1.4, '#f9d38d') +
              dot(5, -43, 1.4, '#f9d38d') +
              path('M-3 -40h4l-2 2Z', ear) +
              line('M-11 -39l-11 -2M-10 -37l-10 2M8 -39l12 -2M7 -37l10 2', c, 0.9)),
      ),
    lamp = (x, y, s, c, l) =>
      g(
        x,
        y,
        s,
        rect(-2, 0, 4, 119, c) +
          rect(-5, 103, 10, 18, c, 2) +
          rect(-9, 117, 18, 5, c, 1) +
          path('M-13 -26H13L8 0H-8Z', c) +
          path('M-9 -22H9L6 -4H-6Z', l) +
          path('M-17 -26L0 -38L17 -26Z', c) +
          rect(-1, -41, 2, 42, c),
      ),
    k = '#183e42',
    milk = '#fff1c9',
    gold = '#efb052'

  const pine = (x, y, s, c = '#214947', shade = '#173a39') =>
    g(
      x,
      y,
      s,
      rect(-3, -57, 6, 57, shade) +
        path('M0 -117L-17 -76H-9L-26 -43H-15L-34 -11H34L15 -43H26L9 -76H17Z', c) +
        path('M0 -117V-11H34L15 -43H26L9 -76H17Z', shade, 0.62),
    )
  const firs = (x, y, w, amount, scale, colors) =>
    n(amount, (i) => pine(x + (i * w) / amount, y + rn(-9, 8), (scale * rn(63, 120)) / 100, one(colors), colors[0]))
  const water = (y, a, b, flash = milk, shine = 0) =>
    grad('water', a, b, 400 - y, y) +
    rect(0, y, 480, 400 - y, url('water')) +
    n(130, () => {
      const d = rn(y, 400)
      return rect(rn(-20, 471), d, rn(7, 64), rn(1, 3), one([a, b, flash]), 1, rn(9, 54) / 100)
    }) +
    (shine
      ? n(39, (i) => rect(shine - rn(3, 26) - i / 2, y + i * 3.3, rn(4, 47) + i * 0.7, 2.6, flash, 1, rn(43, 92) / 100))
      : '')
  const constellations = (amt = 130) =>
    n(amt, () => dot(rn(0, 480), rn(0, 299), rn(4, 18) / 10, milk, rn(35, 100) / 100)) +
    n(12, () => star(rn(0, 480), rn(0, 240), rn(3, 10) / 10, '#fff0b5'))
  const flock = (x, y, scale = 1, c = k) =>
    g(x, y, scale, bird(0, 0, 0.88, c) + bird(40, 18, 1.21, c) + bird(84, -4, 0.55, c) + bird(102, 7, 0.43, c))
  const hills = (y, a, b) =>
    g(
      0,
      y,
      1,
      path('M0 1Q108 -74 201 -29T391 -28Q423 -48 480 -60V120H0Z', a) +
        path('M0 -48Q90 -42 171 11T315 32Q425 -27 480 -15V120H0Z', b),
    )
  const sail = (x, y, s, canv = milk, hull = k) =>
    g(
      x,
      y,
      s,
      oval(0, 1, 51, 2.5, hull, 0.45) +
        path('M-44 -12H43L28 -1H-30Z', hull) +
        rect(-4, -107, 2.5, 99, hull) +
        path('M-6 -102L-46 -17H-6Z', canv) +
        path('M2 -92Q28 -61 36 -16L1 -19Z', canv, 0.97) +
        path('M-3 -102L17 -98L-3 -94Z', '#ee6044') +
        line('M-42 3H22M-18 8H37M-25 14H12', canv, 2, 0.64),
    )
  const cottage = (x, y, s, wall = milk, roof = '#bf5331', glass = k) =>
    g(
      x,
      y,
      s,
      rect(-45, -56, 95, 56, wall) +
        rect(11, -56, 39, 56, '#613e37', 0, 0.21) +
        rect(26, -88, 10, 34, wall) +
        path('M-51 -56L-18 -88H24L56 -56Z', roof) +
        path('M-45 -56L-18 -82L11 -56Z', wall) +
        line('M-51 -55L-18 -86L14 -55', roof, 5) +
        rect(-26, -30, 15, 30, glass) +
        dot(-18, -52, 5.5, glass) +
        n(2, (i) => rect(17 + i * 17, -34, 10, 14, glass)) +
        rect(-45, -5, 95, 5, roof, 0, 0.46),
    )
  const red = '#de5741',
    forest = ['#214440', '#38634e', '#78a35f', '#b1b55a'],
    salmon = '#ef9775',
    sand = '#ffd593',
    ivory = '#fff3d6'
  const bouquet = (x, y, s, colors = [red, milk, gold, '#df8051'], foliage = forest) =>
    g(
      x,
      y,
      s,
      plant(0, 0, 1.2, foliage) +
        n(21, () => {
          const u = rn(-37, 37),
            v = rn(-54, -9)
          return dot(u, v, rn(3, 7), one(colors)) + dot(u + 1, v - 1, 1.75, milk, 0.8)
        }),
    )
  const daisy = (x, y, s, c = milk) => g(x, y, s, n(8, (i) => g(0, 0, 1, oval(0, -8, 3, 6, c), i * 45)) + dot(0, 0, 4, gold))
  const flagLine = (x, y, s, colors) =>
    g(
      x,
      y,
      s,
      line('M0 0Q147 93 300 -4', k, 1.7) +
        n(10, (i) => {
          let t = (i + 0.5) / 10
          return g(
            300 * t,
            186 * t * (1 - t) - 4 * t * t,
            1,
            path('M-10 0L0 25L11 0Z', colors[i % colors.length]),
            31 - 62 * t,
          )
        }),
    )
  const moon = (x, y, r, c) => dot(x, y, r, milk) + dot(x + r * 0.44, y - r * 0.34, r * 0.9, c)
  const lampGlow = (x, y, s, c = milk) =>
    g(x, y, s, dot(0, 0, 32, c, 0.09) + dot(0, 0, 22, c, 0.2) + dot(0, 0, 12, c, 0.18) + dot(0, 0, 6, c))
  const cup = (x, y, s, c = milk) =>
    g(
      x,
      y,
      s,
      oval(8, 1, 64, 10, k, 0.25) +
        oval(0, 0, 58, 8, c) +
        rect(-9, -9, 18, 8, c) +
        line('M22 -41C63 -58 61 -14 28 -18', c, 8) +
        path('M-37 -48Q-37 -3 0 -3Q37 -3 37 -48Z', c) +
        oval(0, -48, 37, 9, c) +
        oval(0, -47, 32, 6, '#81432c') +
        oval(0, -46, 26, 4, '#b96738') +
        line('M-13 -68C-31 -84 2 -86 -12 -105M6 -61C-10 -77 21 -84 10 -98', milk, 3, 0.67),
    )
  const volume = (x, y, s, c, h = 122, w = 22, a = 0) =>
    g(
      x,
      y,
      s,
      rect(0, -h, w, h, c, 2) +
        rect(2, -h + 8, w - 4, 2, gold) +
        rect(2, -9, w - 4, 2, gold) +
        rect(4, -h + 24, w - 8, 32, milk, 1, 0.71) +
        line('M4 -3V-' + (h - 3), '#502e29', 1.5, 0.4),
      a,
    )
  const stack = (x, y, s, cs) =>
    g(
      x,
      y,
      s,
      cs
        .map((c, i) =>
          g(
            i % 2 ? 5 : -5,
            -i * 21,
            1,
            rect(-75, -19, 151, 19, c, 6) + rect(-66, -16, 142, 13, '#ffe7b5', 4) + line('M-55 -10H70', '#bf895c', 1.3),
          ),
        )
        .join(''),
    )
  const book = (x, y, s, a = 0) =>
    g(
      x,
      y,
      s,
      path('M-124 3H124L146 87Q40 73 0 88Q-45 72 -146 87Z', red) +
        path('M-111 0Q-41 -12 0 6Q46 -13 111 0L136 80Q39 66 0 83Q-56 67 -136 80Z', ivory) +
        line('M0 7V81', '#dbb78b', 3) +
        n(8, (i) =>
          line(
            'M' + (-97 - i * 2) + ' ' + (7 + i * 8) + 'q47 -4 83 4M13 ' + (11 + i * 8) + 'q39 -9 ' + (79 + i * 2) + ' -4',
            '#b28868',
            2,
            0.57,
          ),
        ) +
        path('M34 57l12 -1 8 48 -8 -6 -6 8Z', red),
      a,
    )
  const table = (y, base, shade) =>
    rect(0, y, 480, 400 - y, base) +
    n(15, (i) => rect(rn(-45, 453), rn(y + 6, 396), rn(20, 95), 2, shade, 1, 0.38)) +
    line('M0 ' + (y + 48) + 'H480M0 ' + (y + 103) + 'H480', shade, 1.5)
  const pot = (x, y, s, c, flower = false) =>
    g(
      x,
      y,
      s,
      oval(-5, 3, 41, 8, k, 0.2) +
        (flower ? bouquet(0, -37, 1.34) : plant(0, -31, 1.54, forest)) +
        path('M-33 -44H33L25 0H-25Z', c) +
        rect(-37, -48, 74, 9, c, 2) +
        rect(-31, -39, 62, 4, k, 0, 0.17) +
        path('M-28 -35H-15L-11 -4H-23Z', milk, 0.26),
    )
  const curtain = (x, y, s, c) =>
    g(
      x,
      y,
      s,
      path('M0 0V320L64 315Q61 254 37 193Q80 115 88 0Z', c) +
        line('M14 0Q35 124 29 195Q46 251 47 315M55 0Q60 92 33 182M16 217L23 315', milk, 7, 0.22) +
        rect(0, 188, 44, 12, gold, 3),
    )
  const planet = (x, y, s, c, a = 0, ring = true) =>
    g(
      x,
      y,
      s,
      (ring ? line('M-107 0A107 20 0 0 1 107 0', sand, 8) : '') +
        dot(0, 0, 61, c) +
        path('M-51 -32Q-31 -71 24 -56Q-22 -56 -51 -32Z', milk, 0.55) +
        path('M-41 45Q41 53 51 -33Q87 28 16 59Q-20 67 -41 45Z', k, 0.2) +
        dot(-25, -18, 8, '#63415e', 0.24) +
        dot(-5, 25, 14, '#744765', 0.2) +
        dot(19, -38, 6, inkNight, 0.16) +
        (ring ? line('M-107 0A107 20 0 0 0 107 0', sand, 9) : ''),
      a,
    )
  const inkNight = '#171939',
    night = (top = '#171837', bottom = '#615782') => sky(top, bottom) + constellations(148)
  const comet = (x, y, s, c = ivory) => g(x, y, s, path('M0 0L119 -52L4 4Z', c, 0.7) + star(0, 3, 0.84, c))
  const yarn = (x, y, s, c) =>
    g(
      x,
      y,
      s,
      dot(0, 0, 28, c) +
        n(6, (i) => line('M' + (-22 + i * 6) + ' -15q15 -1 30 37', milk, 1.5, 0.52)) +
        line('M-20 16Q-14 -7 16 -21M-14 21Q-2 0 21 -12', milk, 2, 0.81),
    )
  const whisker = (x, y, s, turn = 0) =>
    g(
      x,
      y,
      s,
      path(
        'M-17 -4C-29 -21 -12 -34 -13 -45L-23 -57L-20 -81L-6 -73L8 -74L21 -82L20 -53L13 -43C12 -24 32 -3 13 0H-16Z',
        inkNight,
      ) +
        line('M7 -5Q54 9 53 -11Q51 -23 45 -11', inkNight, 7) +
        dot(-10, -58, 5, ivory) +
        dot(9, -58, 5, ivory) +
        dot(-9, -60, 2.9, inkNight) +
        dot(10, -60, 2.9, inkNight) +
        path('M-3 -52H3L0 -49Z', salmon) +
        line('M-13 -42Q0 -37 14 -43', red, 5) +
        path('M8 -42Q21 -47 32 -42L41 -30Q22 -40 15 -32Z', red) +
        dot(-4, -39, 2.7, gold),
      turn,
    )
  const lantern = (x, y, s) =>
    g(
      x,
      y,
      s,
      line('M0 -33V-73M0 32V69', '#ffbd60', 2) +
        lampGlow(0, 0, 2.25, '#ef7331') +
        oval(0, 0, 35, 38, '#df3e23') +
        oval(0, 0, 27, 38, '#fa6034') +
        oval(0, 0, 15, 38, '#ff9246') +
        n(7, (i) => rect(-6 + i * 2, 46, 1, 23, gold)) +
        rect(-15, 33, 30, 6, sand, 2) +
        rect(-15, -39, 30, 6, sand, 1) +
        dot(0, 43, 3, '#fff1aa'),
    )
  const heart = (x, y, s, c) => g(x, y, s, path('M0 22C-43 -5 -15 -34 0 -14C16 -34 43 -5 0 22Z', c))
  const sparkles = (x, y, s, c) =>
    g(
      x,
      y,
      s,
      n(18, (i) =>
        g(0, 0, 1, line('M0 -19L0 -56', c, 1.8) + dot(0, rn(-73, -59), 2, milk) + dot(0, rn(-47, -34), 2.1, milk), 20 * i),
      ) + star(0, 0, 1, c),
    )
  const cream = (x, y, s) =>
    g(
      x,
      y,
      s,
      oval(0, 3, 19, 9, milk) +
        path('M-17 0Q-24 -12 -4 -15L2 -26Q8 -18 14 -14Q26 -5 17 0Z', ivory) +
        path('M-9 -3Q13 -3 8 -18Q21 -3 12 -1Z', sand, 0.64),
    )

  return {
    rnd,
    rn,
    one,
    n,
    tau,
    rect,
    dot,
    oval,
    path,
    line,
    g,
    txt,
    grad,
    url,
    sky,
    cloud,
    bird,
    star,
    leaves,
    plant,
    cat,
    lamp,
    k,
    milk,
    gold,
    pine,
    firs,
    water,
    constellations,
    flock,
    hills,
    sail,
    cottage,
    red,
    forest,
    salmon,
    sand,
    ivory,
    bouquet,
    daisy,
    flagLine,
    moon,
    lampGlow,
    cup,
    volume,
    stack,
    book,
    table,
    pot,
    curtain,
    planet,
    inkNight,
    night,
    comet,
    yarn,
    whisker,
    lantern,
    heart,
    sparkles,
    cream,
  }
}
