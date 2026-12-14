import { clamp, read, save } from './data.js'

export const breeds = { siamese: '暹罗', devon: '德文', ragdoll: '布偶', orange: '橘白' }
export const seat = { x: 1319, y: -501, z: 141, yaw: -0.51, scale: 148 }
const rug = { x: 615, y: -655, z: 408, yaw: 0.15, scale: 134 }
const mix = (a, b, u) => a + (b - a) * u
const smooth = (v) => {
  const u = clamp(v, 0, 1)
  return u * u * (3 - 2 * u)
}

// A short bound off the sofa, then two smaller bounds around the coffee table.
// Both renderers and the interaction marker follow the same path.
export class HouseCat {
  pose = { ...seat, play: 0, sleep: 0 }
  activity = 'sit'
  elapsed = 0
  duration = 8 + Math.random() * 5
  constructor() {
    const breed = read('breed', 'siamese')
    this.breed = Object.hasOwn(breeds, breed) ? breed : 'siamese'
  }
  select(breed) {
    if (!Object.hasOwn(breeds, breed)) return
    this.breed = breed
    save('breed', breed)
  }
  next() {
    this.elapsed -= this.duration
    const resting = 9 + Math.random() * 8
    const choices = {
      sit: ['down', 1.78],
      down: ['play', resting],
      play: ['sleep', resting],
      sleep: ['up', 1.78],
      up: ['sit', resting],
    }
    ;[this.activity, this.duration] = choices[this.activity]
    if (this.activity === 'down') {
      this.spot = { ...rug, x: 580 + Math.random() * 48, z: 378 + Math.random() * 57 }
    }
  }
  step(dt) {
    this.elapsed += dt
    while (this.elapsed >= this.duration) this.next()
    const { pose, elapsed, duration, activity, spot } = this
    const blend = smooth(Math.min(elapsed, duration - elapsed) * 1.5)
    pose.bound = 0
    if (activity === 'down' || activity === 'up') {
      const down = activity === 'down'
      const u = down ? elapsed / duration : 1 - elapsed / duration
      const travel = smooth(u * 1.2 - 0.1)
      const stride = (3 * u) % 1
      pose.bound = 4 * stride * (1 - stride)
      const lift = pose.bound * (u < 1 / 3 ? 110 : 39)
      pose.x = mix(seat.x, spot.x, travel)
      pose.y = mix(seat.y, spot.y, smooth(u * 3)) + lift
      pose.z = mix(seat.z, spot.z, travel)
      pose.scale = mix(seat.scale, spot.scale, travel)
      pose.yaw = mix(mix(seat.yaw, spot.yaw, travel), down ? -1.14 : 1.75, smooth(Math.min(u, 1 - u) * 6))
    } else Object.assign(pose, activity === 'sit' ? seat : spot)
    pose.play = activity === 'play' ? blend : 0
    pose.sleep = activity === 'sleep' ? blend : 0
  }
  // Projection onto the reference image in the compatibility renderer.
  get projected() {
    const { x, y, z, scale, sleep } = this.pose
    const ratio = 1200 / (1200 - z)
    return [836 + (x - 836) * ratio, 360 + (-y - 360 - scale * (0.53 - sleep * 0.27)) * ratio, scale * ratio]
  }
}
