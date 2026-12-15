// The figures have wider heads than their footprints in the walking mesh.
const spacing = 0.94
const tolerance = 0.00001
const goldenAngle = Math.PI * (3 - Math.sqrt(5))
const arcStep = Math.PI / 24
const { abs, sin, cos, hypot, min, max } = Math

function inside(floor, x, z) {
  return abs(x) <= floor.edge && abs(z) <= floor.edge
}

function follow(floor, peer, fraction) {
  let start = [peer.x, peer.z]
  if (!inside(floor, ...start) || !floor.clear(start, start)) start = floor.nearest(...start)
  const [x, z] = start
  let target = [peer.baseX, peer.baseZ]
  // A shove can leave someone on the far side of a corner. Use the same
  // reachable corners as the hero, without modifying the hero's route.
  if (!inside(floor, ...target) || !floor.clear(start, target)) {
    target = floor.path(start, floor.nearest(...target, start)).at(-1) || start
  }
  const dx = target[0] - x,
    dz = target[1] - z
  const distance = hypot(dx, dz)
  // Integrate a damped return with a minimum speed of 1.3 units per second.
  // This still tracks an unobstructed patrol exactly, even at 120 Hz.
  const t = distance ? min(1, fraction * (1 + 0.26 / distance)) : 0
  const tx = x + t * dx,
    tz = z + t * dz
  return { start, tx, tz, x: tx, z: tz }
}

// Validate the entire displacement from the last displayed pose, so two
// individually legal corrections cannot cut through a corner in one frame.
function allowed(floor, a, x, z) {
  return inside(floor, x, z) && floor.clear(a.start, [x, z])
}

function move(a, x, z) {
  a.x = x
  a.z = z
  return true
}

// Refine the first free angle so sustained pressure remains still at a wall,
// instead of switching back and forth between two sampled directions.
function project(floor, a, b, nx, nz, angle) {
  const heading = Math.atan2(nz, nx)
  let free = heading + angle
  let x = b.x + spacing * cos(free),
    z = b.z + spacing * sin(free)
  if (!allowed(floor, a, x, z)) return false
  if (angle) {
    let blocked = free - Math.sign(angle) * arcStep
    for (let j = 0; j < 15; j++) {
      const test = (free + blocked) / 2
      const u = b.x + spacing * cos(test),
        v = b.z + spacing * sin(test)
      if (allowed(floor, a, u, v)) {
        free = test
        x = u
        z = v
      } else blocked = test
    }
  }
  return move(a, x, z)
}

function separate(floor, a, b, seed, fixed) {
  const dx = a.x - b.x,
    dz = a.z - b.z
  if (dx * dx + dz * dz >= (spacing - tolerance) ** 2) return false
  const d = hypot(dx, dz)
  // Give coincident drops stable, different escape directions.
  const angle = seed * goldenAngle
  let nx = d > tolerance ? dx / d : cos(angle)
  let nz = d > tolerance ? dz / d : sin(angle)

  if (!fixed) {
    const half = (spacing - d) / 2
    const ax = a.x + nx * half,
      az = a.z + nz * half
    const bx = b.x - nx * half,
      bz = b.z - nz * half
    if (allowed(floor, a, ax, az) && allowed(floor, b, bx, bz)) {
      move(b, bx, bz)
      return move(a, ax, az)
    }
  } else if (b.vx * nx + b.vz * nz > 0.1) {
    // Step to one side when approached head-on and keep that passing side.
    const side = b.vx * nz - b.vz * nx
    const turn = min(0.5, spacing - d) * (side < 0 ? -1 : 1)
    const c = cos(turn),
      s = sin(turn)
    const u = nx * c - nz * s
    nz = nx * s + nz * c
    nx = u
  }

  // If pinned to a wall, try the other person first. At a railing or a
  // corner, search along the contact circle for the nearest open tangent.
  for (let i = 0; i < 48; i++) {
    const turn = Math.ceil(i / 2) * (i % 2 ? 1 : -1) * arcStep
    if (project(floor, a, b, nx, nz, turn)) return true
    if (!fixed && project(floor, b, a, -nx, -nz, turn)) return true
  }
  return false
}

// When a tightly packed group is pinned between the player and a wall,
// a pair of projections can cancel each other. Move only the trapped
// figure to the closest free gap reachable in a straight line.
function release(walker, points) {
  const occupied = [walker, ...points]
  for (const a of points) {
    const open = (x, z, gap) => occupied.every((b) => a === b || (x - b.x) ** 2 + (z - b.z) ** 2 >= gap * gap)
    if (open(a.x, a.z, spacing - 0.01)) continue
    search: for (let j = 1; j <= 24; j++) {
      for (let k = 0; k < 32; k++) {
        const x = a.x + 0.1 * j * cos((k * Math.PI) / 16),
          z = a.z + 0.1 * j * sin((k * Math.PI) / 16)
        if (open(x, z, spacing) && allowed(walker.floor, a, x, z)) {
          move(a, x, z)
          break search
        }
      }
    }
  }
}

export function separateCrowd(walker, peers, dt) {
  if (!peers.length) return
  const { floor } = walker
  const fraction = -Math.expm1(-5 * max(0, dt))
  const points = peers.map((peer) => follow(floor, peer, fraction))

  for (let i = 0; i < points.length; i++) separate(floor, points[i], walker, i + 1, true)

  // Resolve chains of contacts. The player is kinematic and always has
  // priority, including in the final pass. Most frames stop after one pass.
  for (let passes = 16; passes > 0; passes--) {
    let changed = false
    for (let i = 0; i < points.length; i++) {
      for (let j = 0; j < i; j++) {
        if (separate(floor, points[i], points[j], i * 11 + j, false)) changed = true
      }
    }
    for (let i = 0; i < points.length; i++) {
      if (separate(floor, points[i], walker, i + 1, true)) changed = true
    }
    if (!changed) break
    if (passes === 1) release(walker, points)
  }

  const decay = Math.exp(-9 * max(0, dt))
  points.forEach(({ start, tx, tz, x, z }, i) => {
    const peer = peers[i]
    const dx = x - tx,
      dz = z - tz
    const d = hypot(dx, dz)
    // Actual displacement lets the lean settle on sustained contact.
    const travel = d ? max(0, ((x - start[0]) * dx + (z - start[1]) * dz) / d) : 0
    const strength = min(1, travel / max(0.015, dt * 4.5))
    const oldX = (peer.pushX || 0) * decay,
      oldZ = (peer.pushZ || 0) * decay
    const impact = strength > hypot(oldX, oldZ)
    peer.pushX = impact ? (dx * strength) / d : oldX
    peer.pushZ = impact ? (dz * strength) / d : oldZ
    peer.x = x
    peer.z = z
  })
}
