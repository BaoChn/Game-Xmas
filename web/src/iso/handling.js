// Project the pointer to the pavement below the grab point. Actors may be
// carried over obstacles, but only the walkable part of the map accepts a drop.
export function lift(tour, id, x, y) {
  if (tour.dancing || tour.walker.air) return
  const person = tour.map.people.find((p) => p.spot.id === id)
  if (!person && id !== 'hero') return
  const obj = (person?.actor ?? tour.map.hero).object
  const w = tour.walker
  const [px, py] = tour.project(obj.position.x, obj.position.y, obj.position.z)
  tour.close()
  if (tour.game.chat) tour.game.closeChat()
  const pos = person || w
  tour.held = { person, dx: px - x, dy: py - y, x: pos.x, z: pos.z, valid: true }
  tour.game.root.style.cursor = 'grabbing'
  tour.game.audio.play('pickup')
}

export function carry(tour, x, y) {
  const h = tour.held
  const [u, v] = tour.norm(x + h.dx, y + h.dy)
  tour.ray.setFromCamera({ x: u * 2, y: -v * 2 }, tour.camera)
  const g = tour.ground()
  h.valid = false
  if (!Array.isArray(g)) return
  const w = tour.walker
  const point = w.floor.nearest(...g)
  if (!point || Math.hypot(point[0] - g[0], point[1] - g[1]) > 1.65) return
  const obstacles = h.person ? [w, ...tour.map.people] : tour.map.people
  h.valid = !obstacles.some((a) => a !== h.person && Math.hypot(a.x - point[0], a.z - point[1]) < 1)
  ;[h.x, h.z] = point
}

export function drop(tour, commit) {
  const h = tour.held
  if (!h) return
  const { x, z, person } = h
  const w = tour.walker
  const actor = person || w
  if (commit && h.valid && w.floor.path([w.x, w.z], [x, z]).length) {
    actor.x = x
    actor.z = z
    if (person) {
      person.pin = [x, z]
      person.spot.at = [x, z]
      delete person.spot.stand
    } else {
      w.y = w.groundAt(x, z)
      tour.follow = true
    }
    tour.game.audio.play('tap')
  } else if (commit) {
    tour.game.ui({ message: '这里站不下，请放在空地上。' })
  }
  tour.game.root.style.cursor = 'default'
  tour.held = null
}

export function heldHeight(actor, grabbed, dt) {
  // A short gravity-driven landing after releasing the figure.
  if (grabbed) {
    actor.float = Math.min(1, (actor.float || 0) + dt * 6)
    actor.fall = 0
  } else if (actor.float) {
    actor.fall = (actor.fall || 0) + dt * 18
    actor.float = Math.max(0, actor.float - dt * actor.fall)
  }
  return actor.float || 0
}
