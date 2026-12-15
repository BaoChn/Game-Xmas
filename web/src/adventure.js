import { FlightRun, CatVisit, initialBag } from './play'
import { lanterns, SnowBuild, snowySpot, validSnowy } from './snowPlay'
import { HouseCat } from './houseCat'
import { Objects } from './objects'
import { Effects } from './effects'
import { clamp, W, H, hotspots, onTree, read, save } from './data'

const rand = (a, b) => a + Math.random() * (b - a)
const distance = (x, y, p) => Math.hypot(p.x - x, p.y - y)
const box = (x, y, cx, cy, w, h) => Math.abs(x - cx) < w / 2 && Math.abs(y - cy) < h / 2
// Bias narrower landscape crops toward the snowman or the Christmas tree.
function home(scene, root) {
  const span = (root.clientWidth / root.clientHeight) * H
  if (scene === 'snow') return [span > 1100 ? Math.min(836, span / 2 + 54) : 910, 444]
  if (scene === 'room') return [span > 1100 ? Math.min(836, span / 2 + 85) : 840, 448]
  return [836, 446]
}

export class Adventure {
  constructor(root, config, audio, ui, style, Controller) {
    this.classic = style === 'classic'
    this.root = root
    this.world = root.querySelector('.world')
    this.objects = new Objects(this.world)
    this.fx = new Effects(root.querySelector('.fx'))
    this.t = 0
    this.last = performance.now()
    this.keys = new Set()
    this.pointers = new Map()
    this.audio = audio
    this.ui = ui
    this.bag = { ...initialBag, ...read('bag', {}) }
    this.cat = new HouseCat()
    const snowy = read('snowy', null)
    this.snowy = validSnowy(snowy) ? snowy : null
    const lamps = read('lamps', {})
    this.lamps = Object.fromEntries(Object.keys(lanterns).map((id) => [id, lamps[id] !== false]))
    this.treeRevision = 0
    this.decorations = read('tree', [])
    this.lit = read('candle', false)
    this.energy = 0
    this.angle = 0
    this.scene = 'snow'
    this.tour = new Controller(this)
    this.configure(config)
    this.go('snow')
    this.frame = requestAnimationFrame(this.animate)
  }
  get exploring() {
    return this.scene !== 'globe' && !this.edit && !this.mini
  }
  get isometric() {
    return this.exploring && !this.classic
  }
  configure(config) {
    if (this.config?.quality !== config.quality) {
      this.objects.show(this.scene, config.quality, this.isometric)
      this.dirty = true
      this.fx.setQuality(config.quality)
    }
    this.config = config
    this.audio.set({ ...config, scene: this.scene })
    this.world.style.filter = config.brightness === 100 ? '' : 'brightness(' + config.brightness + '%)'
  }
  go(scene) {
    this.scene = scene
    this.dirty = true
    this.audio.set({ scene })
    this.objects.show(scene, this.config.quality, !this.classic && scene !== 'globe')
    this.world.style.backgroundImage =
      this.objects.renderer || (!this.classic && scene !== 'globe') ? 'none' : 'var(--art-' + scene + ')'
    this.hover = null
    this.look = 0
    this.greeting = 0
    this.chat = null
    this.wave = 0
    this.fx.particles = []
    this.magic = 0
    this.mini = null
    this.fireworkTimer = rand(2.5, 6)
    this.edit = false
    this.previous = null
    this.sleigh = {
      x: this.root.clientWidth / this.root.clientHeight < 0.95 ? 875 : 652,
      y: 108,
      size: 306,
      active: true,
      speed: 38,
    }
    this.gift = null
    this.giftTimer = rand(6, 11)
    this.tour.show(scene)
    if (this.classic) this.tour.follow = true
    this.setZoom(0)
    this.center = home(scene, this.root)
    this.resetInputs()
    this.layout()
    this.sync()
  }
  sync() {
    this.ui({
      scene: this.scene,
      edit: this.edit,
      mini: this.mini?.id,
      bag: this.bag,
      lit: this.lit,
      hasGift: !!this.gift,
      chat: this.chat,
      prompt: this.tour.prompt,
      destination: this.tour.pending?.name,
      exploring: this.exploring,
      snowy: this.snowy,
      lamps: this.lamps,
      count: this.decorations.length,
    })
  }
  resetInputs() {
    this.hover = null
    this.pinch = null
    this.keys.clear()
    this.pointers.clear()
    this.cursor = null
    this.drag = null
    this.mini?.cancel()
    this.tour.stick = [0, 0]
  }
  setZoom(value, point) {
    if (this.mini || this.edit) return
    const z = clamp(value, 0, 100)
    if (this.isometric) this.tour.zoom(z, point)
    else if (point) {
      const f = 1 - (1 + 0.018 * this.zoom) / (1 + 0.018 * z)
      this.center = this.center.map((c, i) => c + (point[i] - c) * f)
    }
    if (z === 0 && this.zoom > 0) this.center = home(this.scene, this.root)
    this.zoom = z
    this.ui({ zoom: z })
  }
  layout() {
    const w = this.root.clientWidth,
      h = this.root.clientHeight
    // Keep the visible picture undistorted; narrow screens pan across the scene.
    const base = Math.max(w / W, h / H)
    // On portrait displays, fit the crystal and its key together on the table.
    // Use the unzoomed width so zooming in still magnifies the whole assembly.
    const size = clamp(w / base / 782, 0.4, 1)
    if (this.orb?.size !== size) {
      this.orb = { size, cy: 441 + 220 * (1 - size) }
      this.key = { x: 836 + 311 * size, y: this.orb.cy + 242 * size }
      this.world.style.setProperty('--key-x', this.key.x + 'px')
      this.world.style.setProperty('--key-y', this.key.y + 'px')
    }
    this.scale = this.edit
      ? Math.max(base, Math.min((h - 110) / 655, (w - 38) / 585))
      : base * (1 + (this.isometric ? 0 : this.zoom) * 0.018)
    const vw = w / this.scale,
      vh = h / this.scale
    // Keep the actor visible on cropped displays without snapping the camera
    // back when a player drags the scenery to inspect a distant hotspot.
    if (this.classic && this.exploring && this.tour.follow) {
      const { x, z } = this.tour.walker
      const dx = vw * 0.14,
        dy = vh * 0.11
      this.center = [clamp(this.center[0], x - dx, x + dx), clamp(this.center[1], z - 110 - dy, z - 110 + dy)]
    }
    if (this.edit) {
      this.center = [305 + (w > 820 ? 110 : 0), 322 + (w > 820 ? 0 : 35)]
    }
    const centerX = clamp(this.center[0], vw / 2, W - vw / 2)
    const centerY = clamp(this.center[1], vh / 2, H - vh / 2)
    this.center = [centerX, centerY]
    this.left = centerX - vw / 2
    this.top = centerY - vh / 2
    const transform =
      'translate3d(' +
      -this.left * this.scale +
      'px,' +
      -this.top * this.scale +
      'px,0) scale(' +
      this.scale +
      ')'
    if (this.transform !== transform) {
      this.transform = transform
      this.world.style.transform = transform
      this.world.style.setProperty('--inv', 1 / this.scale)
    }
    this.visibleWidth = vw
    this.visibleHeight = vh
  }
  point(e) {
    return [e.clientX / this.scale + this.left, e.clientY / this.scale + this.top]
  }
  hit(x, y) {
    if (this.edit) return onTree(x, y) || this.ornament(x, y) >= 0 ? 'place' : null
    if (this.isometric) return this.tour.hit(x, y)
    if (this.exploring) {
      const actor = this.tour.hit(x, y)
      if (actor) return actor
    }
    if (this.scene === 'snow') {
      const s = this.sleigh
      if (s.active && box(x, y, s.x, s.y, s.size * 1.1, s.size * 0.45)) return 'sleigh'
      for (const [id, [cx, cy]] of Object.entries(lanterns)) {
        const center = this.objects.anchors[id] || [cx, cy]
        if (box(x, y, ...center, id.endsWith('Wall') ? 53 : 78, id.endsWith('Wall') ? 62 : 164)) return id
      }
      if (this.snowy && !this.objects.renderer && box(x, y, ...snowySpot, 158, 228)) return 'little'
      // Match the two gables and the long roof in the reference view.
      const roof = Math.min(190, 85 + Math.abs(x - 1000), 168 + Math.abs(x - 661))
      const sky = y < (x < 563 ? 363 : x > 1325 && x < 1453 ? 99 : roof)
      if (this.objects.renderer) return this.objects.hit(x, y) || (sky ? 'sky' : 'snow')
      if (box(x, y, 987, 548, 190, 220) || box(x, y, 950, 692, 396, 105)) return 'door'
      if (box(x, y, 188, 670, 245, 398)) return 'man'
      if (y > 214 && y < 748 && Math.abs(x - 416) < (y - 200) * 0.31 + 44) return 'pine'
      return sky ? 'sky' : 'snow'
    }
    if (this.objects.renderer) {
      const wind = this.objects.anchors.wind
      if (wind && box(x, y, ...wind, 98, 120)) return 'wind'
      const gift = this.objects.anchors.gift
      if (gift && this.gift && box(x, y, ...gift, 102, 102)) return 'gift'
      return this.objects.hit(x, y) || 'sparkle'
    }
    if (this.scene === 'room') {
      if (!this.edit && this.gift && distance(x, y, this.gift) < 86) return 'gift'
      const [cx, cy, scale] = this.cat.projected
      if (box(x, y, cx, cy, scale * 1.15, scale * 1.05)) return 'cat'
      if (box(x, y, 275, 655, 330, 112)) return 'parcel'
      if (box(x, y, 870, 665, 108, 138)) return 'frame'
      if (box(x, y, 1118, 654, 207, 231) || box(x, y, 1354, 695, 125, 155)) return 'glass'
      if (box(x, y, 803, 452, 421, 277)) return 'fire'
      if (y < 649 && x < 550) return 'tree'
      if (box(x, y, 1490, 280, 302, 380)) return 'window'
      return 'sparkle'
    }
    if (box(x, y, 253, 447, 374, 435)) return 'photo'
    if (box(x, y, 1355, 467, 205, 412)) return 'flame'
    if (box(x, y, this.key.x, this.key.y, 132, 146)) return 'wind'
    if (
      Math.hypot(x - 836, y - this.orb.cy + 44 * this.orb.size) < 324 * this.orb.size ||
      box(x, y, 833, this.orb.cy + 248 * this.orb.size, 480 * this.orb.size, 200 * this.orb.size)
    )
      return 'spin'
    return 'sparkle'
  }
  action(name, x, y) {
    if (this.paused) return
    if (x == null) {
      const p = this.points().find((v) => v[0] === name)
      ;[, x, y] = p ?? [null, ...this.center]
    }
    const play = (n) => this.audio.play(n)
    const fx = this.fx
    if (name !== 'man' && name !== 'little' && this.chat) this.closeChat()
    if (Object.hasOwn(lanterns, name)) {
      this.lamps = { ...this.lamps, [name]: !this.lamps[name] }
      save('lamps', this.lamps)
      play('lamp')
      if (this.lamps[name]) fx.burst(x, y, false, false, 0.38)
      this.sync()
      return
    }
    switch (name) {
      case 'door':
      case 'window':
      case 'glass':
      case 'frame':
        this.ui({
          travel: name === 'door' ? 'room' : name === 'window' ? 'snow' : 'globe',
          photo: name === 'frame',
        })
        break
      case 'little':
      case 'man': {
        if (name === 'little' && !this.snowy) return
        this.resetInputs()
        this.chat = name
        if (name === 'man') this.greeting = 3
        else this.wave = 2.1
        if (!this.objects.renderer) fx.burst(x, y, false, true)
        play('snowman')
        this.sync()
        if (name === 'man') this.ui({ reward: 3 })
        break
      }
      case 'sky':
        if (this.snowy) {
          this.wave = 2.1
          this.greeting = 3
          this.sawFireworks = true
        }
        fx.burst(x, y, true)
        play('firework')
        this.ui({ reward: 1 })
        break
      case 'pine':
        this.magic = 5
        fx.burst(x, y)
        play('star')
        break
      case 'snow':
      case 'sparkle':
        this.cursor = null
        break
      case 'sleigh':
        this.enter('flight')
        break
      case 'cat':
        this.enter('cat')
        break
      case 'tree':
        this.resetInputs()
        this.previous = [this.zoom, this.center]
        this.edit = true
        this.objects.show('room', this.config.quality)
        if (!this.objects.renderer) this.world.style.backgroundImage = 'var(--art-room)'
        this.sync()
        play('open')
        break
      case 'fire':
        if (this.gift) this.collectGift()
        else this.spawnGift()
        break
      case 'parcel':
        this.changeBag({ fish: 2 })
        play('gift')
        this.ui({ unbox: 'fish' })
        break
      case 'gift':
        this.collectGift()
        break
      case 'place':
        this.place(x, y)
        break
      case 'photo':
        this.ui({ popup: 'photo' })
        break
      case 'flame':
        this.lit = !this.lit
        play('candle')
        if (this.lit) this.ui({ reward: 8 })
        save('candle', this.lit)
        this.sync()
        break
      case 'spin':
        this.angle += Math.PI * 0.4
        this.energy = Math.max(0.35, this.energy)
        play('snowman')
        break
      case 'wind':
        this.energy = clamp(this.energy + 0.46, 0, 1)
        play('wind')
        if (!this.objects.renderer) fx.burst(this.key.x, this.key.y)
        this.ui({ reward: 7, message: '发条动力 ' + Math.round(this.energy * 100) + '%' })
        break
    }
  }
  changeBag(change) {
    const bag = { ...this.bag }
    for (const [kind, by] of Object.entries(change)) {
      if (bag[kind] + by < 0) return false
      bag[kind] += by
    }
    this.bag = bag
    save('bag', bag)
    this.ui({ bag })
    return true
  }
  closeChat() {
    this.chat = null
    this.sync()
  }
  placeSnowy(style) {
    if (!validSnowy(style)) return
    this.snowy = style
    const saved = save('snowy', style)
    this.sawFireworks = false
    this.leaveMode()
    this.setZoom(0)
    this.center = home(this.scene, this.root)
    this.look = 0
    this.greeting = 3
    this.wave = 2.1
    this.fx.burst(...this.tour.anchor(this.tour.spots.find((s) => s.id === 'little')), false, true, 1.4)
    this.audio.play('success')
    this.ui({ message: saved ? '小雪来做伴啦！点她可以换装。' : '小雪已加入庭院，浏览器未能保存作品。' })
  }
  enter(mode, editSnowy = false) {
    if (this.edit) this.leaveMode()
    this.chat = null
    const scene = mode === 'cat' ? 'room' : 'snow'
    if (this.scene !== scene) this.go(scene)
    this.resetInputs()
    this.tour.close(false)
    if (mode === 'cat') this.objects.show('room', this.config.quality)
    this.mini =
      mode === 'flight'
        ? new FlightRun(this)
        : mode === 'snowman'
          ? new SnowBuild(this, editSnowy)
          : new CatVisit(this)
    this.fx.particles = []
    this.world.style.backgroundImage = 'none'
    this.root.style.cursor = 'default'
    this.audio.play(mode === 'cat' ? 'pet' : 'open')
    this.sync()
  }
  leaveMode() {
    this.resetInputs()
    this.mini = null
    this.objects.show(this.scene, this.config.quality, !this.classic)
    this.world.style.backgroundImage =
      this.classic && !this.objects.renderer ? 'var(--art-' + this.scene + ')' : 'none'
    if (this.edit) {
      this.edit = false
      ;[this.zoom, this.center] = this.previous
    }
    this.sync()
  }
  ornament(x, y) {
    return this.decorations.findLastIndex((o) => distance(x, y, o) < o.size * 0.54)
  }
  place(x, y) {
    const index = this.ornament(x, y)
    if (index >= 0) this.decorations.splice(index, 1)
    else if (onTree(x, y)) {
      if (this.decorations.length >= 48) return this.ui({ message: '圣诞树挂满了，点选挂饰可以取下' })
      this.decorations.push({ i: this.selected || 1, x, y, size: rand(35, 48), rot: rand(-0.18, 0.18) })
      this.ui({ reward: 4 })
      this.fx.burst(x, y)
    }
    this.saveTree()
  }
  saveTree() {
    this.treeRevision++
    save('tree', this.decorations)
    this.audio.play('bell')
    this.sync()
  }
  spawnGift() {
    this.gift = { x: 800, y: 470, age: 0, end: rand(630, 783) }
    this.audio.play('gift')
    this.fx.burst(...(this.objects.anchors.fire || [800, 468]))
    this.sync()
  }
  collectGift() {
    if (!this.gift) return
    this.fx.burst(...(this.objects.anchors.fire || [this.gift.x, this.gift.y]))
    this.gift = null
    this.giftTimer = rand(10, 20)
    this.changeBag({ gift: 1 })
    this.audio.play('gift')
    this.ui({ reward: 5, unbox: 'gift' })
    this.sync()
  }
  points() {
    if (this.exploring) return this.tour.spots.map((s) => [s.id, ...this.tour.anchor(s), s.name])
    const spots = [...hotspots[this.scene]]
    return spots.map(([id, x, y, description]) => {
      const center = this.objects.anchors[id] || (id === 'wind' ? [this.key.x, this.key.y] : [x, y])
      return [id, ...center, description]
    })
  }
  nearest() {
    if (!this.cursor) return null
    const { x, y } = this.cursor
    let best = 136,
      result
    for (const [id, cx, cy] of this.points()) {
      const d = Math.hypot(x - cx, y - cy)
      if (d < best) {
        best = d
        result = id
      }
    }
    return result || this.hit(x, y)
  }
  interact() {
    if (this.exploring) return this.tour.interact()
    if (this.edit) {
      const { x, y } = this.cursor || { x: 305, y: 298 }
      return this.place(x, y)
    }
    if (this.cursor) return this.action(this.nearest(), this.cursor.x, this.cursor.y)
    this.action(hotspots[this.scene][0][0])
  }
  pointerDown(e) {
    if (this.paused || e.button !== 0) return
    if (this.mini && this.pointers.size) return
    this.root.setPointerCapture(e.pointerId)
    this.pointers.set(e.pointerId, e)
    if (this.mini) return this.mini.down(...this.screenPoint(e))
    this.hover = null
    const [x, y] = this.point(e)
    const mark = e.target.closest('.mark')?.dataset.action
    this.drag = {
      x: e.clientX,
      y: e.clientY,
      center: this.center.slice(),
      angle: this.angle,
      look: this.look,
      pan: this.tour.center?.slice(),
      action: mark || this.hit(x, y),
      moved: false,
    }
    this.cursor = null
    if (this.pointers.size === 2) {
      const [a, b] = this.pointers.values()
      this.pinch = { zoom: this.zoom, length: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) }
      this.drag.moved = true
    }
  }
  screenPoint(e) {
    const w = this.root.clientWidth,
      h = this.root.clientHeight
    return [e.clientX / w, e.clientY / h, w, h]
  }
  pointerMove(e) {
    if (this.paused) return
    if (this.mini) {
      if (this.pointers.has(e.pointerId)) this.mini.move(...this.screenPoint(e))
      return
    }
    const [x, y] = this.point(e)
    if (!this.pointers.has(e.pointerId) || !this.drag) {
      const name = this.hit(x, y)
      this.hover = name === 'gift' ? 'fire' : name
      this.root.style.cursor =
        Array.isArray(name) || name === 'snow' || name === 'sparkle' ? 'grab' : name ? 'pointer' : 'default'
      return
    }
    this.pointers.set(e.pointerId, e)
    if (this.pointers.size === 2 && this.pinch) {
      const [a, b] = this.pointers.values()
      this.setZoom(
        this.pinch.zoom +
          (Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) - this.pinch.length) * 0.28,
      )
      return
    }
    if (this.pinch) return
    const d = this.drag,
      dx = (e.clientX - d.x) / this.scale,
      dy = (e.clientY - d.y) / this.scale
    if (Math.hypot(dx, dy) * this.scale > 6) d.moved = true
    if (!d.moved) return
    if (this.isometric) this.tour.pan(d.pan, dx, dy)
    else if (d.action === 'spin') this.angle = d.angle + dx * 0.0105
    else if (d.action === 'wind') {
      this.energy = Math.min(1, this.energy + Math.abs(dy - (d.lastY || 0)) * 0.004)
      d.lastY = dy
    } else if (!this.edit) {
      if (this.classic) this.tour.follow = false
      this.center = [d.center[0] - dx, d.center[1] - dy]
      if (this.objects.renderer) this.look = clamp(d.look - dx * 0.37, -134, 134)
    }
  }
  pointerEnd(e) {
    if (!this.pointers.delete(e.pointerId)) return
    if (this.mini) {
      if (!this.paused && e.type === 'pointerup') this.mini.up(...this.screenPoint(e))
      else this.mini.cancel()
      return
    }
    const d = this.drag
    if (d && this.pointers.size === 0 && e.type === 'pointerup' && !this.paused) {
      const [x, y] = this.point(e)
      if (!d.moved && this.exploring) this.tour.click(d.action, x, y)
      else if (!d.moved) this.action(d.action, x, y)
      else if (d.action === 'wind') this.action('wind')
    }
    if (!this.pointers.size) this.drag = this.pinch = null
  }
  step(dt) {
    if (this.mini) return this.mini.step(dt)
    const pressed = (a, b) => Number(this.keys.has(a) || this.keys.has(b))
    const dx = pressed('KeyD', 'ArrowRight') - pressed('KeyA', 'ArrowLeft')
    const dy = pressed('KeyS', 'ArrowDown') - pressed('KeyW', 'ArrowUp')
    this.greeting = Math.max(0, this.greeting - dt)
    this.wave = Math.max(0, this.wave - dt)
    this.magic = Math.max(0, this.magic - dt)
    if (this.exploring) this.tour.step(dt, dx, dy)
    else if (dx || dy) {
      const speed = (300 * dt) / this.scale
      const p = this.cursor ?? { x: this.center[0], y: this.center[1] }
      this.cursor = { x: clamp(p.x + dx * speed, 20, W - 20), y: clamp(p.y + dy * speed, 20, H - 20) }
      this.center = [this.cursor.x, this.cursor.y]
    }
    if (this.mini) return
    if (this.scene === 'snow' && (this.fireworkTimer -= dt) <= 0) {
      this.fireworkTimer = rand(9, 18)
      const x = this.left + this.visibleWidth * (Math.random() < 0.5 ? rand(0.08, 0.24) : rand(0.76, 0.92))
      this.fx.burst(x, this.top + this.visibleHeight * rand(0.18, 0.39), true, false, 0.5)
      this.audio.play('distant')
    }
    if (this.classic && this.scene === 'snow') {
      const s = this.sleigh
      if (s.active) {
        s.x += s.speed * dt
        s.y =
          (this.visibleWidth < 690 ? 138 : 101) + sinWave(this.t) * 13 + 62 * clamp((570 - s.x) / 180, 0, 1)
        if (this.visibleHeight < 860 && this.zoom === 0) s.y += this.top * 0.86
        if (s.x > W + 185) {
          s.active = false
          s.delay = rand(6, 18)
        }
      } else if ((s.delay -= dt) <= 0) {
        Object.assign(s, { active: true, x: -165, speed: rand(48, 91) })
      }
    }
    if (this.scene === 'room' && !this.edit) {
      this.cat.step(dt)
      const g = this.gift
      if (g) {
        g.age += dt
        const a = Math.min(g.age / 0.83, 1)
        g.x = 800 + (g.end - 800) * a
        g.y = 475 + 213 * a - 123 * Math.sin(a * Math.PI) + Math.sin(g.age * 3) * 7
      } else if ((this.giftTimer -= dt) <= 0) this.spawnGift()
    }
    if (this.scene === 'globe') {
      this.angle += dt * this.energy * 0.82
      this.energy = Math.max(0, this.energy - 0.036 * dt)
    }
  }
  animate = (now) => {
    this.frame = requestAnimationFrame(this.animate)
    if (
      this.paused &&
      !this.dirty &&
      this.root.clientWidth === this.lastW &&
      this.root.clientHeight === this.lastH
    ) {
      this.last = now
      return
    }
    if (now - this.last < (this.config.quality === 0 ? 31 : 14)) return
    this.dirty = false
    this.lastW = this.root.clientWidth
    this.lastH = this.root.clientHeight
    // Keep aiming and delivery responsive even on slow, software-rendered devices.
    const dt = Math.min(0.16, (now - this.last) * 0.001)
    this.last = now
    if (!this.paused) {
      this.t += dt
      this.step(dt)
    }
    this.delta = this.paused ? 0 : dt
    this.layout()
    this.objects.draw(this, this.photo || '')
    if (this.mini) {
      this.fx.play(this)
      return
    }
    if (this.classic && this.exploring && !this.objects.renderer) this.tour.updateAnchors()
    const anchors = this.objects.anchors
    for (const mark of this.world.querySelectorAll('.mark')) {
      const id = mark.dataset.action
      mark.classList.toggle('near', id === this.hover && !this.drag)
      const p = id === 'fire' && this.gift ? anchors.gift : anchors[id]
      if (p) {
        mark.style.left = p[0] + 'px'
        mark.style.top = p[1] + 'px'
      }
    }
    if (this.exploring && anchors.hero) {
      const hero = this.world.querySelector('.iso-hero')
      if (hero) {
        const w = this.tour.walker
        hero.style.left = anchors.hero[0] + 'px'
        hero.style.top = anchors.hero[1] + 'px'
        hero.dataset.x = w.x.toFixed(3)
        hero.dataset.y = w.y.toFixed(3)
        hero.dataset.z = w.z.toFixed(3)
      }
    }
    this.fx.draw(this, this.paused ? 0 : dt)
    const pick = this.root.querySelector('.cursor')
    if (pick) {
      pick.hidden = !this.cursor
      if (this.cursor) {
        pick.style.left = this.cursor.x + 'px'
        pick.style.top = this.cursor.y + 'px'
        const nearest = this.nearest()
        const label = this.points().find((p) => p[0] === nearest)?.[3]
        pick.textContent = this.edit
          ? '挂上 / 取下'
          : nearest === 'flame' && this.lit
            ? '吹灭蜡烛'
            : label || '互动'
      }
    }
  }
  destroy() {
    cancelAnimationFrame(this.frame)
    this.tour.dispose()
    this.objects.dispose()
  }
}
function sinWave(t) {
  return Math.sin(1.37 * t) + 0.52 * Math.sin(0.64 * t)
}
