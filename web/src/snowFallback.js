// Front elevation of littleSnow.js for devices without WebGL. Work in hundredths
// of a world unit, with each part's origin at the center of its snowball.
const { PI, sin, cos, min, max } = Math
const ink = '#362434'
const ivory = ['#b3bdd8', '#fff7df', '#fffdf4', '#e8dac3', '#b0abc4']
const berry = ['#83172e', '#f43b4a', '#de2035', '#c01834', '#7c1236']
const yarn = [
  ['#02445a', '#29bea2', '#00866c', '#00655a', '#023b52'],
  berry,
  ['#253784', '#67b8fc', '#3175ca', '#2753a9', '#222969'],
]

function stops(g, colors) {
  colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color))
  return g
}
function satin(c, r, palette) {
  return stops(c.createLinearGradient(-r, 0, r, 0), palette)
}
function path(c, d, color, edge, width) {
  const p = typeof d === 'string' ? new Path2D(d) : d
  if (color) {
    c.fillStyle = color
    c.fill(p)
  }
  if (edge) {
    c.strokeStyle = edge
    c.lineWidth = width
    c.stroke(p)
  }
  return p
}
function oval(c, x, y, rx, ry, color, angle = 0) {
  const p = new Path2D()
  p.ellipse(x, y, rx, ry, angle, 0, PI * 2)
  return path(c, p, color)
}
function shade(c, x, y, rx, ry, color) {
  c.save()
  c.translate(x, y)
  c.scale(rx, ry)
  const g = stops(c.createRadialGradient(0, 0, 0, 0, 0, 1), [color, color + '00'])
  oval(c, 0, 0, 1, 1, g)
  c.restore()
}

function snowball(c, r, h, contact, bottom = false) {
  c.save()
  c.scale(r, h)
  const shell = bottom
    ? 'M0-1C.57-1 1-.56 1 0C1 .75 .6 .827 0 .827S-1 .75-1 0C-1-.56-.57-1 0-1Z'
    : 'M0-1C.56-1 1-.57 1 0S.6 1 0 1S-1 .58-1 0S-.58-1 0-1Z'
  const light = stops(c.createRadialGradient(-0.29, -0.44, 0.03, 0, 0, 1.07), [
    '#fff',
    '#f6fbff',
    '#e6efff',
    '#bdcdea',
    '#8094bd',
  ])
  c.clip(path(c, shell, light))
  const edge = stops(c.createLinearGradient(-1, 0, 1, 0), [
    '#a3d4ffbd',
    '#fff0',
    '#fff0',
    '#fff0',
    '#ffe6bcab',
  ])
  c.fillStyle = edge
  c.fillRect(-1, -1, 2, 2)
  if (contact > 0) {
    c.globalAlpha *= contact * 0.55
    shade(c, 0.05, -0.81, 1.14, 0.57, '#243457')
  }
  c.restore()
}

function bead(c, x, y, r, height = r) {
  oval(c, x + 0.4, y + 1.2, r + 0.8, height + 0.5, '#54405842')
  const g = stops(c.createRadialGradient(x - r * 0.44, y - height * 0.5, 0, x, y, r * 1.2), [
    '#766375',
    ink,
    '#1c1223',
  ])
  oval(c, x, y, r, height, g)
  oval(c, x - 0.34 * r, y - 0.38 * height, r * 0.23, height * 0.21, '#fff7eb')
}

function twig(c, side, t, wave) {
  c.save()
  c.translate(side * 39, -3)
  c.scale(side, 1)
  c.rotate(
    side === 1
      ? -0.065 * sin(2.06 * t) - wave * (0.225 + 0.42 * sin(9.2 * t))
      : 0.11 + 0.055 * sin(1.61 * t) + 0.12 * wave,
  )
  const branch = 'M0 0Q18-4 28-12L53-39M35-19L39-39M41-26L56-26M19-9L21-19'
  path(c, branch, null, '#472739', 5.7)
  path(c, branch, null, '#814930', 4.3)
  path(c, 'M11-5Q22-8 28-14L51-39M34-19L35-34M43-27L56-27', null, '#c27c46', 1.3)
  oval(c, 19, -11, 4.7, 1.8, '#eff6ff', -0.39)
  c.restore()
}

function face(c, choice, t) {
  if (choice < 0) return
  const blink = 1 - 0.96 * max(0, 1 - Math.abs((t % 3.9) - 2.36) * 10)
  for (const sign of [-1, 1]) {
    shade(c, sign * 28, 6, 13, 7.5, '#ff828b')
    c.save()
    c.translate(sign * 17.3, -3.8)
    if (choice === 2 || (choice === 1 && sign === 1)) {
      path(c, 'M-6 1Q0-7 6 1', null, ink, 3.5)
    } else {
      c.scale(1, blink)
      bead(c, 0, 0, 5.1, 6.1)
      oval(c, 1.7, 2.1, 0.6, 0.6, '#d0ecff')
    }
    c.restore()
  }
  if (choice === 2) {
    oval(c, 0, 15.2, 11.1, 6.2, '#4e1922')
    oval(c, 0, 17.8, 6.3, 2.5, '#f45c65')
  } else {
    path(c, choice === 1 ? 'M-8 12Q6 20 14 9' : 'M-11.7 10.3Q0 21 11.7 10.3', null, ink, 2.5)
  }
  oval(c, 2, 6, 8.3, 4.7, '#7e4f5d4d')
  const carrot = stops(c.createLinearGradient(0, -3.2, 0, 9.2), ['#ffdd7a', '#ff8215', '#b73912'])
  path(c, 'M-6 3Q-6-8 9 .9Q16 4 7 7Q-6 14-6 3Z', carrot)
  path(c, 'M-2 .6Q1-.9 4 .6', null, '#ffe2a1', 1.5)
}

function hat(c, choice) {
  if (choice < 0) return
  c.save()
  c.translate(0, -25)
  c.rotate(choice === 2 ? -0.083 : 0.095)
  oval(c, 0, 2, 40, 7, '#5f47663b')
  if (choice === 2) {
    const velvet = satin(c, 37, ['#1b1737', '#454974', '#292c4c', '#1c1c31', '#353954'])
    oval(c, 0, 0, 53, 6, '#201a31')
    oval(c, 0, -2, 53, 6, velvet)
    path(c, 'M-35-49Q-37-54-33-54H33Q37-54 35-49L34-3Q0 3 -34-3Z', velvet)
    oval(c, 0, -53, 34, 3, '#50516c')
    path(c, 'M-34-16Q0-10 34-16V-4Q0 2 -34-4Z', satin(c, 34, berry))
    c.translate(-26, -11)
    for (const sign of [-1, 1]) {
      c.save()
      c.scale(sign, 1)
      c.rotate(sign * 0.45)
      path(c, 'M0 0Q1-9 4-9L8-16L11-11L17-11L15-4Q9 1 0 0', '#158762', '#144944', 1)
      path(c, 'M1 0L11-9', null, '#66b271', 1)
      c.restore()
    }
    for (const [x, y] of [
      [0, -4],
      [3, 0],
      [-3, 0],
    ]) {
      oval(c, x, y, 3.3, 3.3, '#d71437')
      oval(c, x - 1, y - 1, 1, 1, '#ffb468')
    }
  } else {
    const bear = choice === 1
    const caramel = ['#7d4233', '#d9985b', '#bb713d', '#9f552d', '#6b3930']
    const sand = ['#aa7353', '#ffe7af', '#f6d39c', '#efbd84', '#a77356']
    if (bear) {
      for (const sign of [-1, 1]) {
        c.save()
        c.translate(31 * sign, -34)
        oval(c, 0, 0, 16, 16, satin(c, 16, caramel))
        oval(c, 0, 0, 10, 10, satin(c, 10, sand))
        oval(c, 0, 0, 7, 7, '#9c502a')
        c.restore()
      }
    }
    const cap = path(c, 'M-44 0Q-45-45 0-45Q45-45 44 0Z', satin(c, 44, bear ? caramel : berry))
    if (bear) {
      oval(c, 0, -21, 9, 6.6, '#ffdc9e')
      bead(c, 0, -22.5, 3.9, 2.5)
      for (const side of [-1, 1]) bead(c, side * 11.4, -25.3, 2.2)
    } else {
      c.save()
      c.clip(cap)
      for (let i = -7; i <= 7; i++) {
        c.beginPath()
        c.moveTo(i * 1.8, -45)
        c.quadraticCurveTo(i * 6.5, -25, i * 6.5, -4)
        c.strokeStyle = '#7d142e3e'
        c.lineWidth = 1.6
        c.stroke()
      }
      path(c, 'M-45-21Q0-15 45-21', null, satin(c, 45, ivory), 3.6)
      c.restore()
      c.save()
      c.translate(-2, -49)
      for (let i = 0; i < 18; i++) oval(c, 11 * cos((i * PI) / 9), 11 * sin((i * PI) / 9), 3, 3, '#e2e0e0')
      oval(
        c,
        0,
        0,
        13,
        13,
        stops(c.createRadialGradient(-4, -5, 0, 0, 0, 14), ['#fff9e9', '#fff9ef', '#c7c6d3']),
      )
      c.restore()
    }
    path(
      c,
      'M-43-11Q-50-10-48 0Q-47 5-41 5Q0 9 41 5Q48 5 48-1Q49-11 43-11Q0-7-43-11Z',
      satin(c, 48, bear ? sand : ivory),
    )
    for (let i = -40; i <= 40; i += 5) {
      const y = i * i * 0.0017
      oval(c, i, -1.5 - y, 1, 5.8, '#6d51441a', i * 0.005)
    }
  }
  c.restore()
}

function scarf(c, choice, swing) {
  if (choice < 0) return
  const palette = yarn[choice]
  const trim = choice === 0 ? '#ffdb79' : '#fff1df'
  c.save()
  c.translate(0, 35.7)
  c.rotate(0.045)
  oval(c, 0, 8, 44, 10, '#43344f42')
  for (const [angle, size] of [
    [-0.395, 0.73],
    [0.01, 1],
  ]) {
    c.save()
    c.translate(23.5, 3.3)
    c.rotate(angle + swing)
    c.scale(0.91, size)
    path(c, 'M-10 0Q-13 23 -9 59L12 60Q9 27 12 0Z', '#48305149')
    for (let i = -8; i <= 8; i += 3) path(c, `M${i} 52v11`, null, palette[2], 2.1)
    path(c, 'M-10 0Q-14 21 -10 56H10Q8 26 11 0Z', satin(c, 11, palette))
    path(c, 'M-10 43H9', null, trim, 1.7)
    path(c, 'M-10 49H9', null, trim, 4)
    c.restore()
  }
  c.scale(0.88, 1)
  const collar = path(
    c,
    'M-42-12Q0-7 42-12C51-12 52 8 44 11Q0 19-44 11C-52 8-51-12-42-12Z',
    satin(c, 50, palette),
  )
  c.clip(collar)
  path(c, 'M-50 4Q0 13 50 4', null, trim, 2.2)
  path(c, 'M-50-8Q0-2 50-8', null, trim, 2)
  for (let i = -46; i <= 46; i += 4) oval(c, i, -1 - i * i * 0.0016, 0.8, 6, '#fff1d520', -0.14)
  c.restore()
}

function layer(c, progress, center, draw) {
  if (!(progress > 0)) return
  const p = min(1, progress)
  const fall = min(1, p / 0.7)
  const bounce = max(0, (p - 0.7) / 0.3)
  const lift = 91 * (1 - fall * fall) + 7.5 * sin(PI * bounce)
  const size = 0.18 + 0.82 * min(1, p / 0.47)
  const squash = p < 0.7 ? 0 : cos(PI * 2 * bounce) * (1 - bounce)
  c.save()
  c.translate(0, -center - lift)
  c.scale(size + 0.07 * squash, size - 0.14 * squash)
  draw()
  c.restore()
}

export function drawLittleSnow(c, x, y, scale, t, style = {}, heights = [1, 1, 1], wave = 0) {
  c.save()
  c.translate(x, y)
  c.scale(scale / 100, scale / 100)
  c.lineJoin = c.lineCap = 'round'
  c.save()
  c.globalAlpha *= 0.52 * min(1, max(0, heights[0]))
  shade(c, 20, -1, 101, 17, '#172752')
  shade(c, 0, -3, 62, 11, '#122046')
  c.restore()
  const contact = (i) => min(1, max(0, (heights[i] - 0.58) / 0.28))
  layer(c, heights[0], 40.5, () => {
    snowball(c, 61, 49, contact(1), true)
  })
  layer(c, heights[1], 105, () => {
    twig(c, -1, t, wave)
    twig(c, 1, t, wave)
    snowball(c, 47.7, 42, contact(2))
    bead(c, 0, -10, 4.7)
    bead(c, 0, 10.5, 4.7)
  })
  // The lowest button projects in front of the overlap between the snowballs.
  layer(c, heights[0], 40.5, () => bead(c, 0, -27.5, 4.7))
  layer(c, heights[2], 173.7, () => {
    c.save()
    c.rotate(-0.032 * sin(t * 1.63) - wave * 0.115 * cos(t * 3.21))
    snowball(c, 47, 41.3, style.hat < 0 ? 0 : 0.45)
    c.translate(3.5 * sin(0.97 * t), 1.5 * sin(1.31 * t) + wave * 2.7 * sin(t * 4.6))
    face(c, style.face ?? 0, t)
    hat(c, style.hat ?? 0)
    c.restore()
    scarf(c, style.scarf ?? 0, -0.021 * sin(t * 2.45) - wave * 0.047 * sin(t * 4.3))
  })
  c.restore()
}
