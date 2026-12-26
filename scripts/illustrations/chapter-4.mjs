// 窗边时光
export default [
  // 七点的餐桌
  ({ rn, n, rect, dot, oval, path, line, g, sky, leaves, k, milk, red, forest, salmon, ivory, daisy }) => {
    const toast = (x, y, s, a) =>
      g(
        x,
        y,
        s,
        path('M-49 51V-12C-96 -86 96 -86 49 -12V51Z', '#aa5129') +
          path('M-42 43V-18C-84 -76 84 -76 42 -18V43Z', '#efb25c') +
          n(45, () => dot(rn(-38, 38), rn(-27, 34), rn(7, 19) / 10, '#bb6d32', 0.6)),
        a,
      )
    return (
      sky('#f8bf71', '#fff0bc') +
      n(15, (i) => rect(i * 36, 0, 12, 401, '#eb8d52', 0, 0.38)) +
      n(13, (i) => rect(0, i * 35, 480, 14, '#dd6545', 0, 0.28)) +
      path('M-55 0H157L286 400H92ZM192 0H267L407 400H329Z', ivory, 0.23) +
      g(
        173,
        195,
        1,
        dot(4, 8, 137, '#98562f', 0.3) +
          dot(0, 0, 136, ivory) +
          dot(0, 0, 128, '#246968') +
          dot(0, 0, 123, ivory) +
          dot(0, 0, 101, '#edd8a0') +
          dot(0, 0, 96, '#f9ebc8') +
          toast(-29, -10, 1.12, -14) +
          toast(20, 7, 1.1, 12) +
          g(18, 9, 1, rect(-17, -13, 34, 26, '#efb440', 2) + rect(-17, -17, 34, 26, '#ffe67e', 2), -16) +
          n(4, (i) => dot(-55 + i * 11, -83 + Math.sin(i) * 9, 8, '#613b56')),
      ) +
      g(
        365,
        109,
        1,
        oval(12, 13, 74, 65, k, 0.13) +
          dot(0, 0, 68, ivory) +
          dot(0, 0, 62, '#396962') +
          dot(0, 0, 59, ivory) +
          line('M39 -5Q83 0 44 21', ivory, 13) +
          dot(0, 0, 51, '#deb77e') +
          dot(0, 0, 49, ivory) +
          dot(0, 0, 42, '#664133') +
          dot(-1, 1, 36, '#985331') +
          path('M0 19C-50 -15 -12 -30 0 -8C16 -34 43 -6 0 19Z', milk),
      ) +
      g(
        334,
        293,
        1,
        oval(6, 8, 30, 77, '#8e452d', 0.18) +
          rect(-5, -29, 11, 110, '#1b544b', 5) +
          oval(0, -47, 18, 29, '#b67441') +
          oval(-2, -49, 14, 24, '#e5af5f'),
        17,
      ) +
      n(7, (i) =>
        g(
          414 + rn(-30, 31),
          290 + rn(-47, 46),
          1,
          dot(0, 0, 18, red) + dot(-5, -4, 4, salmon) + path('M0 -12l-11 1 9 -6 9 7Z', k),
        ),
      ) +
      n(3, (i) => leaves(4 + i * 36, -8, 0.99, forest, 35)) +
      n(4, (i) => daisy(i * 31, 19 + rn(1, 26), 0.91))
    )
  },
  // 空白页
  ({ rn, one, n, rect, dot, oval, path, line, g, sky, k, milk, gold, red, sand, ivory, cup, volume, book, table, pot }) => {
    const wood = '#72382a'
    let o =
      sky('#397169', '#aeb772') +
      n(10, (i) => rect(i * 56, 0, 3, 261, k, 0, 0.25)) +
      rect(0, 0, 480, 28, wood) +
      rect(0, 20, 480, 6, '#ca8252') +
      rect(30, 52, 133, 93, milk) +
      rect(41, 62, 111, 74, '#70a6a9') +
      dot(82, 89, 18, sand) +
      path('M41 136L43 113L70 100L91 124L126 91L152 113V136Z', k) +
      rect(76, 44, 38, 14, gold, 1, 0.76) +
      line('M83 242V187L175 72L240 113', wood, 10) +
      dot(174, 73, 13, '#cb6834') +
      g(
        247,
        112,
        1,
        dot(0, 27, 22, '#fff9bf') + path('M-49 25Q-36 -36 0 -35Q36 -36 49 25Z', red) + oval(0, 24, 47, 6, '#ffcd61'),
        -16,
      ) +
      path('M210 144L299 122L471 365L101 393Z', '#fff8c7', 0.21)
    return (
      o +
      table(249, '#c27c4c', '#824333') +
      oval(85, 251, 56, 11, wood) +
      n(5, (i) => volume(320 + i * 30, 254, 1, one([k, milk, red, '#237b79']), rn(94, 166), 29, i === 0 ? -12 : 0)) +
      pot(40, 280, 0.97, '#e69442') +
      book(215, 287, 1.22, -3) +
      cup(393, 320, 0.89, ivory) +
      g(270, 357, 0.92, rect(-4, -71, 8, 129, k, 2) + rect(-4, -67, 8, 6, gold) + path('M-4 57H4L0 70Z', gold), 68)
    )
  },
  // 猫在等雨停
  ({ rnd, rn, one, n, rect, oval, path, line, g, sky, cat, k, milk, red, sand, cup, stack, table, pot, curtain }) => {
    let o =
      sky('#668495', '#dbc7a1', 286) +
      n(14, (i) => {
        let h = rn(78, 207),
          x = i * 39
        return g(
          x,
          h,
          1,
          rect(0, 0, 47, 242, one(['#626e79', '#485f6c', '#768886'])) +
            n(10, (j) => rect(6 + (j % 2) * 18, 10 + ((j / 2) | 0) * 27, 10, 15, one(['#324c5b', sand, '#3d5360']))),
        )
      }) +
      n(196, () => line(`M${rn(0, 480)} ${rn(0, 312)}l-4 14`, '#dee9e7', 1.3, rnd() * 0.64)) +
      n(62, () => oval(rn(0, 480), rn(0, 276), 1.3, 3, '#c9dcd3', 0.7)) +
      rect(0, 0, 480, 281, '#193852', 0, 0.12) +
      rect(0, 61, 480, 13, '#483334') +
      rect(136, 0, 13, 282, '#483334') +
      rect(357, 0, 12, 282, '#483334') +
      rect(0, 267, 480, 29, '#744831') +
      curtain(0, -12, 1.05, '#b4624e') +
      table(286, '#b4774c', '#754032')
    return (
      o +
      oval(225, 316, 96, 14, '#513831', 0.61) +
      g(
        205,
        309,
        3.65,
        path('M5 0C33 12 37 31 57 15C32 47 31 24 4 13Z', '#102d33') +
          cat(0, 0, 1, '#142e36', '', true) +
          line('M-9 -33Q0 -28 11 -33', red, 3.5),
      ) +
      stack(391, 339, 0.92, [k, red, '#498682']) +
      pot(385, 283, 1.18, '#d69036') +
      cup(98, 356, 1.08, milk)
    )
  },
  // 唱片的背面
  ({ rn, n, rect, dot, path, line, g, txt, sky, leaves, k, forest, salmon, sand, ivory }) => {
    const ink = '#212331'
    let o =
      sky('#e48962', '#eeaf6a', 250) +
      n(7, (i) => path(`M${i * 94} 0h42l-145 420h-42Z`, ivory, 0.18)) +
      g(
        244,
        199,
        1,
        rect(-189, -143, 380, 297, ink, 14) +
          rect(-189, -152, 380, 294, '#62403c', 14) +
          rect(-179, -142, 360, 273, '#ab5635', 10) +
          rect(-172, -135, 346, 260, '#c1744a', 8) +
          dot(-33, -4, 126, ink) +
          n(
            24,
            (i) => '<circle cx="-33" cy="-4" r="' + (48 + i * 3) + '" fill="none" stroke="#505567" stroke-width=".85"/>',
          ) +
          path('M-33 -4L-153 -21Q-143 -76 -115 -94ZM-33 -4L77 47Q59 85 18 105Z', '#778395', 0.37) +
          dot(-33, -4, 45, '#e25840') +
          dot(-33, -4, 36, '#f78442') +
          dot(-33, -4, 7, sand) +
          dot(-33, -4, 3, ink) +
          txt(-33, -18, 11, 'B', ivory) +
          dot(133, -89, 27, ink) +
          dot(133, -89, 18, '#b8ad97') +
          line('M132 -90L122 38L34 72', '#f0d9aa', 8) +
          g(39, 71, 1, rect(-22, -8, 45, 17, ink, 2) + rect(-19, -5, 17, 10, salmon, 1), -22) +
          dot(137, 95, 18, ink) +
          dot(137, 95, 12, '#e9b86a') +
          dot(103, 94, 6, '#dd4535'),
        -9,
      ) +
      n(4, (i) => leaves(i * 37, -12 + rn(5, 65), 0.92, forest, 49))
    return (
      o +
      g(
        377,
        390,
        1,
        rect(-64, -66, 128, 132, ivory) +
          rect(-57, -59, 114, 118, '#235966') +
          dot(-13, -23, 20, '#ffa853') +
          path('M-57 42V-14Q0 6 57 -22V42Z', '#328f90') +
          path('M-57 42V-1Q0 -16 57 16V42Z', k),
        11,
      )
    )
  },
  // 温室午后
  ({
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
    leaves,
    plant,
    k,
    gold,
    hills,
    red,
    forest,
    ivory,
    table,
    pot,
  }) => {
    let o =
      sky('#77b0a8', '#f8e8ac') +
      cloud(39, 112, 1.34) +
      dot(358, 91, 54, ivory) +
      hills(217, '#89aa78', '#658e68') +
      n(9, (i) => leaves(i * 53, 215 + rn(-19, 16), 1.5, ['#477758', '#668750', '#abc271'])) +
      line('M0 107L239 -19L480 107M241 0V345M0 110H480M0 236H480M121 40V322M363 41V322M0 31H480', '#20504b', 7) +
      path('M329 0H422L191 351H89Z', ivory, 0.27)
    o += n(3, (i) =>
      g(
        i === 0 ? 62 : i === 1 ? 204 : 436,
        i === 1 ? 67 : 112,
        1,
        line('M-29 6L0 -119L30 5', '#2b5540', 2.5) +
          pot(0, 41, 0.91, i === 1 ? red : '#ba7038') +
          n(5, (j) =>
            g(
              (j - 2) * 12,
              0,
              1,
              line('M0 0Q-17 31 3 92', k, 1) + n(8, (m) => oval(m % 2 ? -10 : -2, m * 9, 6, 8, one(forest))),
              rn(-15, 20),
            ),
          ),
      ),
    )
    return (
      o +
      table(289, '#b66b44', '#593d33') +
      path('M85 302H295L350 346H139Z', '#925037') +
      pot(85, 323, 1.52, '#cb6135') +
      pot(185, 302, 0.91, '#fff5ca', true) +
      pot(376, 348, 2.12, '#d48b49') +
      pot(254, 354, 1.1, '#286352') +
      pot(27, 401, 1.78, k, true) +
      plant(472, 410, 2.78, forest) +
      g(92, 365, 1, rect(-15, -7, 92, 12, gold, 6) + path('M72 -8L112 -18Q139 -3 111 13L72 6Z', k), -18)
    )
  },
  // 靠窗的座位
  ({
    rn,
    n,
    rect,
    dot,
    path,
    line,
    g,
    txt,
    sky,
    cloud,
    plant,
    k,
    milk,
    water,
    flock,
    hills,
    sail,
    red,
    forest,
    sand,
    ivory,
    cup,
    book,
    curtain,
  }) => {
    const ink = '#18444a'
    return (
      sky('#559eaf', '#ffde96', 203) +
      dot(260, 103, 50, milk) +
      cloud(61, 78, 0.97) +
      cloud(303, 138, 1.18) +
      flock(158, 115, 0.67) +
      hills(195, '#a0ae8d', '#54847b') +
      water(199, '#72c4b6', '#387681', ivory, 253) +
      sail(293, 249, 0.5) +
      sail(128, 228, 0.3) +
      path('M0 216L107 280L334 268L480 192V335H0Z', '#547149') +
      n(13, (i) => plant(i * 40, 294, rn(3, 12) / 10, forest)) +
      '<path fill="#b37646" fill-rule="evenodd" d="M0 0H480V400H0ZM94 29Q55 29 55 69V252Q55 285 94 285H386Q425 285 425 252V69Q425 29 386 29Z"/>' +
      line('M94 26Q52 26 52 69V252Q52 288 94 288H386Q428 288 428 252V69Q428 26 386 26Z', ink, 11) +
      line('M52 88H428', ink, 5) +
      path('M87 31H129L290 279H246ZM146 31H159L319 279H303Z', ivory, 0.15) +
      curtain(0, 0, 1.03, '#246458') +
      path('M480 140Q402 130 405 214L398 400H480Z', ink) +
      path('M480 186L398 214L396 242L480 213Z', '#385b57') +
      path('M89 295H375L448 400H24Z', sand) +
      book(194, 316, 0.77, 2) +
      cup(313, 320, 1.12, ivory) +
      g(338, 360, 1, rect(-44, -21, 84, 43, red, 3) + rect(-40, -17, 76, 35, ivory) + txt(0, 6, 16, '124', k), -10)
    )
  },
  // 晚安，小屋
  ({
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
    k,
    milk,
    gold,
    constellations,
    red,
    sand,
    ivory,
    lampGlow,
    cup,
    stack,
    book,
    curtain,
  }) => {
    const dark = '#252e45',
      brick = '#553e46'
    return (
      sky('#1c2947', '#685974') +
      constellations(120) +
      dot(175, 85, 35, milk) +
      n(12, (i) =>
        g(
          i * 45,
          rn(116, 224),
          1,
          rect(0, 0, 50, 247, one(['#132d46', dark])) +
            n(8, (k) => rect(7 + (k % 2) * 20, 9 + ((k / 2) | 0) * 28, 10, 14, one(['#2f4554', sand]))),
        ),
      ) +
      rect(0, 0, 54, 300, brick) +
      rect(270, 0, 210, 300, brick) +
      rect(150, 0, 12, 300, brick) +
      rect(0, 163, 300, 12, brick) +
      curtain(0, 0, 0.95, '#985256') +
      rect(0, 263, 480, 141, '#8b5243') +
      path('M285 151H413L493 341H106Z', gold, 0.28) +
      oval(308, 320, 173, 34, gold, 0.26) +
      rect(343, 133, 12, 155, dark) +
      oval(349, 293, 59, 11, dark) +
      path('M292 86H402L437 177H255Z', '#ed9c4e') +
      n(13, (i) => line('M' + (294 + i * 9) + ' 87L' + (260 + 14 * i) + ' 174', '#ffce7d', 3, 0.58)) +
      oval(346, 177, 89, 9, '#ffe69d') +
      lampGlow(344, 179, 2.17, sand) +
      stack(104, 308, 1.12, [dark, red, '#366059']) +
      g(
        116,
        231,
        1.55,
        oval(-2, 0, 45, 9, '#7b4138') +
          oval(-4, -9, 37, 17, '#151f33') +
          path('M-41 -13L-41 -32L-31 -26L-15 -27L-4 -32Q4 -6 -24 -2Z', '#151f33') +
          line('M-36 -17l6 2M-21 -15l6 -2', ivory, 1.6) +
          line('M20 -13Q30 0 -19 1', '#263147', 6),
      ) +
      book(255, 310, 1.07, -2) +
      cup(411, 361, 0.86, '#dd8060')
    )
  },
]
