const vectors = { right: [1, 0], left: [-1, 0], up: [0, -1], down: [0, 1] }
const same = (a, b) => a.x === b.x && a.z === b.z
const turn = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from))

// The simulation moves one square at a time. Both renderers use the same
// interpolated poses, with heading 0 facing down the board (+Z).
export class TrainRun {
  id = 'train'
  size = 13
  target = 20

  constructor(game, random = Math.random) {
    this.game = game
    this.random = random
    this.reset()
  }

  reset() {
    this.phase = 'ready'
    this.time = this.elapsed = this.count = this.pickup = this.crash = 0
    this.direction = 'right'
    this.queue = []
    this.turned = false
    this.collision = null
    this.body = [6, 5, 4].map((x) => ({ x, z: 6, heading: Math.PI / 2 }))
    this.cars = []
    this.passenger = { x: 9, z: 6, index: 0 }
    this.cancel()
    this.pose()
  }

  get interval() {
    return 0.32 - 0.14 * (this.count / this.target)
  }

  nextCell() {
    const [dx, dz] = vectors[this.direction]
    const head = this.body[0]
    return { x: head.x + dx, z: head.z + dz, heading: Math.atan2(dx, dz) }
  }

  obstacle(next) {
    if (next.x < 0 || next.z < 0 || next.x >= this.size || next.z >= this.size) return '边界'
    // A turn into the square being vacated by the tail is legal.
    if (this.body.some((cell, i) => i < this.body.length - 1 && same(cell, next))) return '车厢'
    return null
  }

  placePassenger() {
    const free = []
    const head = this.body[0]
    for (let z = 0; z < this.size; z++) {
      for (let x = 0; x < this.size; x++) {
        if (Math.abs(x - head.x) + Math.abs(z - head.z) < 3) continue
        if (!this.body.some((cell) => cell.x === x && cell.z === z)) free.push({ x, z })
      }
    }
    return { ...free[Math.floor(this.random() * free.length)], index: this.count }
  }

  command(key) {
    if (key === 'restart' || (key === 'start' && ['lost', 'won'].includes(this.phase))) this.reset()
    if (key === 'pause' && this.phase === 'running') {
      this.phase = 'paused'
      this.cancel()
      this.game.sync()
      return
    }
    if (this.phase === 'paused' && key !== 'pause' && key !== 'start') return
    if (this.phase === 'ready' || this.phase === 'paused') {
      if (!['start', 'pause', 'restart'].includes(key) && !vectors[key]) return
      if (key === 'pause' && this.phase === 'ready') return
      this.phase = 'running'
      this.game.audio.play('whistle')
      this.game.sync()
    }
    if (this.phase !== 'running' || !vectors[key] || this.queue.length >= 2) return
    const [x, z] = vectors[this.queue.at(-1) || this.direction]
    const [dx, dz] = vectors[key]
    if (x * dx + z * dz !== 0) return // Never reverse, including between buffered turns.
    // A turn at the very edge can still save the train before impact.
    if (!this.turned && (!this.elapsed || this.obstacle(this.nextCell()))) {
      this.turned = true
      this.elapsed = 0
      this.direction = key
    } else this.queue.push(key)
  }

  down(x, y) {
    if (this.phase === 'running') this.pointer = { x, y }
  }

  move(x, y, w, h) {
    if (!this.pointer) return
    const dx = (x - this.pointer.x) * w
    const dy = (y - this.pointer.y) * h
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 20) return
    this.cancel()
    this.command(Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'up' : 'down')
  }

  up(...point) {
    this.move(...point)
    this.cancel()
  }

  cancel() {
    this.pointer = null
  }

  advance() {
    const next = this.nextCell()
    this.collision = this.obstacle(next)
    if (this.collision) {
      this.phase = 'lost'
      this.crash = 1
      this.game.audio.play('bump')
      this.game.sync()
      return
    }
    this.body.unshift(next)
    this.turned = !!this.queue.length
    this.direction = this.queue.shift() || this.direction
    if (!same(this.passenger, next)) {
      this.body.pop()
      return
    }
    this.count++
    this.pickup = 1
    if (this.count === this.target) {
      this.phase = 'won'
      this.passenger = null
      this.game.changeBag({ coins: 20 })
      this.game.audio.play('success')
    } else {
      this.passenger = this.placePassenger()
      this.game.audio.play('board')
    }
    this.game.sync()
  }

  pose() {
    const next = this.nextCell()
    const t = this.obstacle(next) ? 0 : this.elapsed / this.interval
    for (let i = 0; i < this.body.length; i++) {
      const from = this.body[i]
      const to = i === 0 ? next : this.body[i - 1]
      const car = (this.cars[i] ??= {})
      car.x = from.x + (to.x - from.x) * t
      car.z = from.z + (to.z - from.z) * t
      car.heading = from.heading + turn(from.heading, to.heading) * Math.min(1, t * 2)
    }
  }

  step(dt) {
    if (this.phase === 'paused') return
    this.time += dt
    this.pickup = Math.max(0, this.pickup - dt * 2)
    this.crash = Math.max(0, this.crash - dt * 1.5)
    if (this.phase !== 'running') return
    this.elapsed += dt
    while (this.elapsed + 1e-9 >= this.interval && this.phase === 'running') {
      this.elapsed = Math.max(0, this.elapsed - this.interval)
      this.advance()
    }
    if (this.phase !== 'running') this.elapsed = 0
    this.pose()
  }
}
