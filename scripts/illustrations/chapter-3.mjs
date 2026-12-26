// 山野来信
export default [
  // 风的方向
  ({
    rn,
    one,
    n,
    rect,
    dot,
    path,
    line,
    g,
    sky,
    cloud,
    k,
    milk,
    gold,
    pine,
    flock,
    hills,
    cottage,
    red,
    sand,
    ivory,
    bouquet,
  }) => {
    const balloon = (x, y, s, a, b) =>
      g(
        x,
        y,
        s,
        path('M-12 67C-22 44 -56 29 -58 -13Q-59 -69 0 -70Q59 -69 58 -13C56 29 22 44 12 67Z', a) +
          path('M-10 67C-49 -21 -37 -70 0 -70C-17 -54 -17 11 -4 67ZM10 67C49 -21 37 -70 0 -70C17 -54 17 11 4 67Z', b) +
          path('M-54 7Q0 19 54 7L48 21Q0 33 -48 21Z', b, 0.98) +
          line('M-12 66L-8 87H8L12 66', k, 2) +
          rect(-10, 79, 20, 14, '#81432d', 3) +
          rect(-13, 64, 26, 6, k, 1),
      )
    return (
      sky('#519eb1', '#f9d89e', 247) +
      dot(362, 112, 59, milk) +
      cloud(265, 141, 1.46) +
      cloud(-8, 75, 1.55) +
      flock(293, 52, 0.65) +
      hills(234, '#91a59b', '#407570') +
      path('M0 400V222Q117 232 258 292L480 250V400Z', '#a5ad56') +
      n(7, (i) =>
        path(`M${i * 80 - 43} 408L${120 + i * 37} 280l19 3 ${i * 43 - 92} 123Z`, one(['#e6b049', '#c48237', '#a67547'])),
      ) +
      n(5, (i) => cottage(i * 93, rn(259, 310), rn(3, 6) / 10)) +
      balloon(373, 168, 0.29, red, sand) +
      balloon(290, 174, 0.5, k, gold) +
      balloon(154, 132, 1.23, red, ivory) +
      path('M0 317Q74 298 160 400H0ZM320 400Q430 303 480 303V400Z', '#496338') +
      n(6, (i) => pine(-5 + 45 * i, 367 + rn(-15, 88), rn(5, 11) / 10, '#396443')) +
      n(9, (i) => bouquet(rn(349, 494), rn(341, 418), rn(5, 10) / 10, [gold, milk, '#e58049']))
    )
  },
  // 松林营地
  ({
    rnd,
    rn,
    n,
    rect,
    dot,
    oval,
    path,
    line,
    g,
    sky,
    plant,
    cat,
    milk,
    gold,
    pine,
    firs,
    water,
    constellations,
    hills,
    lampGlow,
  }) => {
    const ink = '#162c38',
      bark = '#334748'
    let o =
      sky('#3a597a', '#f59d6c', 232) +
      constellations(55) +
      dot(218, 146, 56, '#ffd06f') +
      hills(185, '#975c6c', '#5d4f63') +
      firs(0, 244, 500, 56, 0.44, [bark, '#283d49', '#344e53']) +
      water(243, '#d77e66', '#52495e', milk, 218) +
      path('M0 296Q165 265 249 298Q393 325 480 284V400H0Z', '#38494a')
    o +=
      pine(57, 328, 2.38, ink) +
      pine(413, 302, 1.94, ink) +
      pine(470, 306, 2.62, '#203340', ink) +
      pine(102, 293, 1.18, '#30434a') +
      pine(2, 327, 1.8, ink)
    o +=
      path('M64 344L131 211L256 242L305 339Z', '#ce5230') +
      path('M64 344L131 211L199 344Z', '#f28e3b') +
      path('M90 344L133 233L171 344Z', '#ffd869') +
      path('M96 344L132 274L163 344Z', '#ffae4d') +
      line('M42 353L132 208L218 346M132 211L256 242L320 349', milk, 2) +
      line('M28 113Q224 226 444 119', ink, 2) +
      n(11, (i) => {
        let t = i / 10
        return lampGlow(28 + 392 * t + 24 * t * t, 118 + 226 * t - 220 * t * t, 0.73, '#ffdc88')
      })
    return (
      o +
      oval(319, 354, 78, 24, gold, 0.1) +
      n(3, (i) => g(327, 349, 1, rect(-37, -4, 74, 10, '#7e462d', 5), -17 + i * 17)) +
      g(
        325,
        349,
        1,
        path('M-17 -4Q-27 -18 -16 -38L-7 -27Q-6 -44 2 -61Q7 -41 13 -35Q30 -13 14 -3Z', '#fc7737') +
          path('M-7 -4Q-12 -14 4 -34Q1 -24 9 -16Q15 -6 6 -3Z', '#ffec82'),
      ) +
      n(16, (i) => dot(rn(303, 342), rn(250, 319), rnd() * 1.7, gold)) +
      cat(391, 355, 0.9, ink, '', true) +
      n(20, (i) => plant(i * 26, 418, rn(4, 16) / 10, [ink, '#253937', '#274442']))
    )
  },
  // 草甸访客
  ({
    rn,
    one,
    n,
    dot,
    path,
    line,
    g,
    sky,
    cloud,
    leaves,
    plant,
    k,
    milk,
    gold,
    firs,
    hills,
    forest,
    sand,
    ivory,
    daisy,
  }) => {
    const deer = (x, y, s, adult) =>
      g(
        x,
        y,
        s,
        line('M-41 -39L-55 4M-30 -34L-22 6M23 -30L18 5M31 -36L46 3', '#7d4433', 6) +
          path(
            'M-40 -62C-19 -54 19 -69 25 -68L58 -109L75 -91L39 -27Q10 -17 -21 -27L-44 -22Q-57 -37 -51 -63L-64 -71Q-48 -72 -40 -62Z',
            '#bc6f42',
          ) +
          path('M33 -37L69 -95L78 -91Q48 -20 27 -25L-20 -29Z', '#ffdda5') +
          path('M49 -101Q34 -102 39 -113L64 -103L79 -119L74 -100L93 -92Q88 -80 60 -86Z', '#9a5033') +
          dot(69, -96, 2.5, k) +
          dot(90, -90, 3, k) +
          n(14, () => dot(rn(-37, 20), rn(-56, -37), rn(1, 3), milk)) +
          (adult
            ? line(
                'M59 -105L44 -129L47 -148M46 -128L30 -144M49 -123L60 -137M69 -102L89 -128L85 -147M87 -126L101 -139M81 -117L78 -136',
                '#684533',
                4,
              )
            : ''),
      )
    return (
      sky('#7bc5c0', ivory, 192) +
      cloud(235, 81, 1.24) +
      cloud(21, 116, 1.37) +
      dot(102, 72, 37, '#f9eead') +
      hills(192, '#91b198', '#61896e') +
      firs(0, 244, 504, 55, 0.6, ['#2b574e', '#557b5e', '#60835d']) +
      path('M0 204Q208 260 480 210V400H0Z', '#babd5c') +
      path('M0 294Q217 242 480 283V400H0Z', '#799746') +
      n(237, () => dot(rn(2, 478), rn(249, 400), rn(1, 3), one([ivory, gold, '#ffe962']))) +
      deer(174, 290, 1.15, true) +
      deer(303, 310, 0.64, false) +
      n(26, (i) => plant(i * 22, 415, rn(7, 21) / 10, forest)) +
      n(30, (i) => daisy(rn(0, 480), rn(328, 410), rn(4, 15) / 10, one([milk, sand, ivory]))) +
      n(6, (i) => leaves(i < 3 ? 6 + i * 20 : 489 - (i - 3) * 26, (i % 3) * 47 - 20, 1.25, forest))
    )
  },
  // 瀑布来信
  ({
    rnd,
    rn,
    one,
    n,
    dot,
    path,
    line,
    g,
    sky,
    leaves,
    plant,
    cat,
    k,
    milk,
    firs,
    water,
    flock,
    hills,
    forest,
    ivory,
    bouquet,
  }) => {
    const rock = (x, y, s, c) =>
      g(x, y, s, path('M0 10L14 -8L47 -17L69 -2L78 13Z', c) + path('M0 10L14 -8L47 -17L61 -8L29 -5Z', '#9ebc75', 0.8))
    let o =
      sky('#70beba', '#eff2b7', 200) +
      hills(130, '#8ab4a3', '#447e77') +
      firs(-3, 162, 515, 55, 0.6, ['#245552', '#4c8067', '#286663']) +
      path('M0 96L156 131L283 124L480 81V323H0Z', '#29605a') +
      n(48, (i) => {
        let x = rn(0, 476),
          y = rn(124, 234)
        return path(`M${x} ${y}l26 -8 16 126 -22 7Z`, one(['#214747', '#397165', '#164346']))
      }) +
      water(281, '#9ae4cb', '#137880', milk, 221)
    o +=
      path('M173 128L276 123Q258 213 313 292H144Q185 231 173 128Z', '#a1e7dd') +
      n(25, (i) => {
        let x = rn(175, 264)
        return path(
          `M${x} 128h${rn(2, 8)} Q${x - 6} 226 ${x + (x < 218 ? -30 : 27)} 283Z`,
          one(['#71c5c3', ivory, '#e9faf0']),
          0.8,
        )
      }) +
      n(53, (i) => dot(rn(136, 317), rn(267, 296), rn(2, 15), '#edfaed', rnd() * 0.68)) +
      line('M132 297H319M166 310H254M104 304H138', ivory, 2)
    return (
      o +
      n(12, (i) => rock(i < 6 ? rn(-60, 74) : rn(307, 457), rn(289, 352), rnd() + 0.66, '#223f42')) +
      n(16, (i) => leaves(i < 8 ? rn(-10, 83) : rn(385, 491), rn(10, 247), 1.25, forest, 38)) +
      flock(175, 52, 0.54) +
      path('M0 387L131 349L175 391L329 368L480 390V400H0Z', '#092f36') +
      cat(289, 387, 0.83, k, '', true) +
      n(10, (i) => plant(i < 5 ? i * 38 : 480 - (i - 5) * 19, 417, rn(8, 24) / 10, forest)) +
      bouquet(33, 399, 0.93) +
      bouquet(418, 422, 1.1)
    )
  },
  // 南瓜小屋
  ({ rn, one, n, rect, dot, oval, path, line, g, sky, cloud, leaves, plant, cat, k, milk, pine, flock, hills, cottage }) => {
    const autumn = ['#ad4426', '#c85c2b', '#e78932', '#f2b343', '#7e392b']
    const pumpkin = (x, y, s) =>
      g(
        x,
        y,
        s,
        line('M-4 -19L0 -6', '#385639', 5) +
          oval(0, 0, 17, 12, '#d66426') +
          oval(0, 0, 10, 13, '#ec8a24') +
          oval(-1, -1, 5, 12, '#fbae33'),
      )
    return (
      sky('#8baeb2', '#ffe6a9', 185) +
      cloud(90, 77, 1.5) +
      flock(283, 69, 0.66) +
      hills(198, '#c3a26a', '#a26037') +
      n(12, (i) => leaves(i * 49, 178 + rn(-20, 20), 1.5, autumn)) +
      rect(0, 244, 480, 156, '#d49c48') +
      path('M172 400Q330 291 190 263L226 253Q350 281 328 400Z', '#f4d18d') +
      pine(377, 274, 1.35) +
      pine(112, 266, 1.6) +
      g(
        223,
        282,
        1.92,
        cottage(0, 0, 1, '#f1c070', '#843d32', k) +
          n(4, (i) => dot(31 + 13 * i, -96 - i * 8, rn(6, 13), milk, 0.62)) +
          n(3, (i) => rect(-36 - i * 3, i * 4, 35 + i * 7, 4, '#744130')),
      ) +
      path('M0 377Q34 236 31 137L6 54H33L67 139L107 62L127 80L70 180L51 365Z', '#673826') +
      n(13, (i) => leaves(rn(-10, 128), rn(-9, 129), 1.17, autumn, 45)) +
      n(36, (i) => g(rn(16, 464), rn(189, 384), 1, oval(0, 0, 7, 3, one(autumn)), rn(-55, 72))) +
      n(3, (i) =>
        g(
          i === 0 ? 0 : 326,
          310 + i * 4,
          1,
          rect(0, 0, 164, 6, '#874a2b') + n(4, (j) => rect(j * 40, -18, 9, 50, '#8d5035', 2)),
        ),
      ) +
      n(22, (i) => plant(i * 23, 438, rn(9, 24) / 10, ['#6d6e31', '#524d26', '#994622'])) +
      n(10, (i) => pumpkin(i < 5 ? rn(56, 184) : rn(316, 477), rn(330, 398), rn(7, 17) / 10)) +
      cat(209, 355, 1, k)
    )
  },
  // 初雪缆车
  ({ rnd, rn, n, rect, dot, path, line, g, txt, sky, cloud, k, milk, pine, firs, red, ivory }) => {
    const lift = (x, y, s, c) =>
      g(
        x,
        y,
        s,
        line('M0 0L-15 28V43', k, 5) +
          rect(-17, -4, 36, 8, k, 3) +
          rect(-67, 38, 104, 91, c, 17) +
          rect(-60, 47, 54, 46, '#305168', 7) +
          rect(1, 47, 29, 46, '#264250', 4) +
          path('M-56 52H-22L-55 86ZM4 51H28L4 76Z', '#81acb7') +
          line('M-15 49V91', c, 4) +
          line('M-66 100H35', milk, 3) +
          txt(-15, 120, 14, '06', ivory),
      )
    const peaks = (x, y, s, c) =>
      g(
        x,
        y,
        s,
        path('M-148 104L-62 47L-48 16L0 -53L28 -27L62 -18L92 37L168 112Z', c) +
          path('M-72 58L0 -53L28 -27L62 -18L94 43L40 5L27 7L0 -15L-35 24L-43 19Z', ivory) +
          path('M0 -53L0 -15L-35 24L-43 19L-72 58Z', '#cadde2'),
      )
    return (
      sky('#4281a2', '#fbcdba', 223) +
      dot(349, 90, 56, '#fff2cb') +
      cloud(320, 120, 1.4) +
      peaks(100, 180, 1.5, '#7191a8') +
      peaks(300, 207, 1.83, '#536f8d') +
      peaks(457, 203, 1.13, '#385f79') +
      path('M0 400V242Q186 313 480 266V400Z', '#c3dce4') +
      firs(-10, 317, 534, 39, 0.6, ['#295364', '#447489']) +
      path('M0 290Q152 286 240 334Q361 358 480 315V400H0Z', '#f3ece2') +
      path('M0 390Q269 364 480 289V400H0Z', '#95becd') +
      line('M-10 6L491 176M-30 17L483 182', k, 2.2) +
      lift(382, 139, 0.47, '#f7b53e') +
      lift(271, 102, 0.69, '#c55443') +
      lift(143, 58, 1.35, red) +
      pine(39, 398, 1.5, '#1e4858') +
      pine(458, 386, 1.18, '#26556a') +
      n(82, (i) => dot(rn(0, 480), rn(0, 400), rnd() * 2.1, ivory, 0.68))
    )
  },
  // 极光夜宿
  ({ rnd, n, oval, path, line, grad, url, sky, cat, gold, pine, firs, constellations, cottage, ivory, lampGlow }) => {
    const ink = '#0c2235',
      ice = '#b2efd8'
    let o = sky('#0d1a42', '#30798c', 301) + grad('glow', '#15405f', '#73ebba', 164)
    o +=
      path('M-10 -11H486V161Q356 84 224 164T-10 84Z', url('glow'), 0.47) +
      n(146, (i) => {
        let x = i * 3.6,
          y = 125 + 45 * Math.sin(x / 81 - 1.5)
        return path(`M${x - 64} -28L${x} ${y}l7 4Z`, ice, rnd() * 0.21)
      }) +
      line('M-3 82Q112 104 165 143T301 159T482 83', '#a7ffcc', 3, 0.32) +
      constellations(239) +
      path('M0 270L118 154L164 215L222 181L300 233L406 149L480 193V302H0Z', '#1c3955') +
      path(
        'M76 196L118 154L165 215L122 184L105 211L111 182ZM380 168L405 149L472 189L421 174L413 191L401 169L348 198Z',
        '#a6cdde',
      ) +
      firs(0, 305, 502, 66, 0.66, [ink, '#153446', '#194654']) +
      path('M0 279Q284 329 480 266V400H0Z', '#85b7cb') +
      path('M0 344Q218 278 480 335V400H0Z', '#c1e0e1')
    return (
      o +
      path('M102 296L271 296L337 333L154 322Z', '#689cb0') +
      cottage(200, 301, 1.25, '#453649', '#151f38', '#ffd668') +
      line('M136 232L178 192H228L270 232', ivory, 5) +
      path('M168 299H187L179 357H107Z', '#fce7a2', 0.72) +
      lampGlow(177, 237, 0.91, gold) +
      lampGlow(226, 267, 0.68, gold) +
      pine(44, 339, 2.2, ink, ink) +
      pine(427, 347, 1.94, ink, ink) +
      pine(358, 334, 1.26, ink) +
      n(16, (i) => oval(151 - i * 8 + (i % 2) * 16, 313 + i * 6, 4, 1.8, '#456e85')) +
      path('M0 371L155 400H0ZM266 400Q388 362 488 323V400Z', ink) +
      cat(332, 394, 0.85, ink, '', true)
    )
  },
]
