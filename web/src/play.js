import { clamp } from './data.js'

export const initialBag = { gift: 0, stocking: 0, fish: 3, best: 0, fed: 0, coins: 0, owned: 0 }
export const supplies = { gift: '圣诞礼盒', stocking: '圣诞袜', fish: '小鱼饼' }
const lanes = [-1, 0, 1]
const different = (lane) => (lane === 0 ? (Math.random() < 0.5 ? -1 : 1) : 0)

// Each stretch leads to a ring. Later stretches require jumps along the trail.
// Longitudinal positions stay in world units as the speed increases.
export class FlightRun {
  id = 'flight'
  phase = 'ready'
  readyTime = 0
  time = 0
  distance = 0
  lane = 0
  target = 0
  bank = 0
  jump = 0
  jumpTime = 0
  hit = 0
  dash = 0
  score = 0
  lives = 3
  rings = 0
  stock = { gift: 0, stocking: 0, fish: 0 }
  items = []
  stretch = 0
  path = 0
  feedback = ''
  until = 0

  constructor(game) {
    this.game = game
    this.extend()
  }
  extend() {
    const n = this.stretch++
    const start = n * 108
    const add = (lane, offset, kind) => this.items.push({ lane, at: start + offset, kind, taken: false })
    if (!n) {
      add(-1, 11, 'stocking')
      add(1, 19, 'fish')
      add(1, 37, 'ice')
    }
    for (let i = 0; i < 3; i++) {
      const z = i * 32
      if (n === 0) this.path = 0
      else if (i === 0 || (i === 1 && n > 2)) this.path = different(this.path)
      const lane = this.path
      add(lane, z + 16, 'gift')
      add(lane, z + 24, i === 1 ? 'fish' : 'stocking')
      if (i !== 2) add(lane, z + 32, 'gift')
      const outside = lanes.filter((v) => v !== lane)
      if (n || i > 0) {
        const side = Math.random() < 0.5 ? 0 : 1
        add(outside[side], z + 24, 'ice')
        if (n > 1 && i === 1) add(outside[1 - side], z + 24, 'ice')
      }
    }
    if (n >= 2) add(this.path, 40, 'ice')
    add(this.path, 100, 'ring')
  }
  get nextLane() {
    return this.items.find((item) => item.kind === 'ring' && item.at > this.distance)?.lane
  }
  // Only time in flight counts. Passing a ring gives brief protection, but
  // the continuous acceleration never depends on the shield's countdown.
  get speed() {
    return 56 - 34 * Math.exp(-(this.time - this.readyTime) / 11)
  }
  get stars() {
    if (this.rings < 3) return this.rings ? 1 : 0
    return this.lives === 3 && this.score >= 500 ? 3 : 2
  }
  say(text, duration = 1.15) {
    this.feedback = text
    this.until = this.time + duration
  }
  command(key) {
    if (key === 'pause') {
      if (this.phase === 'running') this.phase = 'paused'
      else if (this.phase === 'paused') this.phase = 'running'
      this.game.sync()
      return
    }
    if (this.phase === 'won' || this.phase === 'lost') {
      if (key === 'start') this.game.enter('flight')
      return
    }
    if (this.phase === 'paused' && key !== 'start') return
    if (this.phase !== 'running') {
      this.phase = 'running'
      this.game.audio.play('flight')
    }
    if (key === 'left' || key === 'right') this.target = clamp(this.target + (key === 'left' ? -1 : 1), -1, 1)
    if (key === 'jump' && !this.jumpTime) {
      this.jumpTime = 0.001
      this.game.audio.play('jump')
    }
    this.game.sync()
  }
  down(x, y) {
    this.start = { x, y }
  }
  move(x, y, w, h) {
    if (!this.start) return
    const dx = (x - this.start.x) * w,
      dy = (y - this.start.y) * h
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 23) return
    this.start = null
    if (Math.abs(dy) > Math.abs(dx)) {
      if (dy < 0) this.command('jump')
    } else this.command(dx < 0 ? 'left' : 'right')
  }
  up(x, y, w, h) {
    this.move(x, y, w, h)
    if (this.start)
      this.command(this.phase === 'ready' ? 'start' : x < 0.35 ? 'left' : x > 0.65 ? 'right' : 'jump')
    this.cancel()
  }
  cancel() {
    this.start = null
  }
  take(item) {
    const game = this.game
    if (item.kind === 'ice') {
      if (this.hit > 0 || this.jump > 0.27 || this.dash > 0) return
      this.hit = 1.05
      this.lives--
      this.say('撞到冰晶了')
      game.audio.play('ice')
      if (!this.lives) this.phase = 'lost'
    } else if (item.kind === 'ring') {
      this.rings++
      this.score += 100
      this.dash = 0.8
      this.say('礼物已送达  +100')
      game.audio.play('gift')
      if (this.rings === 3) {
        this.phase = 'won'
        this.prize = this.stars === 3 ? 12 : 8
        game.changeBag({ coins: this.prize })
        game.ui({ reward: 2 })
        game.audio.play('success')
      }
    } else {
      this.stock[item.kind]++
      this.score += item.kind === 'fish' ? 25 : 10
      game.changeBag({ [item.kind]: 1 })
      game.audio.play('pickup')
    }
    item.taken = true
    item.takenAt = this.time
    if (this.score > game.bag.best) game.changeBag({ best: this.score - game.bag.best })
    game.sync()
  }
  step(dt) {
    if (this.phase === 'ready') {
      this.readyTime += dt
      this.time += dt
      return
    }
    // Evaluate both the jump arc and steering at high frequency. Even near
    // top speed the distance between samples stays below half a world unit.
    while (dt > 0 && this.phase === 'running') {
      const h = Math.min(dt, 1 / 120)
      this.advance(h)
      dt -= h
    }
  }
  advance(dt) {
    const previousSpeed = this.speed
    this.time += dt
    if (this.feedback && this.time >= this.until) {
      this.feedback = ''
      this.game.sync()
    }
    this.hit = Math.max(0, this.hit - dt)
    this.dash = Math.max(0, this.dash - dt)
    if (this.jumpTime) {
      this.jumpTime += dt
      if (this.jumpTime > 0.98) this.jumpTime = 0
      this.jump = Math.sin((Math.PI * this.jumpTime) / 0.98)
    }
    const previous = this.distance
    this.distance += dt * (previousSpeed + this.speed) * 0.5
    const oldLane = this.lane
    this.lane += clamp(this.target - this.lane, -dt * 4.8, dt * 4.8)
    this.bank += (clamp((this.target - this.lane) * 1.9, -1, 1) - this.bank) * (1 - Math.exp(-dt * 10))
    if (this.distance + 90 > this.stretch * 108) this.extend()
    for (const item of this.items) {
      if (item.taken || item.at <= previous || item.at > this.distance) continue
      const u = (item.at - previous) / (this.distance - previous)
      const lane = oldLane + (this.lane - oldLane) * u
      if (Math.abs(lane - item.lane) < (item.kind === 'ice' ? 0.41 : 0.56)) {
        this.take(item)
        if (this.phase !== 'running') break
      } else if (item.kind === 'ring') {
        this.say('错过金环，跟随下一串礼盒')
        this.game.sync()
      }
    }
    this.items = this.items.filter((item) => item.at > this.distance - 11)
  }
}

// The mouth and the launching point are expressed in viewport coordinates.
// Preview and in-flight biscuit share the same time-parametrized parabola.
export const mouth = { x: 0.704, y: 0.452 }
export class CatVisit {
  id = 'cat'
  time = 0
  pet = 0
  eat = 0
  look = 0
  hearts = 0
  lastPet = -2
  from = { x: 0.218, y: 0.709 }
  vx = 0.486
  vy = -1.437
  aiming = false
  feedback = ''
  until = 0
  constructor(game) {
    this.game = game
  }
  say(text) {
    this.feedback = text
    this.until = this.time + 1.7
    this.game.sync()
  }
  stroke() {
    this.pet = 1
    if (this.time - this.lastPet < 0.86) return
    this.lastPet = this.time
    this.game.audio.play('pet')
    this.hearts++
    if (!this.game.bag.fish || this.hearts === 5) {
      const fish = this.hearts === 5 ? 3 : 1
      this.game.changeBag({ fish })
      this.say('猫咪送来小鱼饼 × ' + fish)
      this.hearts = 0
    }
    this.game.sync()
  }
  command(key) {
    if (key === 'pet') return this.stroke()
    if (this.shot) return
    if (key === 'throw') {
      if (!this.game.bag.fish) {
        this.say('轻抚猫咪，领取小鱼饼')
        return
      }
      this.cancel()
      this.shot = { t: 0 }
      this.game.audio.play('throw')
      this.game.sync()
      return
    }
    this.aiming = true
    if (key === 'up' || key === 'down')
      this.vy = clamp(this.vy + (key === 'up' ? -0.055 : 0.055), -1.93, -0.35)
    if (key === 'left' || key === 'right')
      this.vx = clamp(this.vx + (key === 'left' ? -0.026 : 0.026), 0.14, 0.92)
  }
  down(x, y, w, h) {
    const unit = Math.min(w, h)
    if (Math.hypot((x - mouth.x) * w, (y - mouth.y) * h) < unit * 0.227) {
      this.touch = true
      this.stroke()
    } else if (!this.shot) {
      this.pull = { x, y }
      this.aiming = true
    }
  }
  move(x, y, w, h) {
    if (this.touch) {
      this.look = clamp((x - mouth.x) * 5, -1, 1)
      this.stroke()
    }
    if (!this.pull) return
    const dx = (this.pull.x - x) * w,
      dy = (y - this.pull.y) * h
    if (Math.hypot(dx, dy) < 8) {
      this.pull.drag = false
      return
    }
    this.pull.drag = true
    const unit = Math.min(w, h)
    this.vx = clamp((dx / unit) * 2.7, 0.13, 0.91)
    this.vy = -clamp((dy / unit) * 8.7, 0.32, 1.92)
  }
  up(x, y, w, h) {
    if (this.pull) {
      this.move(x, y, w, h)
      if (this.pull.drag) this.command('throw')
    }
    this.cancel()
  }
  cancel() {
    this.pull = null
    this.touch = false
    this.aiming = false
  }
  point(t) {
    return { x: this.from.x + this.vx * t, y: this.from.y + this.vy * t + 1.18 * t * t }
  }
  get biscuit() {
    if (this.shot) return this.point(this.shot.t)
    if (this.pull?.drag) return { x: this.from.x - this.vx * 0.088, y: this.from.y - this.vy * 0.041 }
    return this.from
  }
  hits(p) {
    const w = this.game.lastW,
      h = this.game.lastH
    return Math.hypot((p.x - mouth.x) * w, (p.y - mouth.y) * h) < 0.085 * Math.min(w, h)
  }
  step(dt) {
    this.time += dt
    this.pet = Math.max(0, this.pet - dt * 1.15)
    this.eat = Math.max(0, this.eat - dt * 0.86)
    if (this.feedback && this.time > this.until) {
      this.feedback = ''
      this.game.sync()
    }
    if (!this.touch) this.look *= Math.exp(-dt * 5)
    if (!this.shot) return
    // Substeps avoid skipping past the mouth on slow devices.
    while (dt > 0) {
      const step = Math.min(dt, 1 / 120)
      dt -= step
      this.shot.t += step
      const p = this.point(this.shot.t)
      this.look = clamp((p.x - mouth.x) * 2, -1, 1)
      if (this.hits(p)) {
        this.game.changeBag({ fish: -1, fed: 1, coins: 1 })
        this.game.audio.play('meow')
        this.eat = 1
        this.shot = null
        this.say('接住啦！星币 +1')
        break
      }
      if (p.y > 1.05 || p.x > 1.05) {
        this.shot = null
        this.say('差一点！小鱼饼已放回背包')
        break
      }
    }
  }
}
