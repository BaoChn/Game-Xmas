import * as T from 'three'
import { W, H, read, save, clamp } from './data'
import { wardrobe, makePerson } from './iso/people'
import { drawAvatar } from './iso/avatar2d'
import { Walker } from './iso/walk'
import { visit, choose } from './iso/visits'
import { lanterns, snowySpot } from './snowPlay'

// The old perspective views use a 1672 × 941 reference image. Keep distances,
// acceleration and the jump parabola in toy units. The depth of the walkable
// floor is foreshortened relative to the width of the image.
const unit = 90
const depth = 41
const baseline = 750
const worldX = (x) => (x - W / 2) / unit
const worldZ = (y) => (y - baseline) / depth
const screenX = (x) => W / 2 + x * unit
const screenZ = (z) => baseline + z * depth
const actorScale = (z, hero) => clamp(1 + (z - 760) * 0.0018, 0.73, 1.23) * (hero ? 1.05 : 0.82)
const point = (id, name, x, y, a, b) => ({ id, name, at: [x, y], stand: [a, b] })

const snowSpots = [
  point('door', '进入小屋', 991, 572, 995, 668),
  point('man', '问候雪人', 207, 658, 347, 853),
  point('pine', '点亮树灯', 401, 479, 534, 744),
  point('little', '和小雪说话', ...snowySpot, 522, 838),
  point('sleigh', '雪橇派送', 760, 113, 883, 830),
  ...Object.entries(lanterns).map(([id, [x, y, label]]) => {
    const [u, v] = {
      leftLamp: [694, 800],
      rightLamp: [1290, 800],
      leftWall: [861, 695],
      rightWall: [1126, 695],
    }[id]
    return point(id, label, x, y, u, v)
  }),
]
const roomSpots = [
  point('glass', '查看水晶球', 1118, 647, 969, 628),
  point('tree', '装扮圣诞树', 302, 368, 474, 726),
  point('boxes', '树下礼盒', 271, 649, 348, 776),
  point('fire', '壁炉礼物', 804, 486, 755, 638),
  point('frame', '更换照片', 870, 665, 786, 643),
  point('cat', '陪猫咪玩', 1387, 424, 988, 627),
  point('window', '回到室外', 1457, 277, 1004, 614),
]

// Approach the entrance via the central stairs and keep a clear passage
// between the fire and the coffee table.
const outdoor = [
  [0, 0, W, 633],
  [0, 0, 792, 705],
  [1189, 0, W, 705],
  [0, 0, 303, H],
  [0, 894, W, H],
  [379, 686, 477, 809],
  [585, 717, 652, 785],
  [1335, 717, 1403, 785],
]
const indoor = [
  [0, 0, W, 594],
  [0, 0, 427, 706],
  [1038, 0, W, H],
  [669, 667, W, H],
  [0, 893, W, H],
]
class FilmWalker {
  constructor(room) {
    const solids = (room ? indoor : outdoor).map(([x, y, a, b]) => [
      worldX(x),
      worldZ(y),
      worldX(a),
      worldZ(b),
    ])
    const [x, y] = room ? [538, 819] : [883, 834]
    this.body = new Walker(true, solids, [worldX(x), worldZ(y)])
    this.body.heading = this.body.yaw = room ? 0.18 : -0.12
  }
  get x() {
    return screenX(this.body.x)
  }
  get z() {
    return screenZ(this.body.z)
  }
  get y() {
    return this.body.y * unit * actorScale(this.z, true)
  }
  get goal() {
    const goal = this.body.goal
    return goal ? [screenX(goal[0]), screenZ(goal[1])] : null
  }
  get speed() {
    return this.body.speed
  }
  get air() {
    return this.body.air
  }
  stop() {
    this.body.stop()
  }
  jump() {
    return this.body.jump()
  }
  walkTo(x, z) {
    return this.body.walkTo(worldX(x), worldZ(z))
  }
  face(x, z) {
    this.body.face(worldX(x), worldZ(z))
  }
  step(dt, x, z) {
    return this.body.step(dt, x, z)
  }
}

function resident(id, name, gender, hair, outfit, from, to, offset) {
  const look = { gender, hair, outfit }
  const spot = { id, name, at: [...from], person: true, look }
  const motion = { stride: 0, speed: 0, wave: 0, yaw: 0 }
  return { spot, look, motion, from, to, time: offset }
}
function cast(room) {
  return room
    ? [resident('junior', '精灵皮普', 0, 1, 1, [577, 634], [693, 627], 1)]
    : [
        resident('elf', '精灵米娅', 1, 3, 1, [705, 774], [779, 742], 0.75),
        resident('skier', '滑雪少年诺尔', 0, 2, 5, [1211, 785], [1286, 813], 4.2),
      ]
}

function contact() {
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    vertexShader: `varying vec2 p;void main(){p=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec2 p;void main(){gl_FragColor=vec4(.06,.045,.16,.55*(1.-smoothstep(.0,.5,length(p-.5))));}`,
  })
  return new T.Mesh(new T.PlaneGeometry(1.7, 0.41), material)
}
function layer(room) {
  const scene = new T.Scene()
  const sun = new T.DirectionalLight(room ? 0xffddae : 0xffebd6, room ? 2.18 : 1.85)
  sun.position.set(-5, 7, 6)
  const rim = new T.DirectionalLight(room ? 0xffaf64 : 0x9dbdff, 1.86)
  rim.position.set(4, 4, -4)
  scene.add(sun, rim, new T.HemisphereLight(room ? 0xffe4c9 : 0xdceaff, room ? 0xc69481 : 0x9fabe0, 1.45))
  const target = new T.Mesh(
    new T.RingGeometry(0.37, 0.429, 32),
    new T.MeshBasicMaterial({ color: 0xffc757, transparent: true, opacity: 0.9, depthWrite: false }),
  )
  scene.add(target)
  return { scene, target }
}
function build(room, gl) {
  const people = cast(room)
  const spots = [...(room ? roomSpots : snowSpots), ...people.map((p) => p.spot)]
  const map = { room, people, spots, walker: new FilmWalker(room), hero: { hero: true, motion: {} } }
  if (gl) {
    Object.assign(map, layer(room))
    for (const person of [...people, map.hero]) {
      person.shadow = contact()
      map.scene.add(person.shadow)
      if (!person.hero) {
        person.actor = makePerson(person.look)
        map.scene.add(person.actor.object)
      }
    }
  }
  return map
}

export class ClassicTour {
  maps = {}
  camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 64)
  stick = [0, 0]
  wave = 0
  constructor(game) {
    this.game = game
    this.letter = read('letter', '')
    const stored = read('avatar', {})
    this.look = Object.fromEntries(
      Object.entries(wardrobe).map(([key, values]) => [
        key,
        Number.isInteger(stored[key]) && values[stored[key]] ? stored[key] : 0,
      ]),
    )
    this.camera.position.z = 24
  }
  show(scene) {
    this.close(false)
    this.wave = 0
    this.follow = false
    if (scene === 'globe') return
    this.map = this.maps[scene] ??= build(scene === 'room', !!this.game.objects.renderer)
    this.changeHero()
    this.updateAnchors()
  }
  changeHero() {
    if (!this.map) return
    const { hero, scene } = this.map
    hero.look = this.look
    if (!scene) return
    if (hero.actor) {
      scene.remove(hero.actor.object)
      hero.actor.dispose()
    }
    hero.actor = makePerson(this.look, true)
    scene.add(hero.actor.object)
  }
  dress(look) {
    this.look = { ...look }
    this.changeHero()
    this.game.dirty = true
    this.game.audio.play('tap')
    return save('avatar', this.look)
  }
  get walker() {
    return this.map?.walker
  }
  get spots() {
    return this.map?.spots.filter((s) => s.id !== 'little' || this.game.snowy) ?? []
  }
  anchor(spot) {
    const g = this.game
    if (spot.person) return this.position(spot.at, 0, false)
    if (spot.id === 'sleigh') return g.sleigh?.active ? [g.sleigh.x, g.sleigh.y] : spot.at
    if (spot.id === 'fire' && g.gift) return g.objects.anchors.gift ?? [g.gift.x, g.gift.y]
    if (spot.id === 'cat' && !g.objects.renderer) return g.cat.projected.slice(0, 2)
    return g.objects.anchors[spot.id] ?? spot.at
  }
  position([x, z], jump, hero) {
    return [x, z - jump - unit * (hero ? 2.1 : 0.99) * actorScale(z, hero)]
  }
  hit(x, y) {
    const w = this.walker
    if (!w) return
    let nearest = -Infinity,
      found
    const test = (id, x0, z, jump, hero) => {
      const half = unit * actorScale(z, hero)
      const dy = z - jump - y
      if (z >= nearest && Math.abs(x - x0) < half * 0.52 && dy > -3 && dy < half * 1.94) {
        nearest = z
        found = id
      }
    }
    for (const { spot } of this.map.people) test(spot.id, ...spot.at, 0, false)
    test('hero', w.x, w.z, w.y, true)
    return found
  }
  close(sync = true) {
    const changed = this.pending || this.prompt
    this.pending = this.prompt = null
    this.walker?.stop()
    this.stick = [0, 0]
    if (sync && changed) this.game.sync()
  }
  click(action, x, y) {
    this.close()
    if (this.game.chat) this.game.closeChat()
    if (action === 'hero') return visit(this, { id: 'hero', name: '我的角色' })
    if (action === 'sky') return this.game.action(action, x, y)
    if (Array.isArray(action) || action === 'snow' || action === 'sparkle') {
      this.follow = true
      return this.walker.walkTo(...(Array.isArray(action) ? action : [x, y]))
    }
    this.travel(action)
  }
  travel(action) {
    const id = { gift: 'fire', parcel: 'boxes' }[action] || action
    const spot = this.spots.find((s) => s.id === id)
    if (!spot) return
    this.close()
    if (this.game.chat) this.game.closeChat()
    let stand = spot.stand
    if (spot.person) {
      const [x, z] = spot.at
      const side = this.walker.x > x ? 1 : -1
      const offset = 98 * side
      stand = [x + offset, z + 18]
      const projected = this.walker.body.floor.nearest(worldX(stand[0]), worldZ(stand[1]))
      if (projected && Math.abs(screenX(projected[0]) - x) < 76) stand = [x - offset, z + 18]
    } else if (id === 'cat' && this.anchor(spot)[0] < 850) {
      stand = [338, 846]
    } else if (id === 'fire' && this.game.gift) {
      stand = [576, 755]
    }
    if (!this.walker.walkTo(...stand)) return
    this.follow = true
    this.pending = spot
    this.game.audio.play('tap')
    this.game.sync()
  }
  nearest() {
    const w = this.walker
    let best = Infinity,
      found
    for (const spot of this.spots) {
      const [x, z] = spot.stand || spot.at
      const d = Math.hypot(w.x - x, (w.z - z) * (unit / depth))
      if (d < best) {
        best = d
        found = spot
      }
    }
    return found
  }
  interact() {
    if (this.prompt) return choose(this)
    if (!this.pending) this.travel(this.nearest().id)
  }
  jump() {
    if (this.walker.jump()) this.game.audio.play('jump')
  }
  step(dt, h = 0, v = 0) {
    const w = this.walker
    const a = h + this.stick[0],
      b = v + this.stick[1]
    if (a || b) {
      if (this.pending || this.prompt) {
        this.pending = this.prompt = null
        this.game.sync()
      }
      if (this.game.chat) this.game.closeChat()
      this.follow = true
    }
    this.wave = Math.max(0, this.wave - dt)
    if (w.step(dt, a, b) && this.pending) {
      const spot = this.pending
      this.pending = null
      w.face(...(spot.person ? spot.at : this.anchor(spot)))
      this.wave = spot.person ? 1 : 0
      this.game.sync()
      visit(this, spot)
    }
  }

  updateNeighbor(person, dt) {
    const { spot, from, to, motion } = person
    const waiting = this.pending === spot || this.prompt?.id === spot.id
    if (!waiting) person.time += dt
    const t = person.time % 14
    const f = clamp((t % 7) / 2.8, 0, 1)
    const u = f * f * (3 - 2 * f)
    const ratio = t < 7 ? u : 1 - u
    const x = from[0] + (to[0] - from[0]) * ratio
    const z = from[1] + (to[1] - from[1]) * ratio
    const dx = (x - spot.at[0]) / unit,
      dz = (z - spot.at[1]) / depth
    const travel = Math.hypot(dx, dz)
    const greet = waiting || Math.hypot((x - this.walker.x) / unit, (z - this.walker.z) / depth) < 1.8
    const angle = greet
      ? Math.atan2((this.walker.x - x) / unit, (this.walker.z - z) / depth)
      : travel > 0.00001
        ? Math.atan2(dx, dz)
        : 0.05
    motion.yaw +=
      Math.atan2(Math.sin(angle - motion.yaw), Math.cos(angle - motion.yaw)) * (1 - Math.exp(-dt * 8))
    motion.wave = greet ? 1 : 0
    motion.speed = dt ? Math.min(2, travel / dt) : 0
    motion.stride += travel
    spot.at = [x, z]
    person.x = x
    person.z = z
    person.jump = 0
  }
  updateAnchors() {
    const { game: g, walker: w } = this
    if (!w || g.scene === 'globe') return
    const { anchors, renderer } = g.objects
    anchors.hero = this.position([w.x, w.z], w.y, true)
    for (const spot of this.spots) {
      if (spot.id === 'fire' && g.gift) {
        if (!renderer || !anchors.gift) anchors.gift = [g.gift.x, g.gift.y]
      } else anchors[spot.id] = this.anchor(spot)
    }
  }
  draw(dt = 0, c) {
    const { game: g, map, walker: w } = this
    if (!map || g.scene === 'globe') return
    const { hero, people, target, scene } = map
    const { renderer } = g.objects
    for (const person of people) this.updateNeighbor(person, dt)
    hero.x = w.x
    hero.z = w.z
    hero.jump = w.y
    hero.motion = {
      yaw: w.body.yaw,
      speed: w.speed,
      stride: w.body.stride,
      vy: w.body.vy,
      air: w.air,
      wave: this.wave,
    }
    this.updateAnchors()
    const goal = w.goal
    if (c) {
      c.save()
      c.globalAlpha = 1
      c.globalCompositeOperation = 'source-over'
      if (goal) {
        c.strokeStyle = '#ffda70'
        c.lineWidth = 4
        c.beginPath()
        c.ellipse(goal[0], goal[1], 35, 14, 0, 0, 2 * Math.PI)
        c.stroke()
      }
      for (const p of [...people, hero].sort((a, b) => a.z - b.z)) {
        const s = actorScale(p.z, p.hero) * unit
        c.save()
        c.translate(p.x, p.z)
        c.scale(s, s * 0.24)
        const shade = c.createRadialGradient(0, 0, 0, 0, 0, 0.78)
        shade.addColorStop(0, '#110b3388')
        shade.addColorStop(1, '#110b3300')
        c.fillStyle = shade
        c.fillRect(-1, -1, 2, 2)
        c.restore()
        drawAvatar(c, p.x, p.z - p.jump, s * 1.94, p.look, {
          ...p.motion,
          hero: p.hero,
          yaw: p.motion.yaw + Math.PI / 4,
        })
      }
      c.restore()
      return
    }
    if (!renderer) return
    const cam = this.camera
    cam.left = worldX(g.left)
    cam.right = worldX(g.left + g.visibleWidth)
    cam.top = (H / 2 - g.top) / unit
    cam.bottom = (H / 2 - g.top - g.visibleHeight) / unit
    cam.updateProjectionMatrix()
    let i = 0
    for (const p of [...people, hero]) {
      const { actor, shadow, x, z, jump } = p
      const s = actorScale(z, p.hero)
      const y = (H / 2 - z) / unit
      actor.object.position.set(worldX(x), y + jump / unit, worldZ(z))
      actor.object.rotation.set(0.11, p.motion.yaw, 0)
      actor.object.scale.setScalar(s)
      actor.update(g.t + i++, p.motion)
      shadow.position.set(worldX(x), y, worldZ(z) - 0.45)
      shadow.scale.setScalar(s * (p.motion.air ? 0.78 : 1))
    }
    target.visible = !!goal
    if (goal) {
      target.position.set(worldX(goal[0]), (H / 2 - goal[1]) / unit, worldZ(goal[1]) - 0.6)
      const pulse = 1 + 0.11 * Math.sin(g.t * 7)
      target.scale.set(pulse, pulse * 0.42, 1)
    }
    const autoClear = renderer.autoClear
    renderer.autoClear = false
    renderer.clearDepth()
    renderer.render(scene, cam)
    renderer.autoClear = autoClear
  }
  dispose() {
    for (const map of Object.values(this.maps)) {
      for (const person of [...map.people, map.hero]) {
        person.actor?.dispose()
        person.shadow?.geometry.dispose()
        person.shadow?.material.dispose()
      }
      map.target?.geometry.dispose()
      map.target?.material.dispose()
    }
  }
}
