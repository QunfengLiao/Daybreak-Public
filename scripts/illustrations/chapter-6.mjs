// 四季风物
export default [
  // 春山来信
  ({ rn, one, n, rect, dot, oval, path, line, g, sky, cloud, leaves, cat, k, water, flock, hills, red, ivory }) => {
    let petals = ['#fad1c1', '#f49e91', '#ffead7', '#ef887e']
    return (
      sky('#76bbc1', '#fff1cd', 180) +
      dot(232, 100, 46, '#ffedc0') +
      cloud(44, 98, 1.2) +
      cloud(296, 133, 1.04) +
      flock(139, 58, 0.59) +
      path('M0 212L162 155L181 133L213 94H245L322 169L415 213Z', '#7397af') +
      path('M170 147L213 94H245L301 149L268 133L243 134L230 112L208 136L205 124Z', ivory) +
      hills(214, '#86a597', '#577d69') +
      water(244, '#9fd2c5', '#538b91', ivory, 240) +
      path('M0 302H480V317H0Z', '#973531') +
      n(12, (i) => rect(14 + 42 * i, 275, 7, 40, '#b34b37')) +
      line('M0 280H480', red, 5) +
      cat(298, 303, 0.85, k, '', true) +
      n(32, (i) => g(rn(-3, 490), rn(0, 390), 1, oval(0, 0, 6, 2.8, one(petals)), rn(0, 163))) +
      path('M14 400L49 181L18 48H43L74 113L145 14H175L78 172L53 400Z', '#532f37') +
      n(11, (i) => leaves(i < 6 ? i * 47 : rn(-26, 63), i < 6 ? rn(-16, 47) : rn(65, 219), 1.43, petals, 57)) +
      n(7, (i) => leaves(rn(358, 485), rn(-20, 54), 1.04, petals, 47)) +
      n(9, (i) => leaves(i * 72 - 9, rn(395, 440), 1.32, ['#367456', '#668c47', '#8eb256'], 41))
    )
  },
  // 谷雨茶田
  ({ rnd, rn, n, path, line, sky, cloud, plant, milk, pine, flock, hills, cottage, forest, daisy }) => {
    let o =
      sky('#6bada6', '#fff4da', 193) +
      hills(164, '#9cbab0', '#78a494') +
      cloud(-23, 168, 1.4) +
      cloud(236, 142, 1.35) +
      flock(176, 109, 0.64) +
      hills(239, '#699367', '#386959') +
      n(7, (i) => pine(286 + i * 21, 238 + rn(-4, 8), rn(6, 11) / 10)) +
      cottage(260, 231, 1.03, milk, '#3a5d58') +
      path('M0 155Q208 233 480 254V400H0Z', '#aabb58')
    return (
      o +
      n(
        5,
        (i) =>
          line(`M-72 ${178 + 35 * i}Q102 ${255 + 24 * i} 330 ${252 + i * 39}T580 298`, '#42834c', 20) +
          line(`M-72 ${177 + 35 * i}Q102 ${246 + 24 * i} 330 ${246 + i * 39}T580 298`, '#d1d266', 5),
      ) +
      path('M-40 424Q236 286 480 236V400Z', '#9eb34d') +
      n(
        5,
        (i) =>
          line(`M${-26 + 117 * i} 430Q${107 + 81 * i} ${346 + i * 12} 486 ${252 + i * 31}`, '#286748', 26) +
          line(`M${-26 + 117 * i} 421Q${107 + 81 * i} ${335 + i * 12} 486 ${243 + i * 31}`, '#74a750', 9),
      ) +
      n(153, () => line(`M${rn(0, 489)} ${rn(0, 405)}l-5 12`, milk, 1.4, rnd() * 0.61)) +
      plant(17, 405, 2.03, forest) +
      plant(461, 407, 2.3, forest) +
      n(13, (i) => daisy(i < 6 ? rn(5, 64) : rn(417, 469), rn(353, 406), rnd() + 0.37))
    )
  },
  // 荷塘风起
  ({ rn, one, n, dot, oval, path, line, g, sky, k, milk, gold, red, ivory }) => {
    const koi = (x, y, s, a) =>
      g(
        x,
        y,
        s,
        path(
          'M-8 74Q-52 74 -34 137L0 95L37 135Q56 97 12 77L13 42Q59 21 41 -14L18 4H-19L-46 -13Q-57 18 -14 43Z',
          ivory,
          0.84,
        ) +
          path('M0 94Q-12 46 -28 -6C-56 -101 38 -104 32 -20Q21 23 0 94Z', ivory) +
          path('M-29 -48Q0 -70 32 -41Q33 12 5 -8Q-26 0 -29 -48ZM-13 30Q23 4 13 34L0 55Z', red) +
          dot(-22, -46, 3, k) +
          dot(23, -46, 3, k) +
          path('M-13 -5L-7 -34L9 -23L4 61Z', milk, 0.67),
        a,
      )
    const lotus = (x, y, s) =>
      g(
        x,
        y,
        s,
        n(7, (i) => g(0, 0, 1, path('M0 0Q-24 -23 0 -53Q24 -21 0 0Z', i % 2 ? '#ffdfcd' : '#ff9f98'), i * 24 - 72)) +
          oval(0, 0, 14, 5, gold),
      )
    const pad = (x, y, s) =>
      g(
        x,
        y,
        s,
        path('M0 0L51 -19A55 55 0 1 0 51 19Z', one(['#79a455', '#448354', '#267161'])) +
          n(9, (i) => g(0, 0, 1, line('M0 0H47', '#b5d277', 1.4, 0.58), i * 38 + 29)) +
          dot(-10, 12, 4, milk, 0.56),
        rn(-136, 161),
      )
    return (
      sky('#308981', '#103f53') +
      n(33, (i) => oval(rn(0, 502), rn(0, 400), rn(7, 26), 2, '#7ad1bc', 0.43)) +
      koi(183, 143, 1.28, 29) +
      koi(292, 234, 0.91, 201) +
      n(17, (i) => pad(i < 8 ? rn(-32, 72) : rn(399, 511), rn(-24, 404), rn(6, 17) / 10)) +
      pad(171, 374, 1.37) +
      pad(282, 5, 1.06) +
      lotus(77, 121, 1.52) +
      lotus(399, 300, 1.43) +
      lotus(139, 389, 0.82) +
      n(8, (i) => line(`M${201 + i * 9} ${108 + i * 9}a32 9 0 0 1 40 -4`, ivory, 1, 0.42))
    )
  },
  // 蝉鸣的午后
  ({
    rn,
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
    milk,
    gold,
    water,
    hills,
    red,
    forest,
    sand,
    ivory,
    table,
  }) => {
    const melon = (x, y, s, a = 0) =>
      g(
        x,
        y,
        s,
        path('M-87 0A87 87 0 0 0 87 0Z', '#2a694b') +
          path('M-79 0A79 79 0 0 0 79 0Z', '#eff1ab') +
          path('M-72 0A72 72 0 0 0 72 0Z', '#f15f4c') +
          n(7, (i) => g(0, 0, 1, oval(0, 47, 2.6, 5, k), i * 24 - 72)) +
          n(5, (i) => g(0, 0, 1, oval(0, 23, 2, 3, k), i * 30 - 60)),
        a,
      )
    return (
      sky('#6dbfb9', '#f9efc1', 170) +
      cloud(-21, 101, 1.42) +
      cloud(251, 70, 1.27) +
      hills(194, '#85ac7b', '#527e53') +
      water(222, '#97c7a0', '#3a8273') +
      n(7, (i) => leaves(i * 60 - 8, rn(-46, 29), 1.49, forest, 62)) +
      n(10, (i) => rect(5 + 51 * i, 215, 9, 73, '#93542b')) +
      rect(0, 204, 480, 16, '#87462a') +
      table(275, '#eab67a', '#a76441') +
      oval(201, 329, 157, 47, milk) +
      oval(199, 327, 142, 37, '#5f9a88') +
      melon(269, 268, 0.91, -16) +
      melon(154, 262, 1, 15) +
      melon(195, 303, 0.57, 3) +
      g(
        382,
        318,
        1,
        rect(-33, -92, 64, 95, '#ebffec', 9, 0.72) +
          rect(-28, -76, 54, 74, '#efa434', 7) +
          line('M-9 -14L17 -122H49', red, 5) +
          dot(7, -78, 21, sand) +
          dot(7, -78, 17, gold),
      ) +
      g(
        346,
        0,
        1,
        line('M0 0V80', k, 1.6) +
          dot(0, 92, 24, '#a4e8dc', 0.7) +
          line('M0 93V152', k, 1.4) +
          path('M-8 129Q10 155 -3 186L10 191Q29 147 8 129Z', red) +
          line('M-19 101H18', ivory, 2),
      ) +
      n(6, (i) => plant(452 + i * 16, 412, rn(10, 23) / 10, forest))
    )
  },
  // 秋天的站台
  ({ rn, one, n, rect, dot, oval, path, line, g, sky, leaves, cat, lamp, k, milk, flock, hills, red, sand, book }) => {
    const trees = ['#eb9937', '#c85c2e', '#fcbd3d', '#e37827', '#d4562a']
    let o =
      sky('#609fa5', '#f9e3aa', 230) +
      dot(259, 99, 44, milk) +
      flock(176, 86, 0.75) +
      hills(193, '#a2876b', '#87634e') +
      n(14, (i) => leaves(i * 40, 209 + rn(-29, 24), 1.42, trees, 67)) +
      rect(0, 235, 480, 165, '#c38250') +
      rect(0, 274, 480, 126, '#e5ba78') +
      path('M80 301L225 239H237L105 301Z', '#a0553b') +
      line('M0 248H480M0 268H480', k, 5)
    o += g(
      223,
      350,
      1,
      oval(12, 4, 151, 11, '#9b6741', 0.71) +
        n(2, (i) => rect(-97 + i * 186, -85, 11, 89, k, 3)) +
        n(3, (i) => rect(-123, -75 + i * 14, 246, 12, '#a34a2a', 3)) +
        rect(-127, -23, 254, 13, '#81452e', 3) +
        cat(23, -17, 1.11, k, '', true) +
        line('M11 -52Q24 -49 32 -56', red, 4) +
        g(-72, -31, 0.26, book(0, 0, 1), -2),
    )
    return (
      o +
      lamp(407, 139, 1.6, k, sand) +
      path('M0 371L35 165L1 64L40 44L57 158L90 107L144 43L161 63L75 208L53 375Z', '#64392d') +
      n(22, (i) => leaves(i < 15 ? rn(-47, 137) : rn(0, 459), i < 15 ? rn(-3, 145) : rn(-19, 26), 1.42, trees, 42)) +
      n(79, (i) =>
        g(rn(0, 480), i < 38 ? rn(72, 327) : rn(324, 400), 1, oval(0, 0, rn(4, 9), rn(2, 4), one(trees)), rn(-61, 60)),
      )
    )
  },
  // 霜落柿子红
  ({ rnd, rn, one, n, dot, oval, path, line, g, sky, cat, k, hills, cottage, ivory }) => {
    const fruit = (x, y, s) =>
      g(
        x,
        y,
        s,
        line('M0 -9V-35', '#592f2c', 3) +
          oval(0, 0, 22, 18, '#d64422') +
          oval(-3, -3, 16, 14, '#f86c25') +
          path('M-15 -10L-8 -18L0 -15L8 -21L16 -11L0 -13Z', '#614d2c') +
          path('M-19 -10Q1 -28 20 -11Q10 -16 -2 -9Z', ivory) +
          dot(-12, -5, 3, '#ffb36b'),
      )
    return (
      sky('#87b2be', '#efdfca', 254) +
      dot(366, 175, 54, ivory) +
      hills(265, '#93a1af', '#57727a') +
      n(5, (i) => cottage(i * 122, 332, rn(10, 16) / 10, one([ivory, '#c7d8d6']), '#394752')) +
      path('M0 293Q206 338 480 319V400H0Z', '#eceddf') +
      path('M0 328Q171 353 215 400H0ZM278 400L480 354V400Z', '#b9cdd2') +
      path(
        'M0 368L44 243L25 70L0 48V9L79 72L91 183L178 112L196 22L217 0L214 54L391 3H480L328 58L217 87L133 190L301 146L357 90L373 102L309 170L128 220L82 279L69 371Z',
        '#60413a',
      ) +
      line(
        'M14 171L64 108L143 77L171 15M161 181L270 43L349 46M62 275L205 234L304 248L411 222M328 58L415 92L480 87',
        '#60413a',
        8,
      ) +
      fruit(344, 81, 1.28) +
      fruit(382, 112, 0.98) +
      fruit(327, 195, 1.1) +
      fruit(273, 206, 0.83) +
      fruit(136, 118, 0.96) +
      fruit(417, 126, 1.07) +
      fruit(252, 275, 0.79) +
      fruit(214, 265, 0.84) +
      cat(172, 361, 0.93, k, '', true) +
      n(118, (i) => dot(rn(0, 480), rn(0, 400), rnd() * 2.6, ivory, 0.77))
    )
  },
  // 雪落小镇
  ({ rnd, rn, n, rect, dot, oval, path, line, g, lamp, gold, pine, firs, hills, cottage, ivory, moon, lampGlow, night }) => {
    const ink = '#1a3850'
    const chalet = (x, y, s) =>
      g(
        x,
        y,
        s,
        cottage(0, 0, 1, '#a6493b', ink, '#ffd272') +
          line('M-51 -56L-18 -86L24 -86L56 -55', ivory, 7) +
          rect(-41, -7, 17, 17, ivory, 4) +
          lampGlow(-18, -51, 1, '#fbc475'),
      )
    return (
      night('#18304f', '#6488a1') +
      moon(120, 91, 40, '#294462') +
      hills(216, '#45738b', '#315470') +
      firs(-14, 274, 524, 51, 0.94, [ink, '#21475d']) +
      path('M0 243Q169 233 480 263V400H0Z', '#82a9be') +
      chalet(90, 270, 1.04) +
      chalet(373, 256, 0.84) +
      chalet(248, 281, 1.57) +
      path('M0 262Q166 306 253 282T480 287V400H0Z', '#dbe4dc') +
      path('M0 360Q220 405 480 270V400H0Z', '#9cbacb') +
      path('M120 399Q143 355 192 282H218L199 399Z', '#fbc783', 0.64) +
      n(14, (i) => oval(187 - i * 3.6 + Math.sin(i * 3) * 7, 305 + i * 7, 4, 1.9, '#698699')) +
      lamp(112, 210, 1.13, ink, gold) +
      lampGlow(112, 195, 1.44, '#ffd961') +
      pine(423, 386, 2.4, ink) +
      pine(21, 373, 1.64, ink) +
      path('M0 381Q118 349 227 400H0ZM245 410Q428 338 480 359V410Z', '#edf4ea') +
      n(207, (i) => dot(rn(0, 480), rn(0, 400), rn(4, 31) / 10, ivory, rnd() * 0.78 + 0.2))
    )
  },
]
