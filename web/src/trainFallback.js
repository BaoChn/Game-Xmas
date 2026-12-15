import {
  depth,
  viewHeight,
  colors,
  parcels,
  coachSlot,
  townColors,
  snow,
  honey,
  cherry,
  navy,
  district,
  paint,
  rink,
  landscape,
  rounded,
  light,
} from './trainArt'

const { sin, cos, PI } = Math
const sides = [-1, 1]
const cache = new WeakMap()

function circle(c, x, y, r, color) {
  c.fillStyle = color
  c.beginPath()
  c.arc(x, y, r, 0, PI * 2)
  c.fill()
}

function path(c, color, width, ...coords) {
  c.strokeStyle = color
  c.lineWidth = width
  c.beginPath()
  for (let i = 0; i < coords.length; i += 2) c.lineTo(coords[i], coords[i + 1])
  c.stroke()
}

function fir(c, far) {
  for (let k = 0; k < 3; k++) {
    const y = -0.119 - k * 0.228,
      r = 0.494 - k * 0.079
    circle(c, 0, y, r, far ? '#1b395d' : '#0d5560')
    circle(c, 0, y - 0.069, r * 0.857, far ? '#668eb9' : '#d7effb')
  }
}

function station(n) {
  const list = district(n)
  const floor = landscape(list, fir)
  const edge = n * 0.5
  const board = paint(1536, (c, w) => {
    c.scale(w / 22, w / 22)
    c.translate(11, 11)
    for (const { kind, x, z, scale: s, color, yaw, far } of list) {
      if (far) continue
      c.save()
      c.translate(x, z)
      c.scale(s, s)
      if (kind === 'fir') {
        fir(c, false)
      } else {
        c.rotate(yaw)
        rounded(c, 0, -0.135, 1.413, 1.46, 0.086, '#4a2a3d')
        rounded(c, 0, -0.08, 1.366, 1.211, 0.043, townColors[color])
        rounded(c, 0, 0.221, 0.316, 0.621, 0.04, '#862738')
        rounded(c, 0, 0.082, 0.153, 0.117, 0.012, honey)
        for (const j of sides) {
          rounded(c, j * 0.408, 0.126, 0.343, 0.415, 0.022, '#592738')
          rounded(c, j * 0.408, 0.126, 0.273, 0.319, 0.018, '#ffe894')
          rounded(c, j * 0.408, 0.333, 0.392, 0.071, 0.023, snow)
        }
        for (const side of sides) {
          path(c, navy, 0.118, side * 0.821, -0.028, 0, -0.302)
          path(c, snow, 0.094, side * 0.821, -0.114, 0, -0.375)
          c.fillStyle = side < 0 ? snow : '#c4deff'
          c.beginPath()
          c.moveTo(0, -0.35)
          c.lineTo(side * 0.831, -0.063)
          c.lineTo(side * 0.83, -1.481)
          c.lineTo(0, -1.638)
          c.fill()
        }
        rounded(c, 0.384, -1, 0.259, 0.415, 0.026, '#8c4435')
        rounded(c, 0.384, -1.12, 0.323, 0.259, 0.039, snow)
      }
      c.restore()
    }
    rounded(c, 0, 0.126, n + 0.8, n + 0.79, 0.31, navy)
    rounded(c, 0, 0.054, n + 0.728, n + 0.698, 0.28, honey)
    rounded(c, 0, 0, n + 0.69, n + 0.69, 0.25, '#69273a')
    c.drawImage(rink(n), -edge, -edge, n, n)
    for (let k = 0; k < 4; k++) {
      c.rotate(PI * 0.5)
      for (let i = 0; i < n; i++) {
        const x = i + 0.5 - edge
        rounded(c, x, edge + 0.211, 0.999, 0.182, 0.013, i % 2 ? cherry : snow)
        if (!(i % 2)) {
          circle(c, x, edge + 0.212, 0.127, honey)
          circle(c, x, edge + 0.178, 0.086, '#fff7a6')
        }
      }
      for (const [r, k] of [
        [0.249, navy],
        [0.202, honey],
        [0.143, cherry],
        [0.081, snow],
      ])
        circle(c, edge + 0.179, edge + 0.179, r, k)
    }
  })
  return { board, floor, n }
}

function passenger(c, i) {
  circle(c, 0, 0.119, 0.248, colors[(i + 2) % colors.length])
  for (const s of sides) {
    circle(c, s * 0.123, 0.281, 0.095, navy)
    circle(c, s * 0.251, 0.143, 0.081, honey)
  }
  circle(c, 0, -0.043, 0.286, '#5e3743')
  circle(c, 0, -0.021, 0.246, ['#ffd398', '#ffb885', '#c98155', '#ffd4ac'][i % 4])
  for (const j of sides) {
    circle(c, 0.101 * j, 0.016, 0.034, navy)
    circle(c, 0.17 * j, 0.063, 0.035, '#fa8062')
  }
  path(c, '#6f3828', 0.028, -0.041, 0.087, 0, 0.114, 0.045, 0.087)
  circle(c, 0, -0.225, 0.223, colors[i % colors.length])
  rounded(c, 0, -0.129, 0.591, 0.102, 0.051, snow)
  circle(c, 0.021, -0.429, 0.089, snow)
}

function vehicle(c, i, t) {
  rounded(c, 0, 0, 0.822, 0.867, 0.123, navy)
  for (const x of sides)
    for (const z of sides) rounded(c, x * 0.393, z * 0.276, 0.118, 0.256, 0.046, '#303243')
  rounded(c, 0, 0, 0.744, 0.856, 0.096, honey)
  if (i) {
    rounded(c, 0, 0, 0.684, 0.787, 0.058, i % 2 ? '#0d735f' : '#ac1f3a')
    rounded(c, 0, 0, 0.567, 0.569, 0.055, navy)
    const slot = coachSlot(i)
    if (parcels[slot]) {
      const { paper, ribbon } = parcels[slot]
      rounded(c, 0, 0, 0.564, 0.603, 0.055, paper)
      rounded(c, 0, 0, 0.096, 0.609, 0.012, ribbon)
      rounded(c, 0, 0, 0.572, 0.093, 0.012, ribbon)
      for (const s of sides) circle(c, 0.089 * s, -0.061, 0.071, ribbon)
    } else {
      c.scale(0.824, 0.824)
      passenger(c, slot - parcels.length)
    }
    return
  }
  rounded(c, 0, 0.183, 0.619, 0.696, 0.095, cherry)
  for (const z of [0.066, 0.349]) rounded(c, 0, z, 0.603, 0.076, 0.022, honey)
  rounded(c, 0, 0.49, 0.373, 0.161, 0.066, '#fffa89')
  rounded(c, 0, -0.276, 0.871, 0.521, 0.086, '#97213c')
  rounded(c, 0, -0.307, 0.829, 0.41, 0.068, cherry)
  rounded(c, 0, -0.302, 0.418, 0.211, 0.055, honey)
  circle(c, 0, 0.204, 0.196, honey)
  circle(c, 0, 0.204, 0.155, navy)
  const z = 0.795 + 0.057 * sin(t * 7)
  for (const [w, k] of [
    [0.139, '#892b26'],
    [0.089, honey],
  ])
    path(c, k, w, -0.21, z - 0.113, 0, z + 0.118, 0.21, z - 0.113)
  for (let j = 0; j < 5; j++) {
    const f = (t * 1.78 + j / 5) % 1
    c.globalAlpha = 0.89 * (1 - f)
    circle(c, 0.055 * sin(j * 3 + t * 7), 0.197 - f * 1.209, 0.071 + 0.148 * f, snow)
  }
}

export function drawTrain(canvas, run) {
  const c = canvas.getContext('2d')
  const { size: n, time: t, cars, passenger: guest, pickup, crash } = run
  let backdrop = cache.get(canvas)
  if (!backdrop || backdrop.n !== n) {
    backdrop = station(n)
    cache.set(canvas, backdrop)
  }
  const w = canvas.width,
    h = canvas.height,
    unit = h / viewHeight(n, w / h),
    r = (n - 1) / 2
  c.save()
  c.fillStyle = '#081638'
  c.fillRect(0, 0, w, h)
  c.translate(w / 2, h / 2)
  c.scale(unit, unit * depth)
  c.lineJoin = c.lineCap = 'round'
  c.drawImage(backdrop.floor, -21, -21, 42, 42)
  c.drawImage(backdrop.board, -11, -11, 22, 22)
  c.translate(-r, -r)
  if (guest) {
    c.save()
    c.translate(guest.x, guest.z)
    light(c, 0, 0, 0.878, '#ffe92c')
    circle(c, 0, 0, 0.515, '#963523')
    circle(c, 0, 0, 0.479, '#fff799')
    circle(c, 0, 0, 0.441, honey)
    c.rotate(0.081 * sin(t * 4))
    c.translate(0, -0.082 * Math.abs(sin(t * 4)))
    passenger(c, guest.index % colors.length)
    c.restore()
  }
  for (let i = cars.length - 1; i >= 0; i--) {
    const { x, z, heading } = cars[i]
    if (i) path(c, '#64252b', 0.144, x, z, cars[i - 1].x, cars[i - 1].z)
    c.save()
    c.translate(x + 0.07 * crash * sin(t * 64), z)
    light(c, 0, 0.171, 0.722, '#203458a4')
    c.rotate(-heading)
    vehicle(c, i, t)
    c.restore()
  }
  if (pickup > 0)
    for (let i = 0; i < 12; i++) {
      const f = (i * PI) / 6 + t * 0.77,
        d = 0.479 + (1 - pickup) * 0.911
      circle(c, cars[0].x + sin(f) * d, cars[0].z + cos(f) * d, 0.112 * pickup, honey)
    }
  c.fillStyle = '#ffffff98'
  for (let j = 0; j < 118; j++)
    c.fillRect(r + 14 * sin(j * 9.451 + t * 0.063), r + ((j * 6.341 + t * 0.66) % 30) - 15, 0.053, 0.053)
  c.restore()
}
