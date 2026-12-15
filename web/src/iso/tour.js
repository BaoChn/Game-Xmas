import { separateCrowd } from './crowd'
import { heldHeight, drop } from './handling'
import * as T from 'three'
import { read, save, clamp } from '../data'
import { makePerson, wardrobe } from './people'
import { owns, day } from '../market'
import { moving } from '../lighting'
import { Walker } from './walk'
import { makeMap, residents } from './map'
import { nightSky } from './sky'
import { visit, choose } from './visits'
import { paintDiorama } from './software'

function attachment(parent, actor) {
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    vertexShader: `varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec2 v;void main(){gl_FragColor=vec4(.04,.06,.2,.39*(1.-smoothstep(.05,.5,length(v-.5))));}`,
  })
  const shadow = new T.Mesh(new T.PlaneGeometry(1.57, 1.27), material)
  shadow.rotation.x = -Math.PI / 2
  parent.add(shadow, actor.object)
  // Foot shadows follow the animated figures. Buildings share a cached shadow map.
  actor.object.traverse((o) => (o.castShadow = false))
  moving(actor.object)
  moving(shadow)
  return shadow
}
function citizen(scene, [id, name, from, to, gender, hair, outfit], i) {
  const look = { gender, hair, outfit }
  const actor = makePerson(look)
  const shadow = attachment(scene, actor)
  actor.object.userData.action = id
  const spot = { id, name, at: [...from], height: 1.1, person: true, look }
  const state = { yaw: 0.72, speed: 0, stride: 0, wave: 0 }
  let elapsed = i * 0.48
  const length = Math.hypot(to[0] - from[0], to[1] - from[1])
  const duration = Math.max(1, length * 1.27)
  return {
    spot,
    actor,
    state,
    x: from[0],
    z: from[1],
    baseX: from[0],
    baseZ: from[1],
    advance(game, dt, tour) {
      this.waiting = tour.pending === spot || tour.prompt?.id === id || game.drag?.action === id
      if (!this.waiting && !this.pin) elapsed += dt
      const t = elapsed % (duration * 2 + 9)
      const reverse = t >= duration + 4.5
      const u = clamp((reverse ? t - duration - 4.5 : t) / duration, 0, 1)
      const p = u * u * (3 - 2 * u)
      const q = reverse ? 1 - p : p
      this.baseX = this.pin?.[0] ?? from[0] + (to[0] - from[0]) * q
      this.baseZ = this.pin?.[1] ?? from[1] + (to[1] - from[1]) * q
    },
    update(game, dt, tour) {
      const { walker } = tour.map
      const hold = tour.held?.person === this ? tour.held : null
      const { x, z } = hold || this
      const dx = x - spot.at[0],
        dz = z - spot.at[1]
      const d = Math.hypot(dx, dz)
      const greet = this.waiting || Math.hypot(x - walker.x, z - walker.z) < 2
      const target = greet ? Math.atan2(walker.x - x, walker.z - z) : d > 0.0001 ? Math.atan2(dx, dz) : 0.72
      state.yaw +=
        Math.atan2(Math.sin(target - state.yaw), Math.cos(target - state.yaw)) * Math.min(1, dt * 6)
      state.speed = hold || !dt ? 0 : Math.min(3.5, d / dt)
      state.stride += Math.min(d, dt * 3.5)
      state.lift = heldHeight(this, !!hold, dt)
      state.t = game.t + i
      state.wave = hold ? 0 : greet ? 1 : 0
      const y = walker.groundAt(x, z)
      actor.object.position.set(x, y + state.lift * 1.12, z)
      actor.object.rotation.set(0.14 * (this.pushZ || 0), state.yaw, -0.14 * (this.pushX || 0), 'ZXY')
      shadow.position.set(x, y + 0.12, z)
      shadow.scale.setScalar(1 - state.lift * 0.37)
      actor.update(state.t, state)
      spot.at = [x, z]
    },
  }
}

const guests = [
  ['host', '剧场经理雅拉', [-5.27, 5.47], [-5.27, 7.12], 1, 2, 4],
  ['guest', '服装师卢卡', [5.72, -1.75], [7.57, -1.75], 0, 1, 5],
  ['player', '乐手罗宾', [-6.23, 4.08], [-4.98, 4.49], 0, 2, 2],
]

// The principal and two soloists have their own elevated stage, separate
// from the walkable auditorium. The same poses drive the projected view.
function cast(scene) {
  return [6, 8, 7].map((outfit, i) => {
    const look = { gender: i % 2, hair: [1, 3, 0][i], outfit }
    const actor = makePerson(look)
    const shadow = attachment(scene, actor)
    actor.object.scale.setScalar(1.22)
    const state = { yaw: 0, speed: 0, stride: 0, wave: 0 }
    return {
      actor,
      look,
      state,
      update(game, tour) {
        const t = 16 - tour.showTime
        actor.object.visible = shadow.visible = tour.dancing
        if (!tour.dancing) return
        const side = i - 1
        const beat = t * Math.PI * 3
        const pulse = Math.sin(beat / 2 + i)
        const bow = Math.max(0, Math.sin((Math.PI * (t - 14)) / 2)) * (t >= 14 ? 1 : 0)
        const u = side * (2.45 + 0.62 * Math.sin(beat / 6)) + 0.34 * Math.sin(beat / 3)
        const d = 0.34 * Math.cos(beat / 6 + i)
        const x = -2.42 + (u + d) * Math.SQRT1_2,
          z = -2.42 + (d - u) * Math.SQRT1_2
        const spin =
          2 * Math.PI * clamp((t - 3.8 - i * 0.45) / 1.3, 0, 1) +
          2 * Math.PI * clamp((t - 11 + i * 0.32) / 1.5, 0, 1)
        state.yaw = Math.PI / 4 + spin + 0.28 * pulse
        state.wave = t > 14 ? 0 : 0.7 + 0.3 * pulse
        state.speed = t > 14 ? 0 : 2.55
        state.stride = 2.6 * t + side
        actor.object.rotation.set(0.55 * bow, state.yaw, 0.08 * pulse, 'YXZ')
        actor.object.position.set(x, 1.32 + (t < 14 ? 0.18 * Math.max(0, pulse) : 0), z)
        shadow.position.set(x, 1.354, z)
        actor.update(game.t + i, state)
      },
    }
  })
}

function build(id) {
  const map = makeMap(id)
  map.id = id
  map.room = id !== 'snow'
  map.walker = new Walker(map.room, map.blocks, map.room ? [5.8, 5.8] : [4.2, 4.2])
  let people = id === 'snow' ? residents : id === 'arch' ? guests : []
  if (map.clerk) {
    const baker = id === 'bakery'
    people = [
      ['clerk', baker ? '面包师安娜' : '邮差小松', map.clerk, map.clerk, baker ? 1 : 0, 1, baker ? 3 : 2],
    ]
  }
  if (id === 'arch') map.cast = cast(map.scene)
  map.people = people.map((r, i) => citizen(map.scene, r, i))
  if (map.clerk) map.people[0].spot.stand = [0, 0]
  map.spots = [...map.spots.map((s) => ({ ...s })), ...map.people.map((p) => p.spot)]
  map.hits = []
  map.scene.traverse((o) => {
    if (o.userData.action) map.hits.push(o)
  })
  const target = new T.Mesh(
    new T.RingGeometry(0.4, 0.49, 32),
    new T.MeshBasicMaterial({
      color: 0xffa51c,
      transparent: true,
      opacity: 0.87,
      depthWrite: false,
      side: T.DoubleSide,
    }),
  )
  target.rotation.x = -Math.PI / 2
  // Cache the lit base and architecture with their depth. Moving figures
  // are composited against that depth, so roofs and trees still occlude them.
  const live = new Set([
    'sleigh',
    'train',
    'man',
    'little',
    'pine',
    'leftLamp',
    'rightLamp',
    'leftWall',
    'rightWall',
    'fire',
    'flame',
    'cat',
    'glass',
    'frame',
    'tree',
    'dance',
    'organ',
    'oven',
    'mailbox',
    'counter',
    'sweets',
    'stamps',
    'desk',
  ])
  map.live = map.hits.filter((node) => live.has(node.userData.action))
  map.scene.traverse((o) => {
    if (o.isLight) o.layers.enable(1)
    if (o.isPoints) o.layers.set(1)
  })
  moving(target)
  map.scene.add(target)
  map.target = target
  return map
}
export class Tour {
  maps = {}
  vector = new T.Vector3()
  ray = new T.Raycaster()
  stick = [0, 0]
  wave = 0
  constructor(game, View) {
    this.game = game
    this.view = new View(this)
    this.camera = this.view.camera
    this.ray.layers.enableAll()
    this.letter = read('letter', '')
    const stored = read('avatar', {})
    this.look = Object.fromEntries(
      Object.entries(wardrobe).map(([k, range]) => [
        k,
        Number.isInteger(stored[k]) && range[stored[k]] ? stored[k] : k === 'gender' ? 1 : 0,
      ]),
    )
    if (!owns(game.bag, this.look.outfit)) this.look.outfit = 0
  }
  show(scene) {
    this.close(false)
    this.sitBlend = 0
    this.seatPose = null
    this.melody = 0
    this.dancing = false
    this.showTime = this.stageFocus = 0
    this.game.audio.performing = false
    this.wave = 0
    if (scene === 'globe') return 0
    this.map = this.maps[scene] ??= build(scene)
    this.changeHero()
    return this.view.reset()
  }
  changeHero() {
    const { map } = this
    if (map.heroLook === this.look) return
    map.heroLook = this.look
    if (map.hero) {
      map.scene.remove(map.hero.object, map.foot)
      map.hero.dispose()
      map.foot.material.dispose()
      map.foot.geometry.dispose()
    }
    map.hero = makePerson(this.look, true)
    map.hero.object.scale.setScalar(1.12)
    map.foot = attachment(map.scene, map.hero)
  }
  dress(look) {
    if (!owns(this.game.bag, look.outfit)) return false
    this.look = { ...look }
    this.changeHero()
    this.game.dirty = true
    this.game.audio.play('tap')
    return save('avatar', this.look)
  }
  get spots() {
    return this.map.spots.filter((s) => s.id !== 'little' || this.game.snowy)
  }
  get walker() {
    return this.map.walker
  }
  norm(x, y) {
    const g = this.game
    return [(x - g.left) / g.visibleWidth - 0.5, (y - g.top) / g.visibleHeight - 0.5]
  }
  project(x, y, z) {
    const v = this.vector.set(x, y, z).project(this.camera)
    const g = this.game
    if (v.z > 1 || v.z < -1) return [-1000, -1000]
    return [g.left + ((1 + v.x) * g.visibleWidth) / 2, g.top + ((1 - v.y) * g.visibleHeight) / 2]
  }
  anchor(spot) {
    const { map, walker } = this
    if (spot.id === 'fire' && this.game.gift) return this.project(-5.82, 0.72, -3.64)
    if (spot.person && this.held?.person?.spot === spot) {
      const p = this.held.person.actor.object.position
      return this.project(p.x, p.y + 1, p.z)
    }
    if (spot.id === 'cat' && map.pet) {
      const p = map.pet.getWorldPosition(this.vector)
      return this.project(p.x, p.y + 0.63, p.z)
    }
    const node = spot.id === 'train' ? map.train : spot.id === 'sleigh' ? map.sleigh : null
    if (node)
      return this.project(node.position.x, node.position.y + (spot.id === 'train' ? 0.7 : 0), node.position.z)
    const [x, z] = spot.at
    return this.project(x, walker.groundAt(x, z) + (spot.height ?? 1.3), z)
  }
  hit(x, y) {
    const { map } = this
    const [u, v] = this.norm(x, y)
    this.ray.setFromCamera({ x: 2 * u, y: -2 * v }, this.camera)
    for (const hit of this.ray.intersectObjects([map.hero.object, ...map.hits], true)) {
      if (hit.object.isSprite || hit.object.isPoints || hit.object.material?.opacity < 0.12) continue
      let id
      for (let o = hit.object; o; o = o.parent) {
        if (!o.visible) {
          id = null
          break
        }
        id ||= o === map.hero.object ? 'hero' : o.userData.action
      }
      if (id) return id
    }
    return this.ground()
  }
  ground() {
    const { map } = this
    // Both camera projections emit a world ray. Solve for its intersection
    // with the raised pavement, iterating only while crossing a stair slope.
    const { origin: o, direction: d } = this.ray.ray
    if (d.y >= -0.0001) return map.room ? 'sparkle' : 'sky'
    let level = map.room ? 0 : 1.5
    let gx, gz
    for (let i = 0; i < 6; i++) {
      const t = (level - o.y) / d.y
      gx = o.x + d.x * t
      gz = o.z + d.z * t
      const ground = this.walker.groundAt(gx, gz)
      if (Math.abs(ground - level) < 0.002) break
      level = ground
    }
    const edge = Math.max(Math.abs(gx), Math.abs(gz))
    return edge > (map.room ? 9.4 : 15.4) ? (map.room ? 'sparkle' : 'sky') : [gx, gz]
  }
  sit(spot) {
    this.seated = spot
    this.seatPose = spot.seat
    this.walker.yaw = this.walker.heading = this.seatPose.yaw
    this.game.audio.play('tap')
    this.game.sync()
  }
  rise(sync = true) {
    if (!this.seated) return
    this.seated = null
    if (sync) this.game.sync()
  }
  click(action, x, y) {
    if (this.dancing || this.held) return
    if (action === 'dance' && this.seated) return this.startShow()
    if (this.seated?.id === action || (this.seated && action === 'hero')) return this.rise()
    this.close()
    if (this.game.chat) this.game.closeChat()
    if (action === 'hero') return visit(this, { id: 'hero', name: '我的角色' })
    if (action === 'sky' || action === 'sparkle') return this.game.action(action, x, y)
    if (Array.isArray(action)) {
      this.follow = true
      return this.walker.walkTo(...action)
    }
    this.travel(action)
  }
  travel(id) {
    if (this.dancing) this.stopShow()
    const spot = this.spots.find((s) => s.id === id)
    if (!spot) return
    this.close()
    if (this.game.chat) this.game.closeChat()
    const [x, z] = spot.at
    const w = this.walker
    const d = Math.max(0.01, Math.hypot(w.x - x, w.z - z))
    const stand =
      spot.person && !spot.stand ? [x + ((w.x - x) * 1.15) / d, z + ((w.z - z) * 1.15) / d] : spot.stand
    if (!w.walkTo(...stand)) return
    this.pending = spot
    this.follow = true
    this.game.audio.play('tap')
    this.game.sync()
  }
  nearest() {
    const w = this.walker
    let best = Infinity,
      result
    for (const spot of this.spots) {
      const [x, z] = spot.stand || spot.at
      const distance = Math.hypot(x - w.x, z - w.z)
      if (distance < best) {
        best = distance
        result = spot
      }
    }
    return result
  }
  interact() {
    if (this.held) return
    if (this.seated) return this.rise()
    if (this.prompt) return choose(this)
    if (this.pending) return
    this.travel(this.nearest().id)
  }
  jump() {
    if (this.seated) return this.rise()
    if (this.held) return
    if (this.walker.jump()) this.game.audio.play('jump')
  }
  close(sync = true) {
    const changed = this.pending || this.prompt || this.seated
    this.rise(false)
    drop(this, false)
    this.prompt = null
    this.pending = null
    this.map?.walker.stop()
    this.stick = [0, 0]
    if (sync && changed) this.game.sync()
  }
  startShow() {
    if (!this.seated) this.close(false)
    this.showTime = 16
    this.melody = 8
    this.lastBeat = -1
    this.dancing = true
    this.game.audio.performing = true
    this.game.sync()
  }
  stopShow(finished = false) {
    if (!this.dancing) return
    this.dancing = this.game.audio.performing = false
    this.showTime = this.melody = 0
    const today = day()
    const prize =
      finished && read('curtain', '') !== today && save('curtain', today) && this.game.changeBag({ coins: 6 })
    if (finished) {
      this.game.audio.play('success')
      this.game.ui({ message: prize ? '谢幕 · 星币 +6' : '演出结束，感谢观看！' })
    }
    this.game.sync()
  }
  step(dt, horizontal, vertical) {
    const { walker: w, game } = this
    let a = horizontal + this.stick[0],
      b = vertical + this.stick[1]
    if (this.dancing || this.held) a = b = 0
    if (a || b) {
      this.rise()
      if (this.pending || this.prompt) {
        this.pending = null
        this.prompt = null
        game.sync()
      }
      if (game.chat) game.closeChat()
      this.follow = true
    }
    this.wave = Math.max(0, this.wave - dt)
    const theta = this.view.heading
    const cos = Math.cos(theta),
      sin = Math.sin(theta)
    const arrived = w.step(dt, a * cos + b * sin, b * cos - a * sin)
    if (this.melody > 0 || this.dancing) {
      const beat = Math.floor((8 - this.melody) * 3)
      this.melody = Math.max(0, this.melody - dt)
      if (this.lastBeat !== beat) game.audio.organ(beat)
      this.lastBeat = beat
      if (this.dancing) {
        this.showTime = Math.max(0, this.showTime - dt)
        if (!this.showTime) this.stopShow(true)
        else if (!this.melody) this.melody = this.showTime
      }
    }
    if (arrived && this.pending) {
      const spot = this.pending
      this.pending = null
      w.face(...spot.at)
      this.wave = spot.person ? 1 : 0
      game.sync()
      visit(this, spot)
    }
  }
  draw(dt) {
    const { game, map, walker: w } = this
    this.stageFocus = clamp(this.stageFocus + (this.dancing ? 1 : -1) * dt * 1.4, 0, 1)
    if (!this.held) this.view.update(dt)
    map.update(game)
    for (const node of map.live) moving(node)
    const dancing = this.dancing && !this.seated
    const grab = this.held && !this.held.person ? this.held : null
    const lift = heldHeight(w, !!grab, dt)
    this.sitBlend = clamp((this.sitBlend || 0) + (this.seated ? 1 : -1) * dt * 3.1, 0, 1)
    const seated = this.sitBlend ** 2 * (3 - 2 * this.sitBlend)
    const pos = map.hero.object.position
    pos.set(w.x, w.y + (dancing ? 0.036 * Math.abs(Math.sin(game.t * 4.1)) : 0), w.z)
    if (grab) pos.set(grab.x, w.groundAt(grab.x, grab.z), grab.z)
    else if (seated) {
      const { x, y, z } = this.seatPose
      pos.lerp(this.vector.set(x, y - 0.392, z), seated)
      pos.y += 0.22 * Math.sin(Math.PI * seated)
    }
    pos.y += 1.12 * lift
    map.hero.object.rotation.y = w.yaw
    const motion = (map.motion = {
      speed: dancing ? 2.7 : w.speed,
      stride: dancing ? game.t * 3.2 : w.stride,
      air: w.air,
      vy: w.vy,
      wave: dancing ? 0.84 : this.wave,
      seated,
      lift,
      t: game.t,
    })
    map.hero.update(game.t, motion)
    map.foot.visible = seated < 0.3
    map.foot.position.set(pos.x, w.groundAt(pos.x, pos.z) + 0.13, pos.z)
    map.foot.scale.setScalar(w.air ? 0.77 : 1)
    map.target.visible = !!(w.goal || this.held)
    if (map.target.visible) {
      map.target.material.color.setHex(this.held && !this.held.valid ? 0xef3e32 : 0xffa51c)
      const [x, z] = this.held ? [this.held.x, this.held.z] : w.goal
      map.target.position.set(x, w.groundAt(x, z) + 0.15, z)
      map.target.scale.setScalar(1 + 0.14 * Math.sin(7 * game.t))
    }
    if (map.cast) for (const performer of map.cast) performer.update(game, this)
    for (const person of map.people) person.advance(game, dt, this)
    if (map.people.length)
      separateCrowd(w, this.held?.person ? map.people.filter((p) => p !== this.held.person) : map.people, dt)
    for (const person of map.people) person.update(game, dt, this)
    const { renderer, canvas, anchors } = game.objects
    const aspect = canvas.width / canvas.height
    if (!map.sky || Math.abs(aspect - map.aspect) > 0.005) {
      map.aspect = aspect
      map.sky = nightSky(map.room, aspect)
      if (renderer) {
        map.scene.background?.dispose()
        const texture = new T.CanvasTexture(map.sky)
        texture.colorSpace = T.SRGBColorSpace
        map.scene.background = texture
      }
    }
    if (renderer) {
      renderer.shadowMap.enabled = true
      renderer.shadowMap.type = T.PCFShadowMap
      renderer.shadowMap.autoUpdate = false
      renderer.shadowMap.needsUpdate = !map.shaded
      const { scenery } = game.objects
      // Avoid building an intermediate framebuffer on every pan.
      if (
        (game.zoom || this.view.orbit) &&
        (!scenery.view.equals(this.camera.matrixWorld) ||
          !scenery.projection.equals(this.camera.projectionMatrix)) &&
        map.moving
      ) {
        this.camera.layers.enable(1)
        renderer.render(map.scene, this.camera)
        this.camera.layers.set(0)
      } else scenery.draw(renderer, map.scene, this.camera, game, game.lit)
      map.moving = w.speed > 0 || game.drag?.moved || game.keys.has('KeyQ') || game.keys.has('KeyR')
      map.shaded = true
      renderer.shadowMap.enabled = false
    } else paintDiorama(canvas, this)
    for (const spot of this.spots) anchors[spot.id] = this.anchor(spot)
    anchors.hero = this.project(pos.x, pos.y + 2.45 - seated * 0.42, pos.z)
  }
  dispose() {
    for (const map of Object.values(this.maps)) {
      map.scene.background?.dispose()
      map.scene.traverse((o) => {
        if (o.isInstancedMesh) o.dispose()
        o.geometry?.dispose()
        o.shadow?.dispose()
        for (const m of [o.material].flat()) {
          m?.map?.dispose()
          m?.dispose()
        }
      })
    }
  }
}
