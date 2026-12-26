// 沿海慢车
export default [
  // 渡轮开往南方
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
    cat,
    k,
    milk,
    water,
    flock,
    hills,
    cottage,
    red,
    salmon,
    sand,
    ivory,
  }) => {
    let o =
      sky('#438d9b', '#ffdead', 224) +
      cloud(45, 75, 1.1) +
      cloud(356, 118, 0.9) +
      dot(330, 87, 44, milk) +
      flock(202, 61, 0.86) +
      hills(198, '#aabca1', '#59867c') +
      n(18, (i) => cottage(31 * i, rn(204, 231), rn(2, 5) / 10, one([milk, sand, salmon]), one([red, k]))) +
      water(227, '#65b6ad', '#196777', milk, 340)
    const boat =
      path('M-144 -65H140L105 -9L-109 -8Z', k) +
      path('M-122 -27H119L106 -7H-110Z', red) +
      rect(-105, -101, 210, 37, ivory, 5) +
      rect(-72, -129, 162, 33, ivory, 3) +
      rect(-33, -161, 28, 33, red) +
      rect(-33, -162, 28, 10, k) +
      rect(-115, -103, 234, 6, red) +
      rect(-78, -132, 173, 6, k) +
      line('M48 -132V-181L108 -135M44 -178L-100 -104', k, 2) +
      path('M47 -180l-29 5 29 8Z', red) +
      n(7, (i) => rect(i * 21 - 65, -121, 15, 13, '#477979', 1)) +
      n(10, (i) => rect(i * 20 - 96, -91, 12, 17, k, 3)) +
      n(5, (i) => dot(-74 + 38 * i, -49, 6, ivory)) +
      n(3, (i) => dot(-75 + i * 74, -69, 10, k) + dot(-75 + i * 74, -69, 5, sand)) +
      path('M-158 -3Q-144 -31 -103 -13Q-24 -2 96 -15Q144 -33 152 -12L175 -6H74L56 -1Z', ivory)
    return (
      o +
      g(228, 297, 0.98, boat) +
      line('M20 306Q214 294 437 309M102 317H289M152 326H258', ivory, 2, 0.8) +
      rect(0, 376, 480, 24, '#624539') +
      n(4, (i) =>
        g(
          13 + i * 156,
          356,
          1,
          rect(-14, -20, 28, 64, '#503830') +
            oval(0, -20, 14, 5, '#e6a866') +
            n(4, (j) => rect(-17, 2 + 4 * j, 34, 3, '#cb9e62', 1)),
        ),
      ) +
      n(3, (i) => line(`M${13 + i * 156} 356q78 59 156 0`, sand, 5)) +
      cat(431, 380, 0.89, k, '', true)
    )
  },
  // 风车岛
  ({
    rn,
    n,
    rect,
    dot,
    path,
    g,
    sky,
    cloud,
    plant,
    k,
    milk,
    gold,
    water,
    flock,
    hills,
    sail,
    cottage,
    red,
    forest,
    sand,
    ivory,
    bouquet,
    daisy,
  }) => {
    const fan = g(
      0,
      0,
      1,
      n(4, (i) =>
        g(
          0,
          0,
          1,
          rect(-3, -106, 6, 111, k) +
            path('M2 -102H24L16 -30H2Z', milk) +
            n(5, (j) => rect(2, -96 + 13 * j, 20 - j * 1.6, 2, '#b77443')),
          30 + i * 90,
        ),
      ) +
        dot(0, 0, 12, red) +
        dot(0, 0, 5, gold),
    )
    let o =
      sky('#418cba', '#fbe4a3', 273) +
      cloud(-15, 69, 1.42) +
      cloud(153, 121, 0.8) +
      cloud(376, 61, 1) +
      flock(51, 117, 0.86) +
      hills(251, '#87ac9f', '#427778') +
      water(249, '#5dbcb9', '#236a89') +
      sail(76, 292, 0.66) +
      sail(150, 262, 0.34) +
      path('M0 375Q141 305 243 287Q398 252 480 277V400H0Z', '#87aa55') +
      path('M89 400C128 321 292 341 293 278L320 266Q333 312 248 334T168 400Z', sand)
    return (
      o +
      g(
        306,
        279,
        1,
        path('M-40 -143L-62 0H58L36 -143Z', ivory) +
          path('M14 -142L8 0H58L36 -143Z', '#eeb78b') +
          path('M-53 -139Q0 -235 51 -139Z', red) +
          rect(-16, -50, 29, 50, '#226c83', 10) +
          rect(-7, -91, 12, 18, '#266985') +
          g(0, -150, 1, fan),
      ) +
      cottage(421, 268, 0.89) +
      n(22, () => {
        let x = rn(-10, 490),
          y = rn(305, 417)
        return x < 213 && x > 39 ? '' : plant(x, y, 0.58, forest)
      }) +
      bouquet(47, 395, 1.4) +
      bouquet(432, 393, 1.75) +
      n(13, () => daisy(rn(301, 463), rn(325, 410), rn(4, 10) / 10))
    )
  },
  // 彩帆赛
  ({ rn, n, dot, path, line, g, txt, sky, cloud, k, milk, water, flock, hills, sail, red, sand, ivory, flagLine }) => {
    let o =
      sky('#51b9bd', '#fff2be', 181) +
      dot(130, 78, 50, '#ffdb71') +
      cloud(-26, 114, 1.58) +
      cloud(320, 92, 0.8) +
      flock(217, 55, 0.91) +
      hills(200, '#a0bbb2', '#477c7c') +
      water(203, '#43bbc1', '#184f6b', ivory, 126)
    const colors = [milk, '#f9b24a', '#ec5c3c', '#f9dd80', '#287589']
    return (
      o +
      sail(185, 224, 0.5) +
      sail(409, 214, 0.46, red) +
      sail(227, 208, 0.25, sand) +
      sail(35, 242, 0.55) +
      sail(123, 282, 1.22, '#ffb638') +
      sail(385, 293, 1.27, ivory, red) +
      g(
        268,
        345,
        1.16,
        sail(0, 0, 2.08, red) +
          path('M-12 -212L-91 -37H-12Z', ivory) +
          path('M-12 -172L-47 -93H-12Z', '#ffc04a') +
          txt(-38, -48, 23, '07', k),
      ) +
      n(7, () => {
        let x = rn(0, 448)
        return line(`M${x} ${rn(347, 397)}l22 -3 28 1`, '#87dddb', 3)
      }) +
      flagLine(-32, -15, 1, colors) +
      flagLine(268, -20, 0.95, colors)
    )
  },
  // 柠檬阳台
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
    leaves,
    cat,
    k,
    milk,
    gold,
    water,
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
  }) => {
    const lemon = (x, y, s) =>
      g(
        x,
        y,
        s,
        oval(0, 0, 14, 19, '#ffc42f') +
          oval(-4, -2, 9, 14, '#ffdd47') +
          oval(7, -16, 11, 4, '#3f733b') +
          dot(-8, -4, 2, milk),
        rn(-51, 36),
      )
    let o =
      sky('#58b4cc', milk, 163) +
      cloud(232, 60, 1) +
      flock(138, 64, 0.62) +
      hills(148, '#66a9a5', '#427f85') +
      water(167, '#60cdc1', '#198292') +
      sail(237, 221, 0.61) +
      sail(172, 202, 0.39) +
      path('M285 272L357 151L480 136V303Z', '#37555c') +
      n(14, (i) =>
        cottage(
          369 + (i % 5) * 36 - ((i / 5) | 0) * 17,
          168 + ((i / 5) | 0) * 38,
          rn(36, 56) / 100,
          one([salmon, ivory, sand]),
          red,
        ),
      )
    o +=
      rect(0, 282, 480, 118, '#f1ab66') +
      n(10, (i) => rect(i * 53 - 3, 249, 11, 63, '#1e5963')) +
      rect(0, 241, 480, 8, '#1c465a') +
      path('M0 301H480V400H0Z', '#de894f') +
      path('M0 292L284 317L176 400H0Z', '#bb6441') +
      rect(0, 0, 61, 320, '#efa373') +
      path('M34 320V80Q130 -24 302 -18H0V320Z', ivory) +
      rect(422, 0, 58, 283, salmon)
    o +=
      oval(283, 388, 166, 83, ivory) +
      oval(279, 361, 86, 22, '#6faaa7') +
      oval(279, 356, 81, 18, '#2a6981') +
      n(7, (i) => g(286 + Math.cos(i) * 56, 345 + Math.sin(i) * 7, 1, lemon(0, 0, 0.91))) +
      g(
        191,
        346,
        1,
        path('M-22 -76H23L17 0H-18Z', '#bde7dc') +
          path('M-18 -56H19L14 -4H-15Z', '#f8b238') +
          line('M6 -12L13 -89L39 -102', red, 4) +
          dot(-17, -65, 16, '#ffcd2f') +
          dot(-17, -65, 11, milk) +
          dot(-17, -65, 8, gold) +
          line('M-9 -50L-7 -21', ivory, 4),
      )
    return (
      o +
      path('M-10 306Q84 145 64 25L177 0Q77 61 92 144L137 89L160 98L88 201L44 308Z', '#734531') +
      n(9, (i) => leaves(i * 36 - 32, 36 + Math.sin(i) * 22, 1.1, forest, 50)) +
      n(4, (i) => leaves(35 + i * 16, 47 + i * 46, 1.02, forest)) +
      n(16, (i) => lemon(i < 9 ? i * 31 : rn(2, 115), i < 9 ? rn(7, 91) : rn(95, 237), rnd() * 0.35 + 0.8)) +
      bouquet(453, 301, 1.6) +
      cat(110, 325, 1.32, k, '', true)
    )
  },
  // 浅海来客
  ({ rnd, rn, one, n, dot, oval, path, line, g, sky, plant, k, milk, gold, ivory }) => {
    const turtle = (x, y, s, a) =>
      g(
        x,
        y,
        s,
        path(
          'M-27 -24Q-39 -76 -84 -68Q-79 -45 -57 -18L-82 23Q-105 48 -99 60Q-65 64 -29 29ZM33 18Q77 112 97 97Q96 74 68 13Z',
          '#153f43',
        ) +
          oval(86, -11, 29, 21, '#5c9869') +
          dot(97, -15, 4, k) +
          dot(99, -16, 1.5, milk) +
          oval(0, 0, 84, 45, '#aac678') +
          oval(0, -5, 78, 41, '#214f4b') +
          n(5, (i) =>
            g((i - 2) * 27, -7, 1, path('M-12 -12L-14 10L0 18L12 8L11 -12L-1 -20Z', one(['#57977e', '#52836a', '#777d44']))),
          ) +
          n(5, (i) => g(-49 + i * 25, 16 - Math.abs(i - 2) * 2, 0.81, path('M-12 5L3 -5L14 2L8 15L-7 15Z', '#80a872'))) +
          path('M-37 9Q-62 28 -106 80Q-63 87 -12 23Z', '#639773') +
          n(13, () => dot(rn(-24, 14), rn(-22, 4), 2, '#c0cc81')) +
          path('M-82 2L-125 14L-81 16Z', '#537f63'),
        a,
      )
    const coral = (x, y, s, c) =>
      g(
        x,
        y,
        s,
        line(
          'M0 0Q11 -38 0 -87M5 -27Q-39 -30 -35 -68M3 -49Q41 -52 36 -96M-31 -48Q-56 -52 -53 -66M30 -66Q55 -74 52 -87',
          c,
          10,
        ),
      )
    return (
      sky('#58d6c9', '#0d4164') +
      n(32, () => path(`M${rn(-4, 638)} 0l${rn(1, 40)} 0 -195 319Z`, ivory, 0.055)) +
      n(96, () => oval(rn(0, 486), rn(-5, 34), rn(3, 26), 2, milk, 0.42)) +
      n(28, () =>
        g(rn(4, 471), rn(42, 293), rn(4, 13) / 10, oval(0, 0, 11, 5, '#197681') + path('M-9 0l-8 -6v12Z', '#18667d')),
      ) +
      turtle(386, 85, 0.39, -12) +
      turtle(220, 176, 1.23, -14) +
      n(15, (i) => dot(350 + rn(0, 38), 115 - i * 7, rn(2, 5), ivory, rnd() * 0.52)) +
      path('M0 252Q89 285 135 344Q228 399 302 334T480 265V400H0Z', '#0b364a') +
      n(18, (i) => plant(i * 30, 409, rn(16, 27) / 10, ['#086376', '#288484', '#0e4557'])) +
      coral(81, 402, 1.38, '#f08362') +
      coral(384, 399, 1.12, '#f2a346') +
      coral(463, 406, 1.85, '#e16053') +
      n(12, () =>
        g(
          rn(76, 408),
          rn(264, 361),
          rn(5, 14) / 10,
          oval(0, 0, 13, 6, '#f2b539') + path('M10 0l9 5v-10Z', gold) + dot(-6, -1, 2, k),
          -17,
        ),
      )
    )
  },
  // 临海公路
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
    gold,
    water,
    flock,
    hills,
    sail,
    red,
    forest,
    sand,
    ivory,
    bouquet,
  }) => {
    let o =
      sky('#598cb2', '#ffce93', 230) +
      dot(355, 100, 50, '#ffe8bd') +
      cloud(30, 102, 1.32) +
      cloud(280, 157, 0.85) +
      flock(219, 96, 0.82) +
      hills(211, '#958d9c', '#686981') +
      water(219, '#65aea7', '#2e6276', milk, 352) +
      sail(404, 262, 0.54) +
      path('M0 117L77 168L189 230L117 263L480 292V400H0Z', '#405753') +
      path('M0 239L480 312V399L0 319Z', '#bb966b') +
      path('M0 253L480 319V384L0 314Z', '#765d59') +
      line('M0 292L480 353', sand, 2)
    const bus =
      path('M-109 -10V-76Q-109 -94 -87 -94H75Q96 -94 108 -62L119 -44V-10Z', ivory) +
      path('M-109 -50H108L119 -44V-10H-109Z', red) +
      n(5, (i) => rect(-99 + 34 * i, -83, 29, 30, '#214855', 3) + path(`M${i * 34 - 96} -81h23l-20 25h-3Z`, '#6aa0a1')) +
      path('M74 -83H81L101 -54H74Z', k) +
      rect(-89, -107, 99, 12, '#61463b', 4) +
      rect(-74, -118, 58, 18, gold, 3) +
      n(2, (i) => rect(-66 + 36 * i, -119, 4, 24, k)) +
      line('M-108 -30H114', ivory, 3) +
      n(
        2,
        (i) => dot(-66 + i * 145, -12, 20, k) + dot(-66 + i * 145, -12, 10, ivory) + dot(-66 + i * 145, -12, 5, '#997f6b'),
      ) +
      rect(109, -43, 8, 14, milk, 3) +
      txt(31, -65, 11, '12', milk)
    return (
      o +
      g(204, 301, 1.09, bus, 8) +
      rect(48, 35, 8, 224, k) +
      rect(13, 69, 81, 6, k) +
      line('M0 39Q92 108 490 5M0 77Q118 136 500 58', k, 2) +
      n(11, (i) => plant(i * 51, 408, rn(6, 17) / 10, forest)) +
      bouquet(90, 404, 1.4) +
      bouquet(394, 418, 0.92)
    )
  },
  // 港湾的灯
  ({
    rnd,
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
    plant,
    cat,
    lamp,
    milk,
    water,
    constellations,
    hills,
    sail,
    lampGlow,
  }) => {
    const ink = '#152d49',
      warm = '#ffd071'
    const house = (x, y, s, c) =>
      g(
        x,
        y,
        s,
        rect(-25, -101, 50, 102, c) +
          path('M-32 -100L0 -140L31 -100Z', ink) +
          dot(0, -99, 6, warm) +
          n(6, (i) => rect(-17 + (i % 2) * 21, -85 + Math.floor(i / 2) * 25, 11, 16, one([warm, warm, ink]))) +
          rect(-31, -13, 61, 5, '#524056'),
      )
    let o =
      sky('#153457', '#ee8367', 230) +
      constellations(58) +
      dot(318, 84, 37, milk) +
      cloud(343, 112, 0.66, '#cb8490') +
      hills(208, '#845779', '#433d5e') +
      n(18, (i) => house(i * 31, 243, rn(2, 7) / 10, one(['#a54950', '#78506c', '#2a4965']))) +
      n(9, (i) => house(i * 58, 253, rn(57, 132) / 100, one(['#9c4e52', '#454365', '#2d5a65', '#824264']))) +
      water(250, '#835970', '#152d48', warm, 318)
    return (
      o +
      n(65, () => rect(rn(0, 475), rn(250, 316), rn(2, 16), rn(2, 4), warm, 1, rnd() * 0.9)) +
      sail(229, 309, 0.91, '#f39367', ink) +
      path('M0 328Q123 301 267 404H0Z', ink) +
      lamp(56, 221, 1.2, ink, warm) +
      lampGlow(56, 201, 1.4, warm) +
      line('M0 10Q288 121 480 23', ink, 3) +
      n(13, (i) => {
        const t = i / 12
        return lampGlow(576 * t * (1 - t) + 480 * t * t, 10 + 222 * t * (1 - t) + 13 * t * t + 7, 1.04, warm)
      }) +
      cat(135, 350, 1.33, '#122335', '', true) +
      cat(201, 379, 0.94, '#122335', '', true) +
      n(6, (i) => plant(i * 63 - 30, 429, 1.4, [ink, '#0c2034']))
    )
  },
]
