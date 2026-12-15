// Coordinates are in town units. For collision and pathfinding the character
// is a point and each solid, including the sides of each staircase, is wider.
const radius = 0.33
const landing = -5
const foot = -2.2
const left = 3.6 - 1.65
const right = 3.6 + 1.65
const rail = [
  [landing, landing, landing, left],
  [landing, right, landing, 12],
  [landing, left, foot, left],
  [landing, right, foot, right],
]
const fences = [...rail, ...rail.map(([x, z, u, v]) => [z, x, v, u])]
const run = 5
const acceleration = 21
const gravity = 18
const distance = ([x, z], [u, v]) => Math.hypot(u - x, v - z)
const clamp = (x, limit) => Math.max(-limit, Math.min(x, limit))
const approach = (a, b, amount) => a + clamp(b - a, amount)

// Intersect the intervals in which the segment is inside each axis slab.
// This also rejects a diagonal that merely grazes an obstacle corner.
function intersects([x, z], [u, v], [x0, z0, x1, z1]) {
  if ((x < x0 && u < x0) || (x > x1 && u > x1) || (z < z0 && v < z0) || (z > z1 && v > z1)) return false
  if (x === u || z === v) return true
  const a = (x0 - x) / (u - x),
    b = (x1 - x) / (u - x)
  const c = (z0 - z) / (v - z),
    d = (z1 - z) / (v - z)
  return Math.max(Math.min(a, b), Math.min(c, d)) <= Math.min(Math.max(a, b), Math.max(c, d))
}

class Floor {
  constructor(room, blocks) {
    this.edge = room ? 8.6 : 11.8
    this.boxes = (room ? blocks : blocks.concat(fences)).map(([x, z, u, v]) => [
      x - radius,
      z - radius,
      u + radius,
      v + radius,
    ])
    this.corners = []
    this.xs = new Set()
    this.zs = new Set()
    for (const [x, z, u, v] of this.boxes) {
      for (const a of [x - 0.002, u + 0.002]) {
        for (const b of [z - 0.002, v + 0.002]) {
          // A wall can span the entire floor. Its near edge can still
          // serve as a click target even when both corners are off the map.
          const insideX = Math.abs(a) <= this.edge
          const insideZ = Math.abs(b) <= this.edge
          if (insideX) this.xs.add(a)
          if (insideZ) this.zs.add(b)
          const point = [a, b]
          if (insideX && insideZ && this.clear(point, point)) this.corners.push(point)
        }
      }
    }
  }

  clear(a, b) {
    return !this.boxes.some((box) => intersects(a, b, box))
  }

  // A click inside scenery lands at the closest free point. Include the
  // intersections of expanded edges so overlapping solids work as one piece.
  nearest(x, z, from, reachable) {
    x = clamp(x, this.edge)
    z = clamp(z, this.edge)
    const goal = [x, z]
    if (this.clear(goal, goal)) return goal
    let best,
      shortest = Infinity
    for (const a of [x, ...this.xs]) {
      for (const b of [z, ...this.zs]) {
        const point = [a, b]
        const d = distance(goal, point)
        if (d > shortest || !this.clear(point, point)) continue
        if (d === shortest && from && distance(from, best) < distance(from, point)) continue
        if (reachable && !reachable(point)) continue
        best = point
        shortest = d
      }
    }
    return best
  }

  // A* over mutually visible obstacle corners. A straight, open street
  // needs no intermediate grid points, and a narrow passage won't disappear
  // between grid samples. Return a stack with the destination at index zero.
  path(start, goal) {
    if (!goal) return []
    if (this.clear(start, goal)) return [goal]
    const nodes = [start, ...this.corners, goal].map((point) => ({
      point,
      cost: Infinity,
      estimate: distance(point, goal),
    }))
    nodes[0].cost = 0
    while (true) {
      let current,
        best = Infinity
      for (const node of nodes) {
        if (!node.visited && node.cost + node.estimate < best) {
          current = node
          best = node.cost + node.estimate
        }
      }
      if (!current) return []
      if (current.point === goal) {
        const path = []
        for (let node = current; node.parent; node = node.parent) path.push(node.point)
        return path
      }
      current.visited = true
      for (const next of nodes) {
        if (next.visited) continue
        const cost = current.cost + distance(current.point, next.point)
        if (cost >= next.cost || !this.clear(current.point, next.point)) continue
        next.cost = cost
        next.parent = current
      }
    }
  }
}

export class Walker {
  yaw = Math.PI / 4
  heading = this.yaw
  speed = 0
  stride = 0
  air = false
  vx = 0
  vz = 0
  vy = 0
  route = []

  constructor(room, blocks, start) {
    this.room = room
    this.floor = new Floor(room, blocks)
    const point = this.floor.nearest(...start)
    if (!point) throw new RangeError('No walkable space')
    this.x = point[0]
    this.z = point[1]
    this.y = this.groundAt(this.x, this.z)
  }

  groundAt(x, z) {
    if (this.room) return 0
    if (x <= landing || z <= landing) return 1.5
    if (z >= left && z <= right && x < foot) return (1.5 * (foot - x)) / (foot - landing)
    if (x >= left && x <= right && z < foot) return (1.5 * (foot - z)) / (foot - landing)
    return 0
  }

  get goal() {
    return this.route[0] ?? null
  }

  walkTo(x, z) {
    const start = [this.x, this.z]
    const goal = this.floor.nearest(x, z, start)
    this.route = this.floor.path(start, goal)
    // A solid may have two sides in disconnected areas. If a click on
    // the solid selected the inaccessible side, approach from our side.
    if (!this.route.length && !this.floor.clear([x, z], [x, z])) {
      const nearby = this.floor.nearest(x, z, start, (p) => this.floor.path(start, p).length > 0)
      this.route = this.floor.path(start, nearby)
    }
    return this.route.length > 0
  }

  face(x, z) {
    if (Math.hypot(x - this.x, z - this.z) > 0.0001) this.heading = Math.atan2(x - this.x, z - this.z)
  }

  stop() {
    this.route = []
    this.vx = this.vz = this.speed = 0
  }

  jump() {
    if (this.air) return false
    this.vy = 5.7
    this.air = true
    return true
  }

  follow(dt) {
    const [x, z] = this.route.at(-1)
    const d = Math.hypot(x - this.x, z - this.z)
    const cornerSpeed = this.route.length > 1 ? 2.6 : 0
    const desired = Math.min(run, Math.sqrt(cornerSpeed ** 2 + 2 * acceleration * d))
    const speed = approach(this.speed, desired, acceleration * dt)
    const length = ((this.speed + speed) * dt) / 2
    if (d < 0.00001 || length >= d) {
      this.x = x
      this.z = z
      if (this.route.length > 1) this.route.pop()
      else this.vx = this.vz = this.speed = 0
      return
    }
    this.face(x, z)
    this.vx = (speed * (x - this.x)) / d
    this.vz = (speed * (z - this.z)) / d
    this.speed = speed
    this.x += ((x - this.x) * length) / d
    this.z += ((z - this.z) * length) / d
  }

  steer(dt, dx, dz) {
    const oldX = this.vx,
      oldZ = this.vz
    const dvx = dx * run - oldX,
      dvz = dz * run - oldZ
    // Limit total acceleration so turning diagonally never exceeds run speed.
    const fraction = Math.min(1, (acceleration * dt) / Math.hypot(dvx, dvz))
    this.vx += dvx * fraction
    this.vz += dvz * fraction
    const a = [this.x, this.z]
    const x = clamp(this.x + ((oldX + this.vx) * dt) / 2, this.floor.edge)
    const z = clamp(this.z + ((oldZ + this.vz) * dt) / 2, this.floor.edge)
    if (this.floor.clear(a, [x, z])) {
      this.x = x
      this.z = z
    } else if (
      this.floor.clear(a, [x, this.z]) &&
      (Math.abs(this.vx) > Math.abs(this.vz) || !this.floor.clear(a, [this.x, z]))
    ) {
      this.x = x
    } else if (this.floor.clear(a, [this.x, z])) {
      this.z = z
    }
    if (this.x === a[0]) this.vx = 0
    if (this.z === a[1]) this.vz = 0
    this.speed = Math.hypot(this.vx, this.vz)
    if (this.speed > 0.01) this.face(this.x + this.vx, this.z + this.vz)
  }

  step(dt, dx = 0, dz = 0) {
    const magnitude = Math.hypot(dx, dz)
    if (magnitude > 0) this.route.length = 0
    const norm = Math.max(1, magnitude)
    let arrived = false
    // Fixed upper bound keeps braking, wall sliding and vertical motion
    // consistent on slow devices, even when one frame crosses a stair tread.
    while (dt > 1e-9) {
      const h = Math.min(dt, 1 / 120)
      dt -= h
      const { x, z } = this
      if (this.goal) this.follow(h)
      else if (magnitude || this.speed) this.steer(h, dx / norm, dz / norm)
      this.stride += Math.hypot(this.x - x, this.z - z)
      const turn = this.heading - this.yaw
      this.yaw += clamp(Math.atan2(Math.sin(turn), Math.cos(turn)), 11 * h)
      const ground = this.groundAt(this.x, this.z)
      if (this.air) {
        this.y += (this.vy - (gravity * h) / 2) * h
        this.vy -= gravity * h
        if (this.y <= ground) {
          this.air = false
          this.vy = 0
        }
      }
      if (!this.air) {
        this.y = ground
        if (this.goal && this.x === this.goal[0] && this.z === this.goal[1]) {
          this.stop()
          arrived = true
        }
      }
    }
    return arrived
  }
}
