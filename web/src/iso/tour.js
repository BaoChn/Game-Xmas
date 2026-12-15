import * as T from 'three'
import { read, save, clamp } from '../data'
import { makePerson, wardrobe } from './people'
import { moving } from '../lighting'
import { Walker } from './walk'
import { makeMap, isoPoint, frameFor, placeCamera, residents } from './map'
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
  const duration = length * 1.27
  return {
    spot,
    actor,
    state,
    update(game, dt, tour) {
      const waiting = tour.pending === spot || tour.prompt?.id === id
      const { walker } = tour.map
      if (!waiting) elapsed += dt
      const t = elapsed % (duration * 2 + 9)
      const reverse = t >= duration + 4.5
      const u = clamp((reverse ? t - duration - 4.5 : t) / duration, 0, 1)
      const p = u * u * (3 - 2 * u)
      const q = reverse ? 1 - p : p
      let [x, z] = spot.at
      const nx = from[0] + (to[0] - from[0]) * q
      const nz = from[1] + (to[1] - from[1]) * q
      const d = Math.hypot(nx - x, nz - z)
      const greet = waiting || Math.hypot(x - walker.x, z - walker.z) < 2
      const target = greet
        ? Math.atan2(walker.x - nx, walker.z - nz)
        : d > 0.00001
          ? Math.atan2(nx - x, nz - z)
          : 0.72
      state.yaw +=
        Math.atan2(Math.sin(target - state.yaw), Math.cos(target - state.yaw)) * Math.min(1, dt * 6)
      state.speed = waiting ? 0 : (6 * u * (1 - u) * length) / duration
      state.stride += d
      state.wave = greet ? 1 : 0
      const y = walker.groundAt(nx, nz)
      actor.object.position.set(nx, y, nz)
      actor.object.rotation.y = state.yaw
      shadow.position.set(nx, y + 0.12, nz)
      actor.update(game.t + i, state)
      spot.at = [nx, nz]
    },
  }
}

function build(room) {
  const map = makeMap(room)
  map.room = room
  map.walker = new Walker(room, map.blocks, room ? [6, 6] : [4.2, 4.2])
  map.people = (room ? [] : residents).map((r, i) => citizen(map.scene, r, i))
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
  camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 160)
  ray = new T.Raycaster()
  stick = [0, 0]
  wave = 0
  constructor(game) {
    this.game = game
    this.ray.layers.enableAll()
    this.letter = read('letter', '')
    const stored = read('avatar', {})
    this.look = Object.fromEntries(
      Object.entries(wardrobe).map(([k, range]) => [
        k,
        Number.isInteger(stored[k]) && range[stored[k]] ? stored[k] : 0,
      ]),
    )
  }
  show(scene) {
    this.close(false)
    if (scene === 'globe') return
    const map = (this.map = this.maps[scene] ??= build(scene === 'room'))
    this.changeHero()
    this.resetView()
    this.updateCamera(0)
  }
  changeHero() {
    const { map } = this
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
  resetView() {
    this.center = [0, frameFor(this.map.room).mid]
    this.follow = false
  }
  updateCamera(dt) {
    const { game, walker, map } = this
    const { width, height, mid } = frameFor(map.room)
    const aspect = game.root.clientWidth / game.root.clientHeight
    const h0 = Math.max(height, width / aspect)
    const h = h0 / (1 + game.zoom * 0.031)
    const w = h * aspect
    this.span = [w, h]
    if (!game.zoom) this.resetView()
    else if (this.follow) {
      const target = isoPoint(walker.x, walker.y + 1, walker.z)
      this.center = this.center.map(
        (c, i) => c + (target[i] - c) * (Math.abs(target[i] - c) < 0.005 ? 1 : 1 - Math.exp(-dt * 7)),
      )
    }
    this.center[0] = clamp(this.center[0], -width * 0.48, width * 0.48)
    this.center[1] = mid + clamp(this.center[1] - mid, -height * 0.48, height * 0.48)
    placeCamera(this.camera, ...this.center, w, h)
  }
  zoom(value, point) {
    const old = this.game.zoom
    if (value === 0) return this.resetView()
    const k = 1 - (1 + 0.031 * old) / (1 + 0.031 * value)
    if (point) {
      this.follow = false
      const [x, y] = this.norm(...point)
      this.center = this.center.map((v, i) => v + [x, y][i] * this.span[i] * k)
    } else this.follow = true
  }
  pan(start, dx, dy) {
    if (!this.game.zoom) return
    this.follow = false
    this.center = [
      start[0] - (dx * this.span[0]) / this.game.visibleWidth,
      start[1] - (dy * this.span[1]) / this.game.visibleHeight,
    ]
  }
  norm(x, y) {
    const g = this.game
    return [(x - g.left) / g.visibleWidth - 0.5, (y - g.top) / g.visibleHeight - 0.5]
  }
  project(x, y, z) {
    const [u, v] = isoPoint(x, y, z)
    const g = this.game
    return [
      g.left + g.visibleWidth * (0.5 + (u - this.center[0]) / this.span[0]),
      g.top + g.visibleHeight * (0.5 + (v - this.center[1]) / this.span[1]),
    ]
  }
  anchor(spot) {
    const { map, walker } = this
    if (spot.id === 'fire' && this.game.gift) return this.project(-5.82, 0.72, -3.64)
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
    if (map.sleigh) {
      const [sx, sy] = this.project(...map.sleigh.position.toArray())
      const scale = this.game.visibleWidth / this.span[0]
      if (Math.abs(x - sx) < 3.6 * scale && Math.abs(y - sy) < 1.2 * scale) return 'sleigh'
    }
    const [a, b] = [this.center[0] + u * this.span[0], this.center[1] + v * this.span[1]]
    // Invert the projection on the high terrace first, then on the snow.
    let gx = b + a * Math.SQRT1_2,
      gz = b - a * Math.SQRT1_2
    if (!map.room) {
      let dh = 0
      for (let i = 0; i < 6; i++) dh = this.walker.groundAt(gx + dh, gz + dh) * Math.SQRT1_2
      gx += dh
      gz += dh
    }
    const edge = Math.max(Math.abs(gx), Math.abs(gz))
    return edge > (map.room ? 9.4 : 15.4) ? (map.room ? 'sparkle' : 'sky') : [gx, gz]
  }
  click(action, x, y) {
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
    const spot = this.spots.find((s) => s.id === id)
    if (!spot) return
    this.close()
    if (this.game.chat) this.game.closeChat()
    const [x, z] = spot.at
    const w = this.walker
    const d = Math.max(0.01, Math.hypot(w.x - x, w.z - z))
    const stand = spot.person ? [x + ((w.x - x) * 1.15) / d, z + ((w.z - z) * 1.15) / d] : spot.stand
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
    if (this.prompt) return choose(this)
    if (this.pending) return
    this.travel(this.nearest().id)
  }
  jump() {
    if (this.walker.jump()) this.game.audio.play('jump')
  }
  close(sync = true) {
    const changed = this.pending || this.prompt
    this.prompt = null
    this.pending = null
    this.map?.walker.stop()
    this.stick = [0, 0]
    if (sync && changed) this.game.sync()
  }
  step(dt, horizontal, vertical) {
    const { walker: w, game } = this
    let a = horizontal + this.stick[0],
      b = vertical + this.stick[1]
    if (a || b) {
      if (this.pending || this.prompt) {
        this.pending = null
        this.prompt = null
        game.sync()
      }
      if (game.chat) game.closeChat()
      this.follow = true
    }
    this.wave = Math.max(0, this.wave - dt)
    const arrived = w.step(dt, (a + b) * Math.SQRT1_2, (b - a) * Math.SQRT1_2)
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
    this.updateCamera(dt)
    map.update(game)
    for (const node of map.live) moving(node)
    map.hero.object.position.set(w.x, w.y, w.z)
    map.hero.object.rotation.y = w.yaw
    map.hero.update(game.t, { speed: w.speed, stride: w.stride, air: w.air, vy: w.vy, wave: this.wave })
    map.foot.position.set(w.x, w.groundAt(w.x, w.z) + 0.13, w.z)
    map.foot.scale.setScalar(w.air ? 0.77 : 1)
    map.target.visible = !!w.goal
    if (w.goal) {
      const [x, z] = w.goal
      map.target.position.set(x, w.groundAt(x, z) + 0.15, z)
      map.target.scale.setScalar(1 + 0.14 * Math.sin(7 * game.t))
    }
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
        game.zoom &&
        (!scenery.view.equals(this.camera.matrixWorld) ||
          !scenery.projection.equals(this.camera.projectionMatrix)) &&
        map.moving
      ) {
        this.camera.layers.enable(1)
        renderer.render(map.scene, this.camera)
        this.camera.layers.set(0)
      } else scenery.draw(renderer, map.scene, this.camera, game, game.lit)
      map.moving = game.zoom > 0 && (w.speed > 0 || game.drag?.moved)
      map.shaded = true
      renderer.shadowMap.enabled = false
    } else paintDiorama(canvas, this)
    for (const spot of this.spots) anchors[spot.id] = this.anchor(spot)
    anchors.hero = this.project(w.x, w.y + 2.45, w.z)
  }
  dispose() {
    for (const map of Object.values(this.maps)) {
      map.scene.background?.dispose()
      map.scene.traverse((o) => {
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
