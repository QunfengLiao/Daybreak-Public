// 夜航星球
export default [
  // 阁楼的望远镜
  ({
    rn,
    one,
    n,
    rect,
    dot,
    path,
    line,
    g,
    k,
    milk,
    gold,
    red,
    sand,
    stack,
    table,
    inkNight,
    night,
    comet,
    yarn,
    whisker,
  }) => {
    const ink = inkNight
    let o =
      night() +
      dot(280, 106, 38, milk) +
      dot(295, 91, 36, '#343154') +
      comet(171, 73, 0.73) +
      n(14, (i) => {
        let x = i * 37
        return g(
          x,
          rn(221, 261),
          1,
          rect(0, 0, 42, 86, ink) +
            path('M-4 0L21 -29L46 0Z', ink) +
            n(4, (k) => rect(6 + (k % 2) * 19, 11 + ((k / 2) | 0) * 27, 9, 13, one(['#34334d', gold]))),
        )
      })
    o +=
      path('M0 0H480V144L230 16L0 144ZM0 0H65V400H0ZM411 0H480V400H411Z', '#7d3c3a') +
      line('M0 136L230 10L480 136M0 299H480', '#b16244', 11) +
      table(307, '#8e5245', '#61333c')
    return (
      o +
      line('M250 176L175 353M250 176L306 358M250 176L247 330', ink, 11) +
      g(
        241,
        187,
        1,
        rect(-81, -8, 69, 16, ink, 2) +
          rect(-111, -12, 43, 24, '#d27742', 4) +
          rect(-48, -21, 154, 42, gold, 3) +
          rect(-42, -21, 9, 42, '#653547') +
          rect(57, -21, 6, 42, '#873a38') +
          rect(92, -28, 19, 56, ink, 4) +
          rect(-48, -11, 105, 8, milk, 2, 0.52),
        -21,
      ) +
      dot(248, 207, 13, ink) +
      dot(248, 207, 6, sand) +
      stack(105, 359, 0.86, [ink, '#dd714c', milk, '#336964']) +
      whisker(94, 289, 1.2) +
      yarn(396, 357, 0.81, red) +
      line('M411 361Q455 380 381 382T288 401', red, 3)
    )
  },
  // 月台不打烊
  ({ n, rect, dot, path, line, g, star, cat, lamp, milk, gold, red, sand, lampGlow, planet, night, comet }) => {
    const ink = '#161d3e'
    const wagon = (x, y, s) =>
      g(
        x,
        y,
        s,
        rect(-68, -52, 137, 56, '#2c5d7a', 7) +
          rect(-66, -57, 134, 8, ink, 4) +
          rect(-68, -15, 137, 4, gold) +
          n(6, (i) => rect(-61 + i * 21, -45, 16, 22, milk, 3)) +
          n(2, (i) => dot(-38 + 76 * i, 4, 12, ink) + dot(-38 + 76 * i, 4, 4, gold)),
      )
    let o =
      night('#16183b', '#af6582') +
      comet(94, 69, 0.7) +
      planet(336, 113, 1.29, '#dc7162', -26) +
      planet(143, 116, 0.37, '#ac95ce', 15, false) +
      star(220, 56, 1.1, sand)
    return (
      o +
      path('M0 323Q155 199 490 151V400H0Z', '#594472') +
      n(4, (i) =>
        g(i * 136 - 8, 300 - i * 24, 1, rect(0, 0, 24, 153, ink) + path('M-66 0H82V62Q18 -28 -42 68H-66Z', ink), -10),
      ) +
      line('M-12 317L492 222', ink, 19) +
      line('M-12 308L492 213', gold, 3) +
      g(-3, 292, 1, wagon(0, 0, 1) + wagon(142, 0, 1) + wagon(284, 0, 1) + wagon(426, 0, 1), -10.5) +
      path('M0 400V352Q110 318 232 400Z', ink) +
      lamp(44, 236, 1, ink, gold) +
      lampGlow(44, 225, 1.7, sand) +
      cat(104, 367, 0.91, ink, '', true) +
      line('M96 336Q97 348 120 340', red, 3)
    )
  },
  // 寄往月球
  ({
    rn,
    n,
    rect,
    dot,
    oval,
    path,
    line,
    g,
    txt,
    star,
    milk,
    red,
    salmon,
    sand,
    ivory,
    planet,
    inkNight,
    night,
    comet,
    whisker,
  }) => {
    const letter = (x, y, s, a = 0) =>
      g(
        x,
        y,
        s,
        rect(-51, -33, 102, 66, ivory, 3) +
          path('M-51 30L0 -4L51 30Z', sand) +
          path('M-51 -33H51L0 11Z', '#ffe7b2') +
          line('M-51 -33L0 10L51 -33', '#b58057', 2) +
          dot(0, 7, 9, red) +
          star(0, 7, 0.43, ivory),
        a,
      )
    let o =
      night('#153052', '#5984aa') +
      planet(312, 79, 0.74, '#ffdc92', 0, false) +
      comet(61, 139, 1) +
      comet(113, 58, 0.75) +
      line('M128 379Q131 265 335 241Q491 219 339 140', '#eac779', 1)
    o +=
      path('M0 342Q87 267 230 322T480 274V400H0Z', '#6f82a4') +
      path('M0 400Q175 293 334 325Q410 340 480 323V400Z', '#c3cdca') +
      n(22, (i) => oval(rn(0, 480), rn(346, 411), rn(2, 20), rn(1, 5), '#8a94a8'))
    return (
      o +
      g(
        131,
        272,
        1,
        rect(-13, 0, 26, 97, inkNight) +
          rect(-60, -103, 139, 116, red, 14) +
          path('M-60 -93Q-51 -134 5 -135Q61 -132 79 -93Z', red) +
          rect(-64, -104, 146, 8, salmon, 4) +
          rect(-47, -75, 113, 16, inkNight, 5) +
          rect(-46, -44, 111, 43, '#ba3735', 4) +
          txt(11, -15, 19, 'POST', milk) +
          star(10, -120, 0.83, sand),
      ) +
      whisker(236, 344, 1.08) +
      letter(316, 296, 0.94, 16) +
      letter(419, 190, 0.63, -20) +
      letter(359, 138, 0.31, 33) +
      letter(259, 206, 0.58, -16)
    )
  },
  // 星球毛线团
  ({ rnd, rn, n, dot, line, g, star, milk, gold, red, sand, planet, inkNight, night, comet, yarn, whisker }) => {
    const ink = inkNight
    return (
      night('#2b1c49', '#84496a') +
      planet(41, 116, 0.58, '#877cb5', 30) +
      planet(368, 76, 0.6, '#b9c9b4', 16, false) +
      comet(206, 75, 0.8) +
      line('M30 286Q238 352 360 235Q475 166 451 233C432 288 296 326 215 379', '#d66d63', 3) +
      line('M185 196Q297 248 363 209C464 149 526 206 416 268C239 368 146 310 -11 382', red, 4) +
      planet(200, 213, 1.43, '#c06147', -18, false) +
      g(200, 213, 3, yarn(0, 0, 1, '#e8754c'), -21) +
      g(200, 213, 1, line('M-140 0A140 32 0 0 0 140 0', gold, 11), -18) +
      whisker(193, 138, 0.86, 3) +
      planet(375, 352, 0.56, '#6cabc3', -3) +
      comet(313, 146, 0.89) +
      star(110, 66, 2, sand) +
      n(33, (i) => dot(rn(2, 465), rn(311, 398), rnd() * 2, milk, rnd()))
    )
  },
  // 云端小船
  ({ rn, n, rect, dot, path, line, g, star, milk, gold, red, sand, moon, inkNight, night, comet, whisker }) => {
    const puff = (x, y, s, c) =>
      g(x, y, s, n(5, (i) => dot(i * 41, (i % 2) * 14, rn(33, 66), c)) + rect(-25, 24, 230, 65, c))
    return (
      night('#14274e', '#9c7bb0') +
      moon(112, 100, 52, '#263661') +
      comet(228, 103, 1.05) +
      comet(311, 66, 0.67) +
      n(4, (i) => puff(i * 166 - 70, 265 + rn(-13, 21), 1.13, '#9079a2')) +
      n(4, (i) => puff(i * 177 - 76, 333 + rn(-32, 19), 1.13, '#c98591')) +
      g(
        239,
        242,
        1,
        path('M-126 -33Q-5 -4 135 -45Q91 48 0 38T-126 -33Z', red) +
          path('M-115 -22Q-3 1 126 -34L103 -13Q0 16 -101 -7Z', sand) +
          line('M13 -14V-148', inkNight, 5) +
          path('M16 -142Q42 -132 66 -143L51 -131L71 -114L17 -118Z', gold) +
          path('M6 -128L0 -46L-85 -38Z', milk) +
          whisker(43, -27, 0.79) +
          line('M-23 -32L-97 68', inkNight, 6) +
          g(-100, 67, 1, rect(-9, -25, 18, 50, gold, 4), 32),
        -5,
      ) +
      n(4, (i) => puff(i * 168 - 81, 390 + rn(-25, 23), 1.24, '#f2b49e')) +
      n(6, (i) => star(rn(14, 455), rn(249, 395), rn(7, 19) / 10, milk))
    )
  },
  // 星尘落在花园
  ({
    rnd,
    rn,
    one,
    n,
    dot,
    path,
    g,
    star,
    plant,
    milk,
    gold,
    firs,
    hills,
    salmon,
    sand,
    daisy,
    lampGlow,
    night,
    comet,
    whisker,
  }) => {
    const ink = '#102d43'
    let o =
      night('#07283f', '#487c83') +
      dot(341, 118, 61, '#fff0af') +
      n(7, (i) => comet(rn(42, 352), rn(46, 191), rn(3, 12) / 10)) +
      hills(260, '#43607a', '#21435b') +
      firs(-3, 300, 513, 38, 0.77, [ink, '#1b414c'])
    return (
      o +
      path('M0 274Q109 230 212 295T480 252V400H0Z', '#174546') +
      path('M0 333Q183 232 480 298V400H0Z', '#163d43') +
      n(28, (i) => plant(i * 18, rn(301, 402), rnd() + 0.4, ['#27534b', '#285b56', '#36765e'])) +
      n(22, (i) => lampGlow(rn(0, 480), rn(241, 348), rnd() * 0.45 + 0.21, '#f2ca63')) +
      g(243, 329, 1.2, whisker(0, 0, 1.37) + star(4, -131, 1.44, '#ffcf76') + lampGlow(5, -130, 0.84, sand)) +
      n(27, (i) => plant(i * 21, 419, 1.42, [ink, '#102734', '#184343'])) +
      n(21, (i) => g(rn(-16, 493), rn(335, 417), 1, daisy(0, 0, rnd() + 0.6, one([salmon, gold, milk]))))
    )
  },
  // 第一束晨光
  ({
    rnd,
    rn,
    one,
    n,
    rect,
    dot,
    oval,
    path,
    line,
    g,
    sky,
    cloud,
    milk,
    flock,
    hills,
    cottage,
    red,
    ivory,
    table,
    pot,
    comet,
    yarn,
  }) => {
    const ink = '#142d3b'
    return (
      sky('#7e80ac', '#ffb568', 216) +
      n(53, () => dot(rn(10, 474), rn(0, 90), rnd() * 1.62, milk, 0.8)) +
      dot(169, 169, 67, '#fff0af') +
      cloud(0, 166, 1.28, '#ffbe8c') +
      cloud(283, 129, 1.11, '#fcc199') +
      flock(232, 105, 0.68, ink) +
      hills(225, '#b8818b', '#8e546a') +
      n(12, (i) =>
        cottage(i * 46, 287 + rn(-24, 4), rn(54, 113) / 100, one(['#824859', '#704558', '#5b4459']), '#3f3954', '#ffc674'),
      ) +
      rect(0, 0, 50, 400, ink) +
      rect(410, 0, 70, 301, ink) +
      rect(292, 0, 13, 304, ink) +
      rect(0, 42, 480, 12, ink) +
      rect(0, 278, 480, 21, ink) +
      table(299, '#a55f50', '#793844') +
      path('M75 301H213L362 400H201Z', '#ffae5c', 0.62) +
      pot(394, 320, 1.52, '#c65b3c') +
      g(
        201,
        331,
        1.45,
        oval(0, 0, 83, 12, '#7a3b37') +
          oval(7, -20, 69, 34, ink) +
          path('M-65 -17L-66 -55L-46 -44L-25 -41L-15 -56Q7 4 -59 -4Z', ink) +
          line('M-56 -26q6 5 11 0M-33 -26q6 5 11 0', ivory, 2) +
          line('M57 -24Q82 13 -37 0', '#203f47', 14),
      ) +
      yarn(351, 360, 1.07, red) +
      line('M364 372Q355 402 282 378T194 417', red, 3) +
      comet(357, 65, 0.42)
    )
  },
]
