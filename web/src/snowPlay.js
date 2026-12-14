import { clamp } from './data.js'

export const lanterns = {
  leftLamp: [618, 684, '左路灯'],
  rightLamp: [1368, 687, '右路灯'],
  leftWall: [874, 525, '左壁灯'],
  rightWall: [1120, 525, '右壁灯'],
}

export const snowySpot = [435, 715]
export const costumes = {
  hat: ['绒球帽', '小熊帽', '礼帽'],
  scarf: ['松绿', '莓红', '冰蓝'],
  face: ['微笑', '眨眼', '大笑'],
}
export const validSnowy = (style) =>
  style &&
  Object.keys(costumes).every(
    (key) => Number.isInteger(style[key]) && style[key] >= 0 && style[key] < costumes[key].length,
  )

const levels = [
  { y: 0.405, r: 0.61, h: 0.49 },
  { y: 1.05, r: 0.477, h: 0.42 },
  { y: 1.737, r: 0.47, h: 0.413 },
]

const ease = (k) => k * k * (3 - 2 * k)
const lerp = (a, b, k) => a + (b - a) * k

// Positions are in viewport pixels. Both renderers use these centers, so a
// snowball released over its outline lands on the same spot after resizing.
export class SnowBuild {
  id = 'snowman'
  count = 0
  heights = [0, 0, 0]
  progress = 0
  angle = 0
  time = 0
  yaw = 0
  wave = 0
  focus = 0
  landing = 0
  reveal = 0
  stage = 'roll'

  constructor(game, edit = false) {
    this.game = game
    this.style = game.snowy ? { ...game.snowy } : { hat: 0, scarf: 0, face: 0 }
    if (edit && game.snowy) {
      this.count = 3
      this.heights.fill(1)
      this.stage = 'dress'
      this.reveal = 1
      this.wave = 1
    }
  }
  get layout() {
    const { lastW: w, lastH: h } = this.game
    const compact = h < 530
    const room = ease(this.reveal)
    const floor = Math.min(h * (compact ? 0.78 : 0.75), h - (compact ? 67 : 140))
    const top = compact ? 53 : 93
    const scale = Math.min((floor - top) / 2.69, w / lerp(3.92, 2.22, room), h * 0.222)
    const base = floor - Math.max(0, floor - top - 2.65 * Math.min(w / 2.22, h * 0.222)) * 0.24
    const offset = Math.min(w * 0.204, scale * 1.24) * (1 - room)
    return { w, h, base, scale, x: w / 2 - offset, start: w / 2 + offset }
  }
  get target() {
    return this.outline(this.count)
  }
  outline(index) {
    const { x, base, scale } = this.layout
    const { r, h, y } = levels[Math.min(2, index)]
    return { x, y: base - y * scale, rx: r * scale, ry: h * scale }
  }
  get ball() {
    if (this.stage === 'dress') return null
    const { base, scale, start } = this.layout
    const target = this.target
    const r = lerp(scale * 0.214, target.rx, this.progress)
    const dx = this.rolling ? Math.sin(this.rolling * Math.PI * 2) * scale * 0.43 : 0
    const x = this.drag?.x ?? start + dx
    const y = this.drag && this.stage === 'place' ? this.drag.y : base - r
    if (!this.flight) return { x, y, r }
    const { from, t } = this.flight
    return {
      x: lerp(from.x, target.x, ease(t)),
      y: lerp(from.y, target.y, t) - scale * 0.65 * Math.sin(Math.PI * t),
      r,
    }
  }
  grow(amount) {
    const old = this.progress
    this.progress = clamp(old + amount, 0, 1)
    this.angle += (this.progress - old) * Math.PI * 2.2
    if (this.progress >= 0.995) {
      this.progress = 1
      this.rolling = 0
      this.stage = 'place'
      this.game.audio.play('bell')
    }
    if ((this.progress === 1 && old < 1) || Math.round(old * 100) !== Math.round(this.progress * 100))
      this.game.sync()
  }
  stack() {
    if (this.stage !== 'place') return
    this.flight = { from: this.ball, t: 0 }
    this.drag = null
    this.stage = 'stack'
    this.game.audio.play('throw')
    this.game.sync()
  }
  land() {
    this.flight = null
    this.burst = this.target
    this.landing = 1
    if (this.count) this.heights[this.count - 1] = 1
    this.heights[this.count++] = 0.7
    this.progress = 0
    this.angle = 0
    this.stage = this.count === 3 ? 'dress' : 'roll'
    if (this.count === 3) this.wave = 1
    this.game.audio.play(this.count === 3 ? 'gift' : 'pack')
    this.game.sync()
  }
  change(key, by) {
    const choices = costumes[key]
    this.style[key] = (this.style[key] + by + choices.length) % choices.length
    this.focus = Object.keys(costumes).indexOf(key)
    this.game.audio.play('tap')
    this.wave = 1
    this.game.sync()
  }
  command(key) {
    if (this.stage === 'dress') {
      if (key === 'throw') return this.game.placeSnowy({ ...this.style })
      if (key === 'left' || key === 'right')
        return this.change(Object.keys(costumes)[this.focus], key === 'left' ? -1 : 1)
      if (key === 'up' || key === 'down') {
        this.focus = (this.focus + (key === 'up' ? 2 : 1)) % 3
        this.game.sync()
      }
      return
    }
    if (key !== 'throw') return
    if (this.stage === 'place') return this.stack()
    if (this.stage === 'roll' && !this.rolling) {
      this.drag = null
      this.rolling = Math.max(0.001, this.progress)
      this.game.audio.play('roll')
      this.game.sync()
    }
  }
  down(nx, ny, w, h) {
    if (this.flight || this.rolling) return
    const x = nx * w,
      y = ny * h
    if (this.stage === 'dress') {
      this.drag = { x, y, turn: this.yaw }
      return
    }
    const b = this.ball
    if (Math.hypot(x - b.x, y - b.y) <= Math.max(b.r + 22, 48)) {
      this.drag = { x: b.x, y: b.y, ox: x - b.x, oy: y - b.y, moved: false }
    } else if (this.stage === 'place' && this.near(x, y)) this.stack()
  }
  near(x, y) {
    const target = this.target
    return Math.hypot((x - target.x) / target.rx, (y - target.y) / target.ry) < 1.15
  }
  move(nx, ny, w, h) {
    const d = this.drag
    if (!d) return
    const { scale, base } = this.layout
    if (this.stage === 'dress') {
      this.yaw = d.turn + ((nx * w - d.x) * 3.6) / scale
      return
    }
    const x = clamp(nx * w - d.ox, 0.25 * scale, w - 0.25 * scale)
    const delta = Math.abs(x - d.x)
    if (delta > 0.5 || Math.abs(ny * h - d.oy - d.y) > 6) d.moved = true
    if (this.stage === 'roll') {
      if (delta > 2 && !d.sound) {
        this.game.audio.play('roll')
        d.sound = true
      }
      this.grow(delta / (scale * 1.6))
    }
    d.x = x
    d.y = clamp(ny * h - d.oy, 0, base)
  }
  up(nx, ny, w, h) {
    if (!this.drag) return
    this.move(nx, ny, w, h)
    const drag = this.drag
    if (this.stage === 'dress') {
      this.wave = 1
    } else if (!drag.moved) this.command('throw')
    else if (this.stage === 'place' && this.near(drag.x, drag.y)) this.stack()
    this.cancel()
  }
  cancel() {
    this.drag = null
  }
  step(dt) {
    this.time += dt
    this.landing = Math.max(0, this.landing - dt * 1.9)
    if (this.count) this.heights[this.count - 1] = 1 - 0.3 * this.landing
    this.wave = Math.max(0, this.wave - dt * 0.58)
    if (this.rolling) {
      this.rolling += dt * 1.16
      this.grow(this.rolling - this.progress)
    } else if (this.flight) {
      this.flight.t = Math.min(1, this.flight.t + dt * 2.35)
      if (this.flight.t === 1) this.land()
    } else if (this.stage === 'dress') {
      this.reveal = Math.min(1, this.reveal + dt * 1.64)
      if (!this.drag) {
        this.yaw = Math.atan2(Math.sin(this.yaw), Math.cos(this.yaw)) * Math.exp(-dt * 4.5)
      }
    }
  }
}
