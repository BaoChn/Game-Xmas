// Flat view of the same six toy costumes used by people.js. The wardrobe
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
  const { gender = 0, hair = 0, outfit = 0 } = look
  const [coat, cuff, glove, trousers, shoe] = uniforms[outfit]
  const female = gender === 1
  const beard = outfit === 0 && !female
  const hairColor = hairColors[hair]
  const skin = female ? '#ffc193' : '#ffb681'
  const { yaw = PI / 4, speed = 0, stride = 0, air = false, wave = 0, hero = false } = motion
  const direction = sin(yaw - PI / 4)
  const front = cos(yaw - PI / 4)
  const showFace = front > -0.18
  const moving = min(speed / 1.38, 1)
  const cycle = (2 * PI * stride) / 1.56
  const swing = air ? 0.72 : sin(cycle) * moving
  const bob = air ? 0 : cos(2 * cycle) * moving * 3
  const scale = height / 200
  c.save()
  c.translate(x, y)
  c.scale(scale, scale)
  c.lineJoin = 'round'
  c.lineCap = 'round'
  c.strokeStyle = '#fff19d'
  c.lineWidth = max(10, 3.5 / scale)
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

  function legs(s) {
    const shift = direction * swing * s * 23
    const lift = air ? 10 + s * 5 : 13 * moving * max(0, s * cos(cycle)) ** 2
    c.save()
    c.translate(s * (14 - abs(direction) * 7) + shift * 0.35, bob)
    c.rotate(-shift * 0.013)
    bar(trousers, -10, -55, 20, 40 - lift, 8)
    if (outfit === 1) bar(red, -10, -36, 20, 6)
    c.translate(shift * 0.28, -lift - bob)
    bar(shoe, -12, -26, 24, 24, 6)
    bar(outfit === 0 ? '#613343' : cuff, -13, -26, 26, 5)
    oval(shoe, 4 * direction, -10, 13.5, 10)
    bar('#281828', -13 + direction * 4, -7, 26, 7)
    c.restore()
  }
  function arm(s) {
    c.save()
    c.translate(25 * s, -85)
    const hello = s === 1 ? min(1, wave) : 0
    c.rotate(-s * (0.24 + (air ? 1.02 : 0) + hello * 2.1) + direction * swing * s * 0.6)
    bar(coat, -11, -7, 22, 36, 10)
    oval(glove, 0, 35, 10, 12)
    oval(glove, -s * 7, 33, 5)
    bar(cuff, -12, 20, 24, 9)
    c.restore()
  }
  function jacket() {
    const width = female && outfit !== 5 ? 35 : 31
    c.save()
    c.scale(width / 31, 1)
    paint(coat, path('M-20 -96Q-31 -70 -31 -49Q-31 -43 -25 -43H25Q31 -43 31 -49Q31 -72 20 -96Z'))
    bar(cuff, -31, -51, 62, 9)
    if (outfit <= 1 || outfit === 4) bar(ink, -30, -66, 60, outfit === 4 ? 5 : 10)
    if (outfit === 3) bar(milk, -31, -67, 62, 7)
    c.restore()
    if (!showFace) return
    c.save()
    c.translate(17 * direction, 0)
    c.scale(1 - 0.45 * abs(direction), 1)
    if (outfit <= 1) {
      bar(cuff, -4, -91, 8, 25)
      bar(gold, -8, -68, 16, 14)
      bar(brown, -4, -65, 8, 8, 2)
      oval(gold, 0, -74, 3)
    } else if (outfit === 2) {
      for (const s of sides) for (const y of [-73, -60]) oval(gold, 8 * s, y, 3)
      paint(brown, path('M-17 -91L-11 -94L29 -63L23 -57Z'))
      bar('#a54923', 14, -69, 21, 23)
      bar('#d37838', 14, -69, 21, 11)
      oval(gold, 24, -59, 2.8)
    } else if (outfit === 3) {
      bar(milk, -20, -83, 40, 34, 8)
      oval(red, 7, -85, 5, 10, 0.6)
    } else if (outfit === 4) {
      for (const s of sides) oval(cuff, s * 7, -82, 9, 6, s * 0.35)
      oval(gold, 0, -82, 4)
      oval(gold, 0, -70, 3)
    } else {
      bar(cuff, -2, -86, 4, 37)
      oval(glove, -13, -75, 5, 17, -0.23)
    }
    c.restore()
  }
  function hat() {
    if (outfit === 0) {
      paint(red, path('M-40 -27Q-36 -59 3 -63Q39 -67 49 -39L36 -36Q33 -45 27 -43L40 -26Z'))
      bar(milk, -44, -40, 88, 17, 8)
      oval(milk, 47, -37, 13)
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
    c.rotate(0.048 * swing + 0.05 * wave)
    oval(hairColor, 0, -2, 46, 44)
    for (const s of sides) {
      if (female) {
        oval(hairColor, 42 * s, 9, 13, 21, -s * 0.14)
        if (hair !== 2) bar(red, s * 43 - 9, 15, 18, 6)
      }
      oval(skin, 42 * s, 5, 7, 8)
      if (female) oval(gold, 43 * s, 13, 3.5)
    }
    if (showFace) {
      c.save()
      c.translate(direction * 18, 0)
      c.scale(1 - 0.27 * abs(direction), 1)
      oval('#ed926d', 0, 0, 44, 41)
      oval(shade(skin, 0, 0, 46), 0, -1, 44, 40)
      if (beard) {
        oval(hairColor, 0, 26, 37, 23)
        for (let i = -2; i <= 2; i++) oval(hairColor, 13 * i, 39 - i * i * 3, 14, 13)
      }
      for (const s of sides) {
        oval('#ee756a', s * 25, 10, 6, 4)
        oval('#251b32', s * 16, 3, 3.7, 5.3)
        oval(milk, s * 16 - 1, 1, 1.25)
        if (beard) {
          oval(hairColor, s * 16, -7, 8, 3, s * 0.13)
          oval(milk, s * 13, 17, 15, 6, -s * 0.25)
        }
      }
      oval(beard ? '#ee705e' : '#fc9778', 0, 10, beard ? 7 : 3, beard ? 6 : 2)
      c.save()
      if (beard) c.translate(0, 6)
      paint('#783835', path('M-6 16Q0 20 6 16Q0 26 -6 16'))
      c.restore()
      c.restore()
    }
    if (!showFace) oval(hairColor, 0, 0, 45, 42)
    else if (!hair) {
      for (let i = -2; i <= 2; i++) oval(hairColor, i * 14, -23 - i * i * 0.4, 11, 10)
    } else if (hair === 2) {
      for (let i = -1; i <= 1; i++) oval(hairColor, i * 22, -25, 16, 13)
    } else {
      const split = hair === 1 ? 0 : 9
      for (const s of sides) oval(hairColor, split + s * 19, -23, 24 - s * split * 0.55, 10, s * 0.49)
    }
    hat()
    c.restore()
  }
  function body() {
    for (const s of sides) legs(s)
    c.save()
    c.translate(0, bob)
    const far = direction > 0 ? -1 : 1
    arm(far)
    jacket()
    head()
    arm(-far)
    c.restore()
  }
  if (hero) {
    body()
    outline = false
  }
  body()
  c.restore()
}
