import { makeWorkshop, drawWorkshop } from './snowScene'
import { makeTrain } from './trainScene'
import { drawTrain } from './trainFallback'
import { makeFlight } from './flight'
import { drawFlight } from './flightFallback'
import { art } from './art'
import * as T from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { makeParlor } from './parlor'
import { makeTable } from './table'
import { drawGlobe } from './fallback'
import { W, H } from './data'
import { Scenery } from './lighting'

// A shared reference plane at Z=0 keeps saved ornaments and keyboard positions
// compatible with the Canvas fallback. The camera moves perpendicular to it.
const scenes = {
  room: { build: makeParlor, horizon: 360, focal: 1200, ambient: 0.25 },
  globe: { build: makeTable, horizon: 390, focal: 1400, ambient: 0.55 },
}

function buildScene(id, environment) {
  const { build, ambient } = scenes[id]
  const scene = new T.Scene()
  scene.environment = environment
  scene.environmentIntensity = ambient
  const contents = build(scene)
  const hits = []
  scene.traverse((o) => {
    if (o.isLight) o.layers.enable(1)
    if (!o.userData.action) return
    let parent = o.parent
    while (parent) {
      if (parent.userData.action) return
      parent = parent.parent
    }
    hits.push(o)
  })
  return { scene, hits, ...contents }
}

export class Objects {
  constructor(parent) {
    this.canvas = document.createElement('canvas')
    this.canvas.className = 'volume'
    parent.append(this.canvas)
    this.anchors = {}
    const context = this.canvas.getContext('webgl2', { antialias: true, alpha: false })
    if (!context) return
    parent.dataset.renderer = 'webgl2'
    this.renderer = new T.WebGLRenderer({ canvas: this.canvas, context, antialias: true, alpha: false })
    this.camera = new T.PerspectiveCamera(42, W / H, 10, 12000)
    this.scenery = new Scenery()
    this.ray = new T.Raycaster()
    this.ray.layers.enableAll()
    this.vector = new T.Vector3()
    this.cache = {}
    const pmrem = new T.PMREMGenerator(this.renderer)
    const room = new RoomEnvironment()
    this.env = pmrem.fromScene(room, 0, 0.1, 100, { size: 64 })
    room.dispose()
    pmrem.dispose()
  }

  show(scene, quality, exploring = false) {
    this.current = scene
    this.quality = quality
    this.anchors = {}
    this.active = null
    this.viewport = null
    this.canvas.hidden = false
    if (exploring || !scenes[scene]) return
    if (!this.renderer) {
      // Tree editing uses a background image and the FX layer alone.
      this.canvas.hidden = scene === 'room'
      if (scene === 'globe') this.canvas.width = this.canvas.height = 840 * [0.6, 1, 1.5][quality]
      return
    }
    this.active = this.cache[scene] ??= buildScene(scene, this.env.texture)
  }

  lens(game) {
    const { visibleWidth: w, visibleHeight: h, left, top, center, zoom } = game
    const { camera, canvas } = this
    canvas.hidden = false
    Object.assign(canvas.style, { width: w + 'px', height: h + 'px', left: left + 'px', top: top + 'px' })
    if (!this.renderer) {
      const sizes = game.mini ? [920, 1440, 1920] : [960, 1600, 2304]
      const ratio = Math.min(game.mini ? 1.4 : 1.6, sizes[this.quality] / Math.max(game.lastW, game.lastH))
      const width = Math.round(game.lastW * ratio)
      const height = Math.round(game.lastH * ratio)
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width
        canvas.height = height
      }
      return
    }
    const ratio = [0.65, 1, 1.4][this.quality]
    const density = Math.min(
      window.devicePixelRatio * ratio,
      [1024, 1600, 2400][this.quality] / Math.max(game.lastW, game.lastH),
    )
    const width = Math.round(w * game.scale * density),
      height = Math.round(h * game.scale * density)
    if (canvas.width !== width || canvas.height !== height) this.renderer.setSize(width, height, false)
    // Tours and mini-games supply their own camera after the viewport is resized.
    const view = scenes[this.current]
    if (game.exploring || game.mini || !view) return
    const { horizon, focal } = view
    const fixed = game.edit
    const lateral = fixed ? 0 : game.look + (center[0] - W / 2) * 0.14
    const vertical = fixed ? 0 : (center[1] - H / 2) * 0.12
    const approach = fixed ? 0 : (0.22 * zoom) / 100
    const distance = focal * (1 - approach)
    camera.position.set(W / 2 + lateral, -horizon - vertical, distance)
    camera.fov = (2 * Math.atan(H / (2 * distance)) * 180) / Math.PI
    camera.setViewOffset(W, H, left - lateral, H / 2 - horizon + top - vertical, w, h)
    camera.updateMatrixWorld()
    this.viewport = { w, h, left, top }
  }

  // Project anchors through the same lens as the meshes. This keeps the small
  // prompts attached to objects even when the foreground shifts during a pan.
  project(node) {
    const { w, h, left, top } = this.viewport
    const p = this.vector.setFromMatrixPosition(node.matrixWorld).project(this.camera)
    return [left + ((1 + p.x) * w) / 2, top + ((1 - p.y) * h) / 2]
  }

  hit(x, y) {
    if (!this.active || !this.viewport) return
    const { w, h, left, top } = this.viewport
    this.ray.setFromCamera({ x: (2 * (x - left)) / w - 1, y: 1 - (2 * (y - top)) / h }, this.camera)
    for (const intersection of this.ray.intersectObjects(this.active.hits, true)) {
      let result
      for (let o = intersection.object; o; o = o.parent) {
        if (!o.visible) {
          result = null
          break
        }
        result ||= o.userData.action
      }
      if (result) return result
    }
  }

  play(game, photo) {
    const { canvas, renderer } = this
    const { lastW: w, lastH: h, mini } = game
    if (!renderer) {
      if (mini.id === 'train') return drawTrain(canvas, mini)
      if (mini.id === 'flight') return drawFlight(canvas, mini)
      if (mini.id === 'snowman') return drawWorkshop(canvas, game)
      if (!this.catImage) {
        this.catImage = new Image()
        this.catImage.src = art.cat
      }
      if (!this.catImage.naturalWidth) return
      const c = canvas.getContext('2d')
      const scale = Math.max(canvas.width / 1672, canvas.height / 941)
      const width = scale * 1672,
        height = scale * 941
      c.drawImage(
        this.catImage,
        (canvas.width - width) * 0.704,
        (canvas.height - height) * 0.452,
        width,
        height,
      )
      return
    }
    if (mini.id === 'flight' || mini.id === 'train') {
      if (!this.cache[mini.id]) {
        const scene = new T.Scene()
        scene.environment = this.env.texture
        scene.environmentIntensity = 0.47
        const create = mini.id === 'flight' ? makeFlight : makeTrain
        this.cache[mini.id] = { scene, ...create(scene) }
      }
      const level = this.cache[mini.id]
      level.update(mini, w / h)
      renderer.render(level.scene, level.camera)
    } else if (mini.id === 'snowman') {
      if (!this.cache.workshop) {
        const scene = new T.Scene()
        scene.environment = this.env.texture
        scene.environmentIntensity = 0.25
        this.cache.workshop = { scene, ...makeWorkshop(scene) }
      }
      const workshop = this.cache.workshop
      workshop.update(game)
      renderer.render(workshop.scene, workshop.camera)
    } else {
      this.active.update(game, photo)
      this.scenery.draw(renderer, this.active.scene, this.active.visit.camera, game, this.active.revision())
    }
  }
  draw(game, photo) {
    if (this.renderer || game.mini || game.exploring) this.lens(game)
    if (game.mini) return this.play(game, photo)
    if (game.exploring) return game.tour.draw(game.delta)
    if (!this.renderer) {
      if (this.current !== 'globe') return
      const size = 696 * 1.2 * game.orb.size
      Object.assign(this.canvas.style, {
        width: size + 'px',
        height: size + 'px',
        left: W / 2 - size / 2 + 'px',
        top: game.orb.cy - size / 2 + 'px',
      })
      return drawGlobe(this.canvas, game.t, game.energy, game.angle)
    }
    const { scene, anchors, update } = this.active
    update(game, photo, game.orb.size)
    if (this.current === 'globe') this.renderer.render(scene, this.camera)
    else this.scenery.draw(this.renderer, scene, this.camera, game, this.active.revision?.() || 0)
    for (const [name, node] of Object.entries(anchors)) {
      if (!node.visible) delete this.anchors[name]
      else this.anchors[name] = this.project(node)
    }
  }

  dispose() {
    this.canvas.remove()
    if (!this.renderer) return
    for (const entry of Object.values(this.cache)) {
      entry.dispose?.()
      entry.scene.traverse((o) => {
        o.geometry?.dispose()
        for (const mat of [o.material].flat()) {
          mat?.map?.dispose()
          mat?.dispose()
        }
        if (o.isInstancedMesh) o.dispose()
      })
    }
    this.scenery.dispose()
    this.env.dispose()
    this.renderer.dispose()
    this.renderer.forceContextLoss()
  }
}
