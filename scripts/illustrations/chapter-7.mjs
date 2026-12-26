// 特别邮戳
export default [
  // 许一个愿
  ({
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
    sky,
    star,
    k,
    milk,
    gold,
    red,
    sand,
    ivory,
    flagLine,
    lampGlow,
    table,
    whisker,
    cream,
  }) => {
    let o =
      sky('#cd745f', '#fed88e', 352) +
      n(73, (i) =>
        g(rn(-1, 481), rn(0, 268), 1, rect(0, 0, 5, 12, one([red, milk, '#428473', '#fcbd4b']), 2), rn(-174, 170)),
      ) +
      flagLine(-16, 1, 1, [red, milk, k]) +
      flagLine(284, 0, 0.95, [red, sand, milk]) +
      table(277, '#dd9661', '#aa6046') +
      n(11, (i) => rect(i * 49, 277, 20, 125, milk, 0, 0.22)) +
      oval(242, 351, 162, 34, '#ab5043', 0.48) +
      oval(238, 338, 161, 35, '#fff3c5') +
      oval(238, 340, 142, 26, '#518d86')
    const cake =
      oval(0, 0, 118, 24, '#b95140') +
      rect(-118, -94, 236, 94, '#e17b56') +
      n(3, (i) => path(`M-118 ${-84 + i * 29}q118 37 236 0v18q-118 37 -236 0Z`, milk)) +
      n(14, (i) => rect(-118 + i * 17, -94, 17, rn(27, 58), ivory, 8)) +
      oval(0, -94, 118, 28, ivory) +
      n(10, (i) => {
        let a = (i / 10) * tau
        return cream(99 * Math.cos(a), -94 + 22 * Math.sin(a), 0.93) + dot(99 * Math.cos(a), -110 + 22 * Math.sin(a), 8, red)
      }) +
      n(3, (i) =>
        g(
          (i - 1) * 38,
          -102 + (i % 2) * 9,
          1,
          rect(-7, -72, 14, 74, i % 2 ? red : '#288374', 2) +
            n(6, (j) => line(`M-6 ${-61 + j * 11}l12 -6`, ivory, 3)) +
            line('M0 -72V-81', k, 2) +
            lampGlow(0, -95, 1.8, '#ffdc65') +
            path('M0 -77Q-19 -83 0 -118Q20 -86 0 -77Z', '#ff9d37') +
            path('M0 -77Q-12 -85 0 -103Q10 -83 0 -77Z', ivory),
        ),
      )
    return (
      o +
      whisker(422, 284, 1.18) +
      g(220, 333, 1, cake) +
      g(
        70,
        345,
        1,
        rect(-43, -55, 85, 55, '#157366') +
          rect(-49, -68, 97, 16, '#208677') +
          rect(-7, -68, 14, 68, gold) +
          line('M0 -66Q-44 -103 -29 -79Q-18 -68 0 -66Q36 -94 36 -82Q39 -68 0 -66', sand, 6),
        -8,
      ) +
      n(6, (i) => star(rn(320, 452), rn(72, 188), rnd() + 0.62, milk))
    )
  },
  // 同一把伞
  ({
    rn,
    n,
    dot,
    path,
    line,
    g,
    sky,
    plant,
    cat,
    lamp,
    water,
    flock,
    hills,
    red,
    sand,
    ivory,
    lampGlow,
    inkNight,
    heart,
  }) => {
    let o =
      sky('#697895', '#f8a180', 273) +
      dot(310, 156, 68, '#ffd494') +
      flock(314, 65, 0.62) +
      hills(245, '#a26866', '#574b67') +
      water(260, '#b67474', '#46385a', sand, 317) +
      n(146, (i) => line(`M${rn(0, 481)} ${rn(0, 344)}l-2 11`, ivory, 1.1, 0.36)) +
      path('M0 356Q180 299 480 347V400H0Z', '#292d48') +
      lamp(62, 178, 1.46, inkNight, sand) +
      lampGlow(62, 160, 2.22, sand)
    return (
      o +
      g(
        231,
        185,
        1,
        line('M0 -103V141', inkNight, 6) +
          path('M-133 16Q-116 -75 0 -93Q111 -73 133 16Q94 -4 64 16Q33 -5 0 16Q-34 -4 -65 16Q-104 -5 -133 16Z', red) +
          path('M0 -93Q-68 -71 -65 16Q-33 -4 0 16Q33 -5 64 16Q64 -73 0 -93Z', '#fa7255') +
          line('M0 -89V15', '#dc423d', 2) +
          dot(0, -95, 5, inkNight),
        -6,
      ) +
      cat(192, 340, 1.61, inkNight, '', true) +
      cat(262, 350, 1.47, '#ffe4bc', '', true) +
      line('M176 287Q190 296 210 286M248 300Q266 309 277 298', red, 6) +
      heart(228, 219, 0.58, ivory) +
      n(15, (i) => plant(i * 40, 433, 1.25, ['#151e32', '#252747']))
    )
  },
  // 万家灯火
  ({ rn, one, n, rect, dot, path, line, g, cat, milk, gold, red, ivory, inkNight, night, lantern, sparkles }) => {
    const ink = '#311e36'
    let o =
      night('#291e3a', '#bc4c40') +
      sparkles(172, 105, 0.75, gold) +
      sparkles(281, 154, 0.62, ivory) +
      dot(323, 73, 33, milk) +
      path('M0 288Q217 241 480 272V400H0Z', '#c7704a') +
      path('M0 249L166 220L226 236L103 400H0ZM480 253L328 198L278 229L371 400H480Z', '#813a34')
    const gate = g(
      235,
      235,
      1,
      n(2, (i) => rect(-62 + i * 112, -69, 13, 116, red) + rect(-67 + i * 112, 35, 23, 14, ink)) +
        rect(-78, -76, 159, 25, '#99372b') +
        path('M-105 -87Q-36 -72 0 -121Q36 -72 105 -87L78 -67H-78Z', ink) +
        line('M-105 -87Q-36 -72 0 -121Q36 -72 105 -87', gold, 3) +
        lantern(0, -22, 0.57),
    )
    return (
      o +
      gate +
      n(2, (i) =>
        g(
          i === 0 ? 0 : 480,
          0,
          1,
          '<g transform="scale(' +
            (i ? -1 : 1) +
            ' 1)">' +
            path('M0 26L131 161V303L0 397Z', ink) +
            path('M0 66L123 170V301L0 357Z', '#9c3025') +
            n(5, (j) => rect(8 + j * 24, 137 + j * 12, 12, 172 - j * 16, '#ee6f38')) +
            line('M0 76L164 203', ink, 12) +
            lantern(117, 200, 0.64) +
            lantern(65, 127, 0.95) +
            '</g>',
        ),
      ) +
      line('M0 5Q221 108 480 0', ink, 3) +
      n(7, (i) => lantern(17 + i * 75, 26 + Math.sin((i * Math.PI) / 6) * 43, i === 3 ? 0.69 : 0.49)) +
      n(36, (i) => rect(rn(55, 422), rn(289, 400), rn(2, 12), rn(2, 4), one([gold, red, milk]), 1, 0.71)) +
      cat(264, 355, 1.21, inkNight, '', true)
    )
  },
  // 月亮邮局
  ({
    rn,
    n,
    rect,
    dot,
    oval,
    g,
    cloud,
    star,
    leaves,
    cat,
    gold,
    water,
    flock,
    hills,
    sand,
    ivory,
    cup,
    table,
    night,
    lantern,
  }) => {
    const ink = '#18243e'
    const bun = (x, y, s) =>
      g(
        x,
        y,
        s,
        oval(0, 9, 47, 20, '#ae4f23') +
          rect(-46, -4, 92, 14, '#ba5d2c') +
          n(11, (i) => rect(i * 8 - 44, 1 + Math.sin(i * 0.31) * 14, 7, 11, '#e58933', 3)) +
          oval(0, -4, 47, 20, gold) +
          n(10, (i) => oval(34 * Math.sin(i * 0.63), -4 + 13 * Math.cos(i * 0.63), 6, 4, '#bb622c')) +
          oval(0, -4, 20, 9, '#bd6929') +
          star(0, -5, 0.72, sand),
      )
    return (
      night('#0c2547', '#35507a') +
      dot(268, 142, 102, '#ffdf88') +
      dot(268, 142, 96, '#ffeab3') +
      cloud(144, 166, 1.31, '#f5c77d') +
      cloud(269, 107, 1.19, '#ffda8f') +
      flock(211, 78, 0.66, ink) +
      hills(249, '#556383', '#253d66') +
      water(246, '#506488', '#172b4a', sand, 266) +
      n(4, (i) => leaves(i * 49 - 5, 24 - i * 12, 1.34, [ink, '#223753', '#173544'], 48)) +
      n(37, (i) => dot(rn(0, 151), rn(7, 73), rn(1, 3), gold)) +
      table(321, '#703e35', '#432537') +
      oval(249, 367, 111, 24, ivory) +
      bun(213, 347, 0.84) +
      bun(293, 344, 1.12) +
      cup(391, 347, 0.82, ivory) +
      cat(92, 358, 1.43, ink, '', true) +
      lantern(423, 68, 0.98)
    )
  },
  // 树下的礼物
  ({ rn, one, n, rect, dot, path, line, g, sky, star, milk, gold, pine, red, sand, lampGlow, table, whisker }) => {
    const ink = '#142d35'
    const gift = (x, y, s, c, a) =>
      g(
        x,
        y,
        s,
        rect(-37, -34, 74, 36, c) +
          rect(-40, -41, 80, 9, c) +
          rect(-8, -41, 16, 43, a) +
          line('M0 -40C-42 -73 -35 -33 0 -40C33 -74 36 -32 0 -40', a, 4),
      )
    let o =
      sky('#1c3046', '#5f6556') +
      n(4, (i) =>
        g(
          24 + (i % 2) * 67,
          31 + ((i / 2) | 0) * 97,
          1,
          rect(0, 0, 59, 89, '#395470') + n(28, (i) => dot(rn(1, 56), rn(2, 88), rn(1, 2), milk, 0.84)),
        ),
      ) +
      table(296, '#996045', '#623335') +
      rect(182, 182, 181, 125, '#aa6042') +
      rect(339, 164, 160, 137, '#994c37') +
      rect(327, 154, 156, 18, '#5b3630') +
      rect(361, 203, 97, 95, ink, 19) +
      path('M408 292Q372 285 383 242L396 263L414 213Q422 241 430 245Q451 286 408 292Z', '#fe7635') +
      lampGlow(413, 265, 2.46, gold)
    o += g(
      221,
      343,
      1,
      pine(0, 0, 2.46, '#21624d', '#0c4539') +
        n(5, (i) => {
          let w = 34 + i * 12
          return (
            line(`M${-w} ${-218 + i * 44}q${w} ${31 - i * 2} ${2 * w} 0`, gold, 2) +
            n(6, (j) =>
              lampGlow(-w + 0.37 * j * w, -221 + i * 44 + Math.sin((j / 5) * Math.PI) * 13, 0.79, one([gold, red, milk])),
            )
          )
        }) +
        star(0, -288, 2.37, '#ffe994') +
        n(26, (i) => {
          let w = rn(-23, 27) * (i / 11 + 1)
          return dot(w, -234 + i * 7, rn(4, 9), one([gold, red, milk]))
        }),
    )
    return (
      o +
      gift(135, 356, 1.1, red, gold) +
      gift(289, 356, 1.2, milk, red) +
      gift(201, 370, 0.9, '#26806b', sand) +
      whisker(388, 369, 1.16) +
      gift(393, 387, 0.93, '#e57842', red) +
      n(26, (i) => lampGlow(i * 19, 16 + Math.sin(i / 3) * 13, 0.54, sand))
    )
  },
  // 新年的第一刻
  ({ rn, one, n, rect, dot, path, line, g, star, cat, milk, gold, red, sand, ivory, night, sparkles }) => {
    const ink = '#181b3a'
    let o =
      night('#151e42', '#b75a57') +
      sparkles(100, 95, 1.17, gold) +
      sparkles(215, 152, 0.57, '#ffa87b') +
      sparkles(393, 50, 0.85, ivory) +
      sparkles(44, 220, 0.45, '#fa6a53') +
      n(22, (i) => {
        let x = i * 24,
          y = rn(202, 315)
        return (
          rect(x, y, 30, 402 - y, one([ink, '#353053', '#513249'])) +
          n(8, (j) => rect(x + 3 + (j % 2) * 11, y + 6 + ((j / 2) | 0) * 16, 7, 9, one([gold, milk, ink])))
        )
      })
    o += g(
      294,
      244,
      1.23,
      rect(-56, -64, 112, 210, '#793c3f') +
        rect(-42, -9, 84, 151, ink) +
        n(4, (i) => rect(-36 + i * 20, 2, 11, 82, gold, 5)) +
        path('M-71 -69L0 -154L71 -69Z', ink) +
        rect(-67, -72, 134, 84, '#a45338', 4) +
        line('M0 -142V-168', sand, 4) +
        star(0, -176, 0.85, milk) +
        dot(0, -33, 44, ink) +
        dot(0, -33, 38, milk) +
        n(12, (i) => g(0, -33, 1, rect(-1.5, -35, 3, 7, ink), i * 30)) +
        line('M-1 -31V-59M-1 -32L-5 -56', ink, 4) +
        dot(0, -32, 4, red),
    )
    return (
      o +
      path('M0 340L103 299L239 368L352 323L480 359V400H0Z', ink) +
      cat(107, 328, 1.26, '#0d1828', '', true) +
      cat(168, 348, 1, '#0d1828', '', true) +
      n(58, () => g(rn(0, 480), rn(0, 391), 1, rect(0, 0, 3, 8, one([gold, milk, red])), rn(-75, 72)))
    )
  },
  // 纸飞机出发
  ({
    rn,
    one,
    n,
    dot,
    path,
    g,
    sky,
    cloud,
    plant,
    k,
    milk,
    hills,
    cottage,
    red,
    forest,
    salmon,
    sand,
    ivory,
    daisy,
    whisker,
  }) => {
    return (
      sky('#3d84aa', '#ffd797', 337) +
      dot(360, 106, 62, '#ffeaa9') +
      cloud(281, 164, 1.47) +
      cloud(-13, 163, 1.25) +
      cloud(45, 61, 0.69) +
      n(6, (i) => cloud(i * 90 - 41, rn(228, 289), 1.28)) +
      '<path d="M33 367C133 279 335 226 198 192C150 180 125 212 160 225Q189 235 244 177" stroke="#fff0cd" stroke-width="3" fill="none" stroke-dasharray="7 7"/>' +
      hills(326, '#928689', '#52697a') +
      n(13, (i) => cottage(i * 41, 365 + rn(-3, 35), rn(39, 74) / 100, one([salmon, sand, ivory]), one([red, k]))) +
      g(
        234,
        153,
        1.1,
        path('M-91 -23L114 -73L-53 61Z', sand) +
          path('M-91 -23L114 -73L-23 8Z', ivory) +
          path('M-53 61L114 -73L-19 21Z', '#d58957') +
          path('M-19 21L114 -73L13 57Z', milk) +
          path('M-12 28L0 42L67 -34Z', red),
        -4,
      ) +
      path('M0 363Q139 331 234 400H0ZM350 400L480 354V400Z', k) +
      whisker(87, 364, 1.1) +
      n(14, (i) => plant(i * 40, 421, rn(5, 14) / 10, forest)) +
      n(8, (i) => daisy(rn(14, 443), rn(373, 400), rn(4, 10) / 10))
    )
  },
]
