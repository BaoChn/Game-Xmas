import * as T from 'three'
import { clamp } from '../data.js'
import { MapView } from './view.js'

const pi = Math.PI
const smooth = (x) => x * x * (3 - 2 * x)
const ease = (a, b, t) => (Math.abs(b - a) < 0.001 ? b : a + (b - a) * t)

// A true perspective boom. At zero zoom it shows the entire island. As
// the lens moves in, the pivot shifts from the town centre to the walker.
export class Orbit {
  camera = new T.PerspectiveCamera(42, 1, 0.12, 175)
  pivot = new T.Vector3()
  eye = new T.Vector3()
  orbit = true
  constructor(tour) {
    if (!tour.game.objects.renderer) return new MapView(tour, true)
    this.tour = tour
  }
  reset() {
    const { map, game } = this.tour
    this.heading = map.room ? 0.76 : 0.59
    this.elevation = 0
    this.tour.follow = true
    const narrow = game.root.clientWidth < game.root.clientHeight
    return map.room ? (narrow ? 39 : 23) : narrow ? 58 : 43
  }
  start() {
    return [this.heading, this.elevation]
  }
  zoom(z) {
    if (!z) this.reset()
  }
  pan([yaw, pitch], dx, dy) {
    const { game } = this.tour
    this.rotate(yaw - (dx / game.visibleWidth) * 4.4, pitch + (dy / game.visibleHeight) * 1.56)
  }
  rotate(yaw, pitch) {
    this.heading = this.tour.map.room ? clamp(yaw, 0.03, pi / 2 - 0.03) : yaw
    this.elevation = clamp(pitch, -0.48, 0.86)
  }
  update(dt) {
    const { game, map, walker: w } = this.tour
    const { camera, pivot, eye } = this
    const aspect = game.root.clientWidth / game.root.clientHeight
    const indoor = map.room
    const z = game.zoom / 100
    const spin = +game.keys.has('KeyR') - +game.keys.has('KeyQ')
    if (spin) this.rotate(this.heading + spin * dt * 1.5, this.elevation)
    const wide = Math.min(1, aspect / (indoor ? 1.15 : 1.23))
    const distance = (indoor ? 36 : 54) / wide
    const radius = distance * Math.pow((indoor ? 6.5 : 6.9) / distance, z)
    const pitch = clamp(
      (indoor ? 0.6 : 0.53) - 0.28 * z - (indoor ? 0 : 0.092 * Math.sin(z * pi)) + this.elevation,
      indoor ? 0.2 : 0.12,
      1.23,
    )
    const weight = smooth(clamp(z / 0.76, 0, 1))
    const offset = indoor ? 1.6 : 1.8 + 2.65 * Math.sin(z * pi)
    const height = offset + weight * (w.groundAt(w.x, w.z) + 1.12 - offset)
    const speed = dt ? 1 - Math.exp(-dt * 9) : 1
    pivot.set(
      ease(pivot.x, w.x * weight, speed),
      ease(pivot.y, height, speed),
      ease(pivot.z, w.z * weight, speed),
    )
    eye.setFromSphericalCoords(radius, pi / 2 - pitch, this.heading)
    camera.position.copy(pivot).add(eye)
    camera.aspect = aspect
    camera.fov = 42 + (1 - wide) * 12
    if (this.tour.stageFocus) {
      const f = smooth(this.tour.stageFocus)
      const target = new T.Vector3(-2.42, 3.22, -2.42)
      const audience = new T.Vector3()
        .setFromSphericalCoords(Math.max(12.65, 14.4 / aspect), 1.22, pi / 4)
        .add(target)
      camera.position.lerp(audience, f)
      camera.lookAt(target.lerp(pivot, 1 - f))
    } else camera.lookAt(pivot)
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
  }
}
