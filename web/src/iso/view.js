// The two styles share picking, world geometry and locomotion. This flat camera
// also drives the baked perspective view on devices with no WebGL context.
import * as T from 'three'
import { clamp } from '../data.js'

export class MapView {
  constructor(tour, perspective = false) {
    this.tour = tour
    this.camera = perspective
      ? new T.PerspectiveCamera(40, 1, 0.1, 200)
      : new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 160)
    this.heading = perspective ? 0.61 : Math.PI / 4
  }
  reset() {
    const { map } = this.tour
    this.frame = frameFor(map.room, !!this.camera.isPerspectiveCamera)
    this.center = [0, this.frame.mid]
    this.tour.follow = false
    this.place(this.frame.width, this.frame.height)
    this.base = this.camera.clone()
    return this.camera.isPerspectiveCamera ? 15 : 0
  }
  start() {
    return this.center.slice()
  }
  place(w, h) {
    const { camera, center, frame } = this
    placeCamera(camera, ...center, w, h, frame)
    this.span = [w, h]
  }
  update(dt) {
    const { game, walker, follow } = this.tour
    const { width, height, mid } = this.frame
    const aspect = game.root.clientWidth / game.root.clientHeight
    let h = Math.max(height, width / aspect) / (1 + game.zoom * 0.031)
    if (!game.zoom) this.center = [0, mid]
    else if (follow) {
      const p = new T.Vector3(walker.x, walker.y + 1, walker.z).project(this.base)
      const target = [(p.x * width) / 2, mid - (p.y * height) / 2]
      this.center = this.center.map(
        (c, i) => c + (target[i] - c) * (Math.abs(target[i] - c) < 0.005 || !dt ? 1 : 1 - Math.exp(-dt * 7)),
      )
    }
    this.center[0] = clamp(this.center[0], -width * 0.48, width * 0.48)
    this.center[1] = mid + clamp(this.center[1] - mid, -height * 0.48, height * 0.48)
    const focus = this.tour.stageFocus
    if (focus) {
      const target = new T.Vector3(-2.42, 2.84, -2.42).project(this.base)
      this.center = [
        this.center[0] * (1 - focus) + (target.x * width * focus) / 2,
        this.center[1] * (1 - focus) + (mid - (target.y * height) / 2) * focus,
      ]
      h += (Math.max(10.5, 13 / aspect) - h) * focus
    }
    this.place(h * aspect, h)
  }
  zoom(value, point) {
    const { game } = this.tour
    if (value && point) {
      this.tour.follow = false
      const k = 1 - (1 + 0.031 * game.zoom) / (1 + 0.031 * value)
      const mouse = this.tour.norm(...point)
      this.center = this.center.map((v, i) => v + mouse[i] * this.span[i] * k)
    } else this.tour.follow = !!value
  }
  pan(start, dx, dy) {
    const { game } = this.tour
    if (!game.zoom) return
    this.tour.follow = false
    this.center = [
      start[0] - (dx * this.span[0]) / game.visibleWidth,
      start[1] - (dy * this.span[1]) / game.visibleHeight,
    ]
  }
}

export function frameFor(room, perspective = false) {
  if (perspective) return room ? { width: 31, height: 24, mid: 0 } : { width: 47, height: 36, mid: 0 }
  return room ? { width: 29.4, height: 28.7, mid: -0.9 } : { width: 44.8, height: 40.3, mid: -0.84 }
}

export function placeCamera(camera, cx, cy, width, height, frame) {
  if (camera.isPerspectiveCamera) {
    const interior = frame.width < 40
    const d = interior ? 34 : 54
    const aim = interior ? 1.6 : 2.1
    camera.position.setFromSphericalCoords(d, Math.PI / 2 - (interior ? 0.5 : 0.46), 0.61)
    camera.position.y += aim
    camera.lookAt(0, aim, 0)
    camera.fov = (2 * Math.atan(frame.height / (2 * d)) * 180) / Math.PI
    camera.setViewOffset(
      frame.width,
      frame.height,
      cx + (frame.width - width) / 2,
      cy + (frame.height - height) / 2,
      width,
      height,
    )
  } else {
    camera.left = -width / 2
    camera.right = width / 2
    camera.top = height / 2
    camera.bottom = -height / 2
    const x = cx * Math.SQRT1_2 + cy,
      z = cy - cx * Math.SQRT1_2
    camera.position.set(x + 40, Math.SQRT2 * 40, z + 40)
    camera.lookAt(x, 0, z)
  }
  camera.updateProjectionMatrix()
  camera.updateMatrixWorld()
}
