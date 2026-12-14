// Software rendering for the sleigh chase. Project onto the same three lanes as
// the simulation so the seat and an approaching prize meet at z = 0.
import { art } from './art'
import { spriteBoxes } from './data'

const { PI, cos, sin, min, max } = Math
const sprite = new Image()
sprite.src = art.items
const snow = '#eef9ff',
  gold = '#ffcf66'
function paint(c, shape, color, edge, width) {
  const path = typeof shape === 'string' ? new Path2D(shape) : shape
  if (color) {
    c.fillStyle = color
    c.fill(path)
  }
  if (edge) {
    c.lineWidth = width
    c.strokeStyle = edge
    c.stroke(path)
  }
}
function ellipse(c, x, y, w, h, color, edge, width) {
  const p = new Path2D()
  p.ellipse(x, y, w, h, 0, 0, 2 * PI)
  paint(c, p, color, edge, width)
}
function vertical(c, y, h, ...colors) {
  const g = c.createLinearGradient(0, y, 0, y + h)
  colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color))
  return g
}
function halo(c, x, y, r, color) {
  const g = c.createRadialGradient(x, y, 0, x, y, r)
  g.addColorStop(0, color + 'bb')
  g.addColorStop(0.5, color + '3d')
  g.addColorStop(1, color + '00')
  c.fillStyle = g
  c.fillRect(x - r, y - r, r * 2, r * 2)
}
function sky(c, w, t) {
  c.fillStyle = vertical(c, 0, 470, '#0c1d52', '#396eb1', '#f3c7ac')
  c.fillRect(0, 0, w, 470)
  halo(c, w * 0.29, 134, 124, '#b6d7ff')
  ellipse(c, w * 0.29, 134, 31, 31, '#fdfdf1')
  for (let i = 0; i < 74; i++) {
    const x = w * ((i * 0.618) % 1),
      y = (i * 93.1) % 235
    const r = 1.2 + 0.66 * sin(i + t)
    ellipse(c, x, y, r, r, '#edf5ffbb')
  }
  for (let row = 0; row < 2; row++) {
    const y = 262 + 31 * row
    for (let i = -1; i < w / 220 + 1; i++) {
      const x = i * 220 + row * 99,
        h = 82 + 55 * cos(i * 7.83 + row * 3)
      const ridge = new Path2D()
      ridge.moveTo(x - 231, y + 72)
      ridge.lineTo(x, y - h)
      ridge.lineTo(x + 190, y + 72)
      paint(c, ridge, row ? '#697fc2' : '#93b6e8')
      const peak = new Path2D()
      peak.moveTo(x - 90, y - h * 0.61 + 28)
      peak.lineTo(x, y - h)
      peak.lineTo(x + 74, y - h * 0.61 + 28)
      peak.lineTo(x + 21, y - h * 0.74 + 19)
      peak.lineTo(x + 5, y - h * 0.68 + 23)
      peak.lineTo(x - 14, y - h * 0.8 + 14)
      paint(c, peak, row ? '#bedbff' : '#e4f3ff')
    }
  }
  c.fillStyle = vertical(c, 317, 683, '#cddcff', '#849ed9', '#486ca6')
  c.fillRect(0, 317, w, 683)
  for (let i = -1; i < w / 322 + 1; i++) {
    const y = 333 + 22 * sin(i * 5.8)
    ellipse(c, i * 322, y, 259, 51, '#cddcff')
  }
}
function cottage(c, n) {
  ellipse(c, 18, 1, 182, 29, '#26448166')
  const wood = ['#7c3741', '#624255', '#41517c'][n]
  paint(c, 'M-110 0V-152L0-228 110-152V0Z', wood)
  paint(c, 'M110 0V-152L182-164V-35Z', '#3d3557')
  paint(c, 'M0-241L98-250 211-157 125-145Z', '#afcbfa')
  paint(c, 'M-132-146L0-245 132-146', null, '#422f54', 32)
  paint(c, 'M-132-153L0-252 132-153', null, snow, 23)
  for (const x of [-64, 0, 64]) {
    const y = x === 0 ? -159 : -79
    c.fillStyle = '#381e38'
    c.fillRect(x - 25, y - 31, 50, 62)
    c.fillStyle = '#ffdd80'
    for (const a of [-1, 1]) for (const b of [-1, 1]) c.fillRect(x + a * 10 - 8, y + b * 13 - 11, 16, 22)
    halo(c, x, y, 79, '#ffb33b')
  }
  paint(c, 'M-21 0V-69H21V0', '#422034', gold, 3)
  paint(c, 'M-117 0H117', null, snow, 11)
  ellipse(c, 0, 14, 92, 14, '#ffe4b244')
}
function pine(c) {
  ellipse(c, 0, 0, 79, 18, '#26448166')
  paint(c, 'M0 0V-117', null, '#40395b', 19)
  for (let i = 0; i < 3; i++) {
    c.save()
    c.translate(0, -61 * i)
    c.scale(1 - i * 0.22, 1 - i * 0.12)
    paint(c, 'M0-169L-84-35Q0-1 84-35Z', '#183960')
    paint(c, 'M0-171L-77-52Q-53-59 -49-47Q-36-24 -19-49Q-11-54 5-38Q19-30 23-44Q35-56 78-50Z', '#c7e6ff')
    c.restore()
  }
}
function prize(c, kind, t) {
  if (kind === 'ice') {
    ellipse(c, 0, 55, 77, 16, '#1640a883')
    for (const a of [-1, 1, 0]) {
      c.save()
      c.translate(a * 29, 55)
      c.rotate(a * 0.38)
      if (a) c.scale(0.8, 0.7)
      paint(c, 'M-33 0L-35-93 0-148 36-93 32 0Z', '#1952d1', snow, 4)
      paint(c, 'M-33 0L0-148 1-20Z', '#89f4ff')
      paint(c, 'M0-148L1-20 36-93Z', '#328eff')
      paint(c, 'M-35-93L0-148 -7-101Z', snow)
      c.restore()
    }
    return
  }
  if (kind === 'ring') {
    for (const [width, color] of [
      [29, '#ffb83250'],
      [16, '#ab5d18'],
      [12, gold],
      [4, '#ffffee'],
    ])
      ellipse(c, 0, 0, 118, 133, null, color, width)
    halo(c, 0, -133, 51, '#fff3ae')
    return
  }
  c.translate(0, sin(t * 3) * 5)
  halo(c, 0, 0, 99, '#fff1ab')
  if (kind === 'fish') {
    c.rotate(-0.18)
    paint(c, 'M-60 0Q-19-56 35-6L60-27Q51 0 60 27L35 6Q-19 56-60 0Z', '#d77928', '#fff2b6', 5)
    paint(c, 'M-13-24Q-2 0-13 24M3-19Q17 0 3 19M16-13Q28 0 16 13', null, '#ffdd8b', 4)
    ellipse(c, -33, -5, 5, 5, '#562616')
  } else if (sprite.naturalWidth) {
    c.drawImage(sprite, ...spriteBoxes[kind === 'gift' ? 0 : 6], -57, -59, 114, 118)
  }
}
function sleigh(c, run, travel) {
  const { time: t, dash, bank, hit } = run
  c.rotate((Math.abs(bank) < 0.012 ? 0 : bank * 0.2) + hit * 0.07 * sin(45 * t))
  for (const sign of [-1, 1]) {
    c.save()
    c.scale(sign, 1)
    const gallop = 7 * t + travel * 0.12 + sign
    c.translate(75, -43 + sin(gallop) * 5)
    for (const d of [-1, 1]) {
      c.save()
      c.scale(d, 1)
      paint(c, 'M8-49Q41-63 34-93M29-67L47-86M21-57L16-81', null, '#603629', 7)
      paint(c, `M14-6L24 ${32 + 9 * sin(gallop + d)}`, null, '#63352a', 11)
      c.restore()
    }
    ellipse(c, 0, -41, 22, 25, '#9b532b')
    ellipse(c, 0, -17, 20, 9, '#ca2041', gold, 3)
    ellipse(c, 0, 1, 26, 27, '#b86932')
    ellipse(c, 0, 4, 9, 12, snow)
    c.restore()
    c.save()
    c.scale(sign, 1)
    paint(c, 'M37 4Q92 32 94-62', null, '#612333', 5)
    paint(c, 'M67 47V99M51 104H87', null, gold, 10)
    for (let i = 0; i < 15; i++) {
      const u = (i * 0.619 + 0.15 * travel) % 1
      ellipse(c, 67 + cos(i) * (5 + 12 * u), 112 + u * (60 + run.speed * 2), 2.7 * (1 - u), 7 * (1 - u), '#ffec93cf')
    }
    if (dash > 0) {
      c.fillStyle = vertical(c, 100, 140 * dash, '#fff5bb', '#ffe58600')
      c.fillRect(58, 100, 18, 140 * dash)
    }
    c.restore()
  }
  const enamel = vertical(c, -26, 101, '#ff4441', '#b41231', '#700e21')
  ellipse(c, 0, 0, 64, 51, enamel)
  ellipse(c, 0, -39, 37, 36, '#fff4da')
  paint(c, 'M-35-58Q0-131 52-64Q35-69 31-54Z', '#e22935')
  ellipse(c, 0, -56, 39, 10, snow)
  ellipse(c, 51, -65, 12, 12, snow)
  paint(c, 'M-98 7Q0 42 98 7L83 77Q0 94-83 77Z', enamel, gold, 7)
  paint(c, 'M0 28L7 44 24 46 12 59 15 74 0 66 -15 74 -12 59 -24 46 -7 44Z', gold)
  for (const x of [-60, 60]) {
    halo(c, x, 53, 29, '#ffab37')
    ellipse(c, x, 53, 8, 8, '#fff3aa')
  }
}
export function drawFlight(canvas, run) {
  const c = canvas.getContext('2d')
  const unit = canvas.height / 1000
  const w = canvas.width / unit
  const gap = min(0.282 * w, 327)
  const scale = min(1, gap / 265)
  const { time: t, distance, lane, jump, readyTime = 0 } = run
  const travel = distance + 12 * readyTime
  const cx = w * 0.5 - gap * lane * 0.06
  const near = 18
  const project = (z) => near / (near + z)
  const y = (s) => 220 + 562 * s
  c.save()
  c.scale(unit, unit)
  c.lineJoin = c.lineCap = 'round'
  sky(c, w, t)
  const start = travel % 6
  for (let j = 15; j >= -2; j--) {
    if (j * 6 - start < -9) break
    const s = project(j * 6 - start)
    for (const sign of [-1, 1]) {
      const n = Math.floor(travel / 6) + j + (sign === 1 ? 2 : 0)
      const x = cx + sign * (gap * 1.78 + ((n % 3 === 0 ? 135 : 6) + sin(n) * 37) * scale) * s
      c.save()
      c.translate(x, 220 + (562 + 160 * scale) * s)
      c.scale(sign * s * scale, s * scale)
      c.globalAlpha = min(1, s * 3.7)
      if (n % 3 === 0) cottage(c, Math.abs(n / 3) % 3)
      else pine(c)
      c.restore()
    }
  }
  for (const id of [-1, 0, 1]) {
    const x = (s) => cx + id * gap * s
    const strip = new Path2D()
    strip.moveTo(x(0.18), y(0.18))
    strip.lineTo(x(1.5) - 51 * scale, y(1.5))
    strip.lineTo(x(1.5) + 51 * scale, y(1.5))
    paint(c, strip, vertical(c, 320, 700, '#eefcff09', '#e5feff55', '#badcff33'))
    for (let z = 75 - (travel % 5); z > -6; z -= 5) {
      const s = project(z)
      ellipse(c, x(s), y(s), 4 * s, 4 * s, '#efffffdb')
    }
  }
  const player = cx + gap * lane
  ellipse(c, player, y(1) + 104 * scale, 111 * scale, 23 * scale, '#2238734d')
  function actor() {
    c.save()
    c.translate(player, y(1) - 168 * jump + (9 - 6 * min(1, distance / 14)) * sin(3 * t))
    c.scale(scale, scale)
    sleigh(c, run, travel)
    c.restore()
  }
  const visible = run.items.filter((o) => !o.taken && o.at - distance < 75 && o.at - distance > -7)
  visible.sort((a, b) => b.at - a.at)
  let drawn = false
  for (const o of visible) {
    const z = o.at - distance
    if (z < 0 && !drawn) {
      actor()
      drawn = true
    }
    const s = project(z)
    c.save()
    c.translate(cx + o.lane * gap * s, y(s))
    c.scale(s * scale, s * scale)
    c.globalAlpha = min(1, max(0, (75 - z) * 0.17))
    prize(c, o.kind, t + o.at)
    c.restore()
  }
  if (!drawn) actor()
  for (let i = 0; i < 56; i++) {
    const x = ((i * 0.618) % 1) * w + sin(i + t) * 12
    const y = (i * 257 + t * 42 + travel * (3 + i * 0.14)) % 1000
    const r = 1 + (i % 3)
    ellipse(c, x, y, r, r, '#f2f8ff88')
  }
  c.restore()
}
