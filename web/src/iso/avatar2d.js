// Flat view of the same toy costumes used by people.js. The wardrobe
// preview and the compatibility renderer share the same colours and poses.
const milk = '#fff7df',
  gold = '#ffbd37',
  ink = '#321f39',
  red = '#ec2938',
  brown = '#813929'
const hairColors = ['#fff8ed', '#993c20', '#382c42', '#ffb64e']
const uniforms = [
  [red, milk, '#058560', '#9d1937', ink],
  ['#078863', red, '#ae1932', milk, brown],
  ['#3359af', '#192c59', brown, '#192c59', brown],
  ['#be5b39', milk, '#f7a573', '#554165', brown],
  ['#a43380', '#ffabcf', '#ffda96', '#55296d', ink],
  ['#20bad4', '#154c91', '#ffa130', '#263c77', '#154c91'],
  ['#573987', '#2d184a', milk, '#382150', '#261734'],
  ['#13795e', '#152e3e', milk, '#193345', '#402230'],
  ['#64bbff', '#f0fcff', '#89bbff', '#c4f5ff', '#506bc7'],
]
const paths = new Map()
function path(d) {
  if (!paths.has(d)) paths.set(d, new Path2D(d))
  return paths.get(d)
}
const sides = [-1, 1]
const { cos, PI, sin, abs, min, max } = Math

export function drawAvatar(c, x, y, height, look = {}, motion = {}) {
  if (height <= 0) return
  const { gender = 1, hair = 0, outfit = 0 } = look
  const [coat, cuff, glove, trousers, shoe] = uniforms[outfit]
  const female = gender === 1
  const beard = outfit === 0 && !female
  const hairColor = hairColors[hair]
  const skin = female ? '#ffc193' : '#ffb681'
  const { yaw = PI / 4, speed = 0, stride = 0, air = false, wave = 0, hero = false } = motion
  const held = min(1, max(0, motion.lift ?? 0))
  const seat = min(1, max(0, motion.seated ?? 0)) * (1 - held)
  const free = 1 - seat - held
  const t = motion.t ?? (seat || held ? performance.now() * 0.001 : 0)
  const dangle = held * sin(3.71 * t + 0.51)
  const sway = held * 0.093 * sin(3.71 * t)
  const direction = sin(yaw - PI / 4)
  const front = cos(yaw - PI / 4)
  const showFace = front > -0.18
  const moving = min(speed / 1.1, 1)
  const cycle = (2 * PI * stride) / 1.56
  const swing = (air ? 0.72 : sin(cycle) * moving) * free
  const bob = air ? 0 : cos(2 * cycle) * moving * 3 * free
  const scale = height / 200
  c.save()
  c.translate(x, y)
  if (motion.lean) c.rotate(motion.lean)
  c.scale(scale, scale)
  c.lineJoin = 'round'
  c.lineCap = 'round'
  c.strokeStyle = '#ffe6a6'
  c.lineWidth = max(8.7, 3.5 / scale)
  let outline = hero
  function paint(color, shape) {
    if (outline) {
      if (shape) c.stroke(shape)
      else c.stroke()
      return
    }
    c.fillStyle = color
    if (shape) c.fill(shape)
    else c.fill()
  }
  function oval(color, x, y, rx, ry = rx, angle = 0) {
    c.beginPath()
    c.ellipse(x, y, rx, ry, angle, 0, 2 * PI)
    paint(color)
  }
  function bar(color, x, y, w, h, r = 4) {
    c.beginPath()
    c.roundRect(x, y, w, h, r)
    paint(color)
  }
  function shade(color, x, y, r) {
    if (outline || height < 36) return color
    const light = c.createRadialGradient(x - r * 0.25, y - r * 0.28, 0, x, y, r)
    light.addColorStop(0, color)
    light.addColorStop(0.63, color)
    light.addColorStop(1, color + '00')
    return light
  }

  // Small NPCs share the silhouettes; reserve shading for near views.
  function rounded(color, x, y, r, shadow = '#421427') {
    if (outline || height < 54) return color
    const tone = c.createRadialGradient(x - r * 0.24, y - r * 0.35, 0, x, y, r)
    tone.addColorStop(0, color)
    tone.addColorStop(0.62, color)
    tone.addColorStop(1, shadow)
    return tone
  }
  function fold(base, y, h) {
    if (outline || height < 54) return base
    const g = c.createLinearGradient(0, y, 0, y + h)
    g.addColorStop(0, base)
    g.addColorStop(0.38, base)
    g.addColorStop(1, '#50243a')
    return g
  }
  function segment(x, y, endX, endY) {
    c.save()
    c.translate(x, y)
    c.rotate(Math.atan2(x - endX, endY - y))
    bar(trousers, -10, -10, 20, 20 + Math.hypot(endX - x, endY - y), 10)
    c.restore()
  }
  function legs(s) {
    const shift = direction * swing * s * 23
    const lift = air ? 10 + s * 5 : 13 * moving * max(0, s * cos(cycle)) ** 2
    c.save()
    c.translate(s * (14 - abs(direction) * 7) + shift * 0.35, bob)
    if (seat || held) {
      const kick = seat * s * sin(t * 3.3)
      // Project hip, knee and ankle from the same side-on pose as the mesh.
      const kneeX = direction * (seat * 28 + held * 3 + s * dangle * 3.5)
      const kneeY = -30 + seat * (-15 + front * 6)
      const ankleX = direction * (seat * 33 + kick * 3 + s * dangle * 8) + shift * 0.28
      // Feet pointing away recede behind the seat instead of covering it.
      const ankleY = -16 - lift * free - seat * (14 - 6 * front + 29 * max(0, -front)) - kick * 2 + held * 3
      segment(0, -45, kneeX, kneeY)
      segment(kneeX, kneeY, ankleX, ankleY)
      c.translate(ankleX, ankleY)
      c.rotate(direction * (0.37 * held - 0.23 * seat - 0.12 * kick - 0.13 * s * dangle))
      c.translate(0, 16)
    } else {
      c.rotate(-shift * 0.013)
      bar(trousers, -10, -55, 20, 40 - lift, 8)
      if (outfit === 1) bar(red, -10, -36, 20, 6)
      c.translate(shift * 0.28, -lift - bob)
    }
    bar(shoe, -12, -26, 24, 24, 7)
    bar(outfit === 0 ? '#613343' : cuff, -13, -26, 26, 5)
    oval(rounded(shoe, 4 * direction, -10, 15, '#2a1424'), 4 * direction, -10, 13.5, 10)
    bar('#78472d', -13 + direction * 4, -7, 26, 5, 2)
    bar('#281828', -13 + direction * 4, -5, 26, 5, 2)
    c.restore()
  }
  function arm(s) {
    c.save()
    c.translate(25 * s * (1 - 0.78 * abs(direction) * seat), -85)
    c.scale(1, 1 - 0.139 * seat * abs(front))
    const hello = s === 1 ? min(1, wave) * (1 - held) : 0
    const active = -s * (0.24 + (air ? 1.02 : 0)) * free + direction * swing * s * 0.6
    const rest =
      seat * (0.176 * s - 0.814 * direction) -
      held * s * (0.348 + 0.094 * sin(3.71 * t + 0.82)) -
      0.317 * direction * s * dangle
    c.rotate((1 - hello) * (active + rest) - s * hello * 2.34)
    bar(fold(coat, -6, 57), -11, -7, 22, 36, 10)
    oval(rounded(glove, 0, 36, 14), 0, 36, 10, 12)
    for (let j = -1; j <= 1; j++) oval(glove, 4 * j, 43, 3.8, 3.7)
    oval(glove, -s * 7, 35, 5, 6, -s * 0.36)
    bar(fold(cuff, 20, 14), -12, 20, 24, 10, 5)
    c.restore()
  }
  function gem(color, x, y, w, h, star = false) {
    c.beginPath()
    const count = star ? 10 : 4
    for (let i = 0; i < count; i++) {
      const a = (i * 2 * PI) / count
      const r = star && i % 2 ? 0.5 : 1
      c.lineTo(x + sin(a) * w * r, y - cos(a) * h * r)
    }
    c.closePath()
    paint(color)
  }
  function jacket() {
    const width = outfit === 8 || (female && outfit !== 5) ? 35 : 31
    c.save()
    c.scale(width / 31, 1)
    paint(
      fold(coat, -86, 75),
      path('M-20 -96Q-31 -70 -31 -49Q-31 -43 -25 -43H25Q31 -43 31 -49Q31 -72 20 -96Z'),
    )
    bar(fold(cuff, -51, 14), -31, -51, 62, 9)
    if (outfit <= 1 || outfit === 4) bar(ink, -30, -66, 60, outfit === 4 ? 5 : 10)
    if (outfit === 3) bar(milk, -31, -67, 62, 7)
    c.restore()
    if (!showFace) return
    c.save()
    c.translate(17 * direction, 0)
    c.scale(1 - 0.45 * abs(direction), 1)
    bar(outfit === 3 ? red : outfit === 5 ? glove : cuff, -23, -96, 46, 10, 5)
    if (outfit <= 1) {
      bar(cuff, -4, -91, 8, 25)
      for (const s of sides) oval(cuff, s * 12, -89, 11, 5, -s * 0.51)
      bar(gold, -8, -68, 16, 14)
      bar(brown, -4, -65, 8, 8, 2)
      bar(gold, 0, -62, 7, 2, 1)
      oval(gold, 0, -74, 3)
    } else if (outfit === 2) {
      for (const s of sides) for (const y of [-73, -60]) oval(gold, 8 * s, y, 3)
      paint(brown, path('M-17 -91L-11 -94L29 -63L23 -57Z'))
      bar('#a54923', 14, -69, 21, 23)
      bar('#d37838', 14, -69, 21, 11)
      oval(gold, 24, -59, 2.8)
    } else if (outfit === 3) {
      bar(milk, -20, -83, 40, 34, 8)
      bar('#efdbb9', -11, -65, 22, 10)
      oval(red, 7, -85, 5, 10, 0.6)
    } else if (outfit === 4) {
      for (const s of sides) oval(cuff, s * 7, -82, 9, 6, s * 0.35)
      oval(gold, 0, -82, 4)
      oval(gold, 0, -70, 3)
    } else if (outfit === 6) {
      bar('#bf173f', -29, -65, 58, 7)
      gem(milk, 0, -81, 12, 16)
      for (const s of sides) oval(red, s * 9, -84, 10, 6, -s * 0.21)
      oval(gold, 0, -84, 4)
      gem(gold, 0, -61, 7, 7, true)
    } else if (outfit === 7) {
      for (const s of sides) {
        oval('#164242', 11 * s, -83, 6, 13, s * 0.74)
        for (const y of [-73, -63]) oval(gold, 8 * s, y, 3)
      }
      gem(red, 0, -85, 5, 8)
      paint(gold, path('M6 -64Q16 -48 28 -63Q16 -52 6 -66Z'))
      oval(gold, 21, -62, 6)
      oval(milk, 21, -62, 4.25)
    } else if (outfit === 8) {
      bar('#5a78cc', -30, -67, 60, 7)
      for (const s of sides) {
        oval('#aee8ff', 16 * s, -77, 20, 9, -s * 0.19)
        oval(cuff, 15 * s, -83, 19, 7, -s * 0.22)
      }
      gem('#3974e6', 0, -78, 7, 11)
      gem('#cbfbff', 0, -80, 3, 4)
    } else {
      bar(cuff, -2, -86, 4, 37)
      oval(glove, -13, -75, 5, 17, -0.23)
    }
    c.restore()
  }
  function hat() {
    if (outfit === 0) {
      paint(
        rounded(red, 4, -52, 54, '#8d1332'),
        path('M-40 -27Q-36 -59 3 -63Q39 -67 49 -39L36 -36Q33 -45 27 -43L40 -26Z'),
      )
      bar(fold(milk, -40, 25), -44, -40, 88, 17, 8)
      oval(rounded(milk, 47, -37, 14, '#d5bfad'), 47, -37, 13)
    } else if (outfit === 1) {
      paint(coat, path('M-41 -30Q-12 -55 -26 -69Q17 -63 41 -30Z'))
      oval(gold, -25, -64, 8)
      bar(red, -43, -38, 86, 15, 7)
      oval(gold, 20, -30, 6)
    } else if (outfit === 2) {
      oval(coat, 0, -39, 47, 20)
      bar(cuff, -42, -37, 84, 13, 6)
      oval(cuff, direction * 16, -25, 35, 5)
      if (showFace) oval(gold, direction * 24, -34, 7)
    } else if (outfit === 3) {
      bar(milk, -39, -51, 78, 26)
      for (let i = -2; i <= 2; i++) oval(milk, 16 * i, -51 + 2 * i * i, 15, 17)
      bar('#f9e4c7', -39, -32, 78, 7)
    } else if (outfit === 4) {
      oval(coat, -4, -39, 48, 18, -0.18)
      oval(cuff, -7, -56, 6)
      for (const s of sides) oval(cuff, 30 + s * 5, -30, 7, 10, s * 0.54)
      oval(gold, 30, -30, 4)
    } else if (outfit === 6) {
      paint(coat, path('M-38 -66H38L34 -27H-34Z'))
      bar(cuff, -39, -69, 78, 8)
      bar('#c9284b', -38, -43, 76, 16)
      bar(gold, -38, -44, 76, 3)
      bar(cuff, -50, -31, 100, 8)
      if (showFace) gem(gold, direction * 27 + 13, -37, 10, 10, true)
    } else if (outfit === 7) {
      paint(coat, path('M-42 -25L-51 -45Q-51 -57 0 -57Q51 -57 51 -45L42 -25Z'))
      bar(cuff, -43, -35, 86, 12)
      for (const y of [-49, -36]) bar(gold, -46, y, 92, 2.8)
      if (showFace) {
        oval(cuff, direction * 18, -22, 35, 5)
        const dx = direction * 29
        for (const s of sides) oval(gold, dx + s * 12, -42, 9, 2, s * -0.19)
        oval(gold, dx, -42, 6.5)
      }
    } else if (outfit === 8) {
      bar('#6780db', -42, -35, 84, 12)
      bar(cuff, -43, -28, 86, 5)
      for (let i = -2; i <= 2; i++) {
        gem(i % 2 ? '#a5eeff' : '#51bffc', i * 18, -44 + abs(i) * 3, 12, 22 - abs(i) * 2)
        oval(cuff, i * 18, -32, 5)
      }
      if (showFace) gem('#3550c1', direction * 26, -34, 7, 10)
    } else {
      paint(cuff, path('M-48 0C-48 -71 48 -71 48 0H40C40 -58 -40 -58 -40 0Z'))
      for (const s of sides) {
        oval(cuff, s * 44, 3, 11, 19)
        oval(glove, s * 47, 3, 9, 15)
      }
    }
  }
  function head() {
    c.save()
    c.translate(0, -131)
    c.rotate(0.048 * swing + 0.05 * wave + 0.77 * sway)
    oval(hairColor, 0, -2, 46, 44)
    for (const s of sides) {
      if (female) {
        oval(rounded(hairColor, 40 * s, 10, 24), 42 * s, 9, 13, 21, -s * 0.14)
        if (hair !== 2) oval(rounded(hairColor, s * 44, 30, 18), s * 44, 29, 13, 15, -s * 0.23)
        if (hair !== 2) bar(red, s * 43 - 9, 15, 18, 6)
      }
      oval(skin, 42 * s, 5, 7, 8)
      if (female) oval(gold, 43 * s, 13, 3.5)
    }
    if (showFace) {
      c.save()
      c.translate(direction * 18, 0)
      c.scale(1 - 0.27 * abs(direction), 1)
      oval(rounded(skin, 0, -4, 46, '#cd7553'), 0, -1, 44, 40)
      if (beard) {
        oval(hairColor, 0, 26, 35, 22)
        for (let i = -2; i <= 2; i++) {
          const x = i * 12.6,
            y = 35 - i * i * 3
          oval(rounded(hairColor, x, y, 27, '#a88076'), x, y, 11, 16, 0.54 * i)
        }
      }
      for (const s of sides) {
        const x = s * 16.5
        oval(shade('#ed796d', 26 * s, 8, 10), s * 26, 8, 9, 5)
        oval('#221327', x, 0, 4.9, 6.25)
        oval('#663a3b', x, 3.5, 3, 1.65)
        oval(milk, x - 1.4, -2.2, 1.4, 1.7)
        oval('#f1af6a', x + 1, 2.75, 0.62)
        oval(beard ? hairColor : '#704127', x, -11, beard ? 7 : 5, beard ? 2.6 : 1, s * 0.14)
        if (beard) {
          c.save()
          c.scale(s, 1)
          paint(fold(milk, 11, 14), path('M0 11C7 3 18 21 29 12C25 25 5 21 0 11'))
          c.restore()
        }
      }
      oval(beard ? '#f77965' : '#ef9273', 0, 7, beard ? 7 : 3, beard ? 6 : 2.35)
      c.save()
      c.translate(0, beard ? 1 : -3)
      paint('#783835', path('M-6 16Q0 20 6 16Q0 26 -6 16'))
      c.restore()
      c.restore()
    }
    if (!showFace) oval(rounded(hairColor, 0, -4, 49), 0, 0, 45, 42)
    else if (!hair) {
      for (let i = -2; i <= 2; i++) oval(hairColor, i * 14, -23 - i * i * 0.4, 11, 10)
    } else if (hair === 2) {
      for (let i = -2; i <= 2; i++) oval(hairColor, i * 13, -24, 10, 11, -0.18)
    } else {
      const split = hair === 1 ? 0 : 9
      for (const s of sides) oval(hairColor, split + s * 19, -23, 24 - s * split * 0.55, 10, s * 0.49)
    }
    hat()
    c.restore()
  }
  function body() {
    if (outfit === 6) paint('#c0214c', path('M-26 -87L-40 -39Q0 -26 40 -39L26 -87Z'))
    const far = direction > 0 ? 1 : -1
    const lap = seat > 0.2 && showFace
    if (seat) oval(trousers, 0, -44, 24, 9)
    if (!lap) {
      legs(far)
      legs(-far)
    }
    c.save()
    c.translate(0, bob)
    const showBoth = lap && front > 0.57
    if (!showBoth) arm(far)
    jacket()
    if (lap) {
      legs(far)
      legs(-far)
      if (showBoth) arm(far)
    }
    head()
    arm(-far)
    c.restore()
  }
  if (held) {
    c.translate(0, -131)
    c.rotate(-sway)
    c.translate(0, 131)
  }
  if (hero) {
    body()
    outline = false
  }
  body()
  c.restore()
}
