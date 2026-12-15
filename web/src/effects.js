import { drawLamps } from './lampFallback'
import { drawLittleSnow } from './snowFallback'
import { drawSnowTarget } from './snowTarget'
import { drawVisit, drawHouseCat } from './visit'
import { art } from './art'
import { W, H, spriteBoxes, clamp } from './data'

const { sin, cos, random, PI } = Math
const tau = PI * 2
const rand = (a, b) => a + random() * (b - a)

function halo(color) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const c = canvas.getContext('2d')
  const g = c.createRadialGradient(64, 64, 0, 64, 64, 64)
  g.addColorStop(0, color + 'ff')
  g.addColorStop(0.18, color + 'a8')
  g.addColorStop(0.45, color + '45')
  g.addColorStop(1, color + '00')
  c.fillStyle = g
  c.fillRect(0, 0, 128, 128)
  return canvas
}
const gold = halo('#ffab38'),
  white = halo('#e3f6ff'),
  orange = halo('#ff6018')
function shine(c, img, x, y, r, a) {
  c.globalAlpha = clamp(a, 0, 1)
  c.drawImage(img, x - r, y - r, r * 2, r * 2)
}
function twinkle(c, x, y, r, color, alpha = 1) {
  c.globalAlpha = clamp(alpha, 0, 1)
  c.fillStyle = color
  c.beginPath()
  c.moveTo(x, y - r)
  for (let i = 1; i < 8; i++) {
    const d = r * (i % 2 ? 0.18 : 1)
    c.lineTo(x + sin((i * PI) / 4) * d, y - cos((i * PI) / 4) * d)
  }
  c.fill()
}

// Locations of the star and the light garlands in the unzoomed scene render.
const treeLights = [
  [415, 293],
  [375, 344],
  [463, 333],
  [404, 380],
  [352, 429],
  [461, 428],
  [410, 475],
  [343, 505],
  [477, 521],
  [393, 565],
  [323, 611],
  [495, 620],
]
function lightTree(c, t, magic) {
  const energy = Math.min(1, magic * 0.42)
  shine(c, gold, 418, 239, 92, energy * 0.72)
  treeLights.forEach(([x, y], i) => {
    const pulse = (0.5 + 0.5 * sin(5 * t - i * 1.2)) ** 3
    shine(c, gold, x, y, 43, energy * pulse * 0.82)
  })
}

function candle(c, t, x, y, scale) {
  c.save()
  c.globalCompositeOperation = 'lighter'
  shine(c, orange, x, y - 18 * scale, 245 * scale, 0.19 + 0.03 * sin(7 * t))
  shine(c, gold, x, y - 29 * scale, 96 * scale, 0.64 + 0.05 * sin(t * 6))
  c.globalCompositeOperation = 'source-over'
  flame(c, t, x, y, 22 * scale, 68 * scale)
  c.restore()
}
function flame(c, t, x, y, w, h, alpha = 0.98) {
  const dx = sin(t * 6.2) * w * 0.22 + cos(t * 4.6) * w * 0.13
  const top = y - h * (1 + 0.058 * sin(t * 10))
  const g = c.createLinearGradient(x, y, x, top)
  g.addColorStop(0, '#7375ff')
  g.addColorStop(0.19, '#fff2b5')
  g.addColorStop(0.58, '#fffbea')
  g.addColorStop(1, '#ffb320')
  c.fillStyle = g
  c.globalAlpha = alpha
  c.beginPath()
  c.moveTo(x, y)
  c.bezierCurveTo(x - w, y - h * 0.06, x - w * 0.46, y - h * 0.51, x + dx, top)
  c.bezierCurveTo(x + dx + w * 0.07, y - h * 0.65, x + w * 1.28, y - h * 0.05, x, y)
  c.fill()
}

export class Effects {
  constructor(canvas) {
    this.c = canvas.getContext('2d')
    this.items = new Image()
    this.items.src = art.items
    this.snow = Array.from({ length: 520 }, () => [rand(0, W), rand(0, H), random() ** 2, rand(0, tau)])
    this.particles = []
  }
  setQuality(quality) {
    const k = [0.66, 1, 1.4][quality]
    this.c.canvas.width = W * k
    this.c.canvas.height = H * k
    this.c.setTransform(k, 0, 0, k, 0, 0)
  }
  item(i, x, y, width, rotation = 0) {
    if (!this.items.naturalWidth) return
    const c = this.c
    c.save()
    c.globalAlpha = 1
    c.translate(x, y)
    c.rotate(rotation)
    c.shadowColor = '#240300bb'
    c.shadowBlur = width * 0.16
    c.shadowOffsetY = width * 0.07
    c.drawImage(this.items, ...spriteBoxes[i], -width / 2, -width / 2, width, width)
    c.restore()
  }
  burst(x, y, big = false, cold = false, scale = 1) {
    const color = cold
      ? '#96eaff'
      : ['#ffd269', '#ff647a', '#9efdff', '#b399ff', '#7dffae'][Math.floor(rand(0, 5))]
    const count = big ? 128 * scale : 35
    for (let i = 0; i < count; i++) {
      const a = (i * tau) / count
      const v = big ? rand(95, 240) * scale : rand(35, 141)
      this.particles.push({
        x,
        y,
        vx: cos(a) * v,
        vy: sin(a) * v - (big ? 40 * scale : 58),
        drag: big ? 1.2 : 1.7,
        g: big ? 80 : 135,
        size: rand(1.6, 3.4) * scale,
        color: i % 4 ? color : '#ffeda6',
        age: 0,
        life: rand(0.63, 1.34) * (big ? 1.55 : 1),
        big,
      })
    }
    if (this.particles.length > 1500) this.particles.splice(0, this.particles.length - 1500)
  }
  fallback(game) {
    const c = this.c
    const { scene, t, config, lit, magic, energy } = game
    c.globalCompositeOperation = 'lighter'
    if (scene === 'snow') {
      drawLamps(c, game.lamps)
      if (game.snowy) {
        c.save()
        c.globalCompositeOperation = 'source-over'
        c.globalAlpha = 1
        drawLittleSnow(c, 435, 828, 84, t, game.snowy, undefined, Math.min(1, game.wave / 1.2))
        c.restore()
      }
      if (magic > 0) lightTree(c, t, magic)
      c.globalCompositeOperation = 'source-over'
      const count = config.snow * [2.4, 4, 5.2][config.quality]
      for (let i = 0; i < count; i++) {
        const [x0, y0, z, phase] = this.snow[i]
        const x = ((x0 + t * (14 + z * 19) + sin(t * 0.7 + phase) * (15 + 25 * z)) % (W + 100)) - 50
        const y = ((y0 + t * (24 + z * 82)) % (H + 25)) - 12
        const r = 1 + z * 3.7
        if (z > 0.82) shine(c, white, x, y, r * 2, 0.66)
        else {
          c.globalAlpha = 0.33 + 0.43 * (sin(t + phase) * 0.5 + 0.5)
          c.fillStyle = '#fbfeff'
          c.beginPath()
          c.arc(x, y, r * 0.62, 0, tau)
          c.fill()
        }
      }
    } else if (scene === 'room') {
      const f = 0.48 + 0.1 * sin(t * 6) + 0.09 * sin(t * 11) + 0.08 * sin(t * 17)
      shine(c, orange, 814, 502, 210, f * 0.53)
      for (let i = 0; i < 7; i++) {
        const x = 757 + i * 19
        const height = 53 + sin(i * 18 + t * 6) * 17 + (56 - Math.abs(x - 814)) * 0.57
        flame(c, t + i, x, 501, 22, height, 0.28)
      }
      if (lit) candle(c, t, 1353, 639, 0.4)
      c.globalCompositeOperation = 'source-over'
      for (const o of game.decorations) this.item(o.i, o.x, o.y, o.size, o.rot)
      drawHouseCat(c, game)
      if (game.gift && !game.edit) {
        const { x, y, age } = game.gift
        shine(c, gold, x, y, 88, 0.5)
        this.item(0, x, y, 82, age < 0.83 ? sin(age * 7) * 0.48 : 0.09 * sin(t * 2))
      }
    } else {
      if (lit) candle(c, t, 1343, 398, 1)
      if (energy > 0) shine(c, gold, game.key.x, game.key.y, 97 * game.orb.size, 0.29 * energy)
    }
  }
  play(game) {
    const c = this.c
    c.clearRect(0, 0, W, H)
    if (game.mini.id === 'flight') return
    c.save()
    c.translate(game.left, game.top)
    c.scale(1 / game.scale, 1 / game.scale)
    if (game.mini.id === 'snowman') drawSnowTarget(c, game.mini)
    else {
      if (!game.objects.renderer) drawHouseCat(c, game)
      drawVisit(c, game.mini, game.lastW, game.lastH, !game.objects.renderer)
    }
    c.restore()
  }
  draw(game, dt) {
    const c = this.c
    const { t } = game
    c.clearRect(0, 0, W, H)
    c.save()
    if (game.isometric && game.scene === 'snow') {
      c.fillStyle = '#f6faff'
      const n = game.config.snow * [2.6, 4.3, 5.2][game.config.quality]
      for (let i = 0; i < n; i++) {
        const [x0, y0, z, phase] = this.snow[i]
        const x = (x0 + sin(t * 0.58 + phase) * 23 + t * (10 * z + 6)) % W
        const y = (y0 + t * (21 + z * 38)) % H
        c.globalAlpha = 0.33 + 0.5 * z
        c.beginPath()
        c.arc(x, y, 0.85 + z * 2.1, 0, tau)
        c.fill()
      }
      c.globalAlpha = 1
    }
    if (!game.objects.renderer && !game.isometric) {
      this.fallback(game)
      if (game.exploring) {
        c.globalCompositeOperation = 'source-over'
        c.globalAlpha = 1
        game.tour.draw(dt,c)
      }
    }
    c.globalCompositeOperation = 'lighter'
    for (const p of this.particles) {
      p.age += dt
      if (p.age >= p.life) continue
      const a = 1 - p.age / p.life
      const drag = Math.exp(-p.drag * dt)
      p.vx *= drag
      p.vy = p.vy * drag + p.g * dt
      p.x += p.vx * dt
      p.y += p.vy * dt
      if (p.big) {
        c.globalAlpha = a * 0.86
        c.strokeStyle = p.color
        c.lineWidth = p.size * a
        c.beginPath()
        c.moveTo(p.x, p.y)
        c.lineTo(p.x - p.vx * 0.085, p.y - p.vy * 0.085)
        c.stroke()
      }
      const b = a * (0.77 + 0.23 * sin(30 * p.age + p.x))
      shine(c, gold, p.x, p.y, 5 * p.size, b * 0.5)
      twinkle(c, p.x, p.y, p.size * (p.big ? 1.3 : 1.95), p.color, b)
    }
    this.particles = this.particles.filter((p) => p.age < p.life)
    if (game.cursor) {
      const { x, y } = game.cursor
      shine(c, gold, x, y, 36, 0.85)
      twinkle(c, x, y, 13 + sin(4 * t) * 3, '#fff4bd')
    }
    c.restore()
  }
}
