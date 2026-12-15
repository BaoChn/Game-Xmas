import { drawTreeMagic } from './treeMagic'
import { drawTransit } from './transit'
import { Color, Matrix4, Vector3 } from 'three'
import { art } from '../art'
import { spriteBoxes } from '../data'
import { drawLittleSnow } from '../snowFallback'
import { drawHouseCat } from '../visit'
import { drawAvatar } from './avatar2d'

function image(source) {
  const img = new Image()
  img.src = source
  return img
}

function oval(c, x, y, rx, ry, fill) {
  c.beginPath()
  c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2)
  c.fillStyle = fill
  c.fill()
}

function glow(c, x, y, r, color) {
  const g = c.createRadialGradient(x, y, 0, x, y, r)
  g.addColorStop(0, color)
  g.addColorStop(1, 'transparent')
  oval(c, x, y, r, r, g)
}

// The actor uses pixel units for the minimum outline width even in a zoomed view.
function figure(c, p, scale, walker, x, y, z, look, motion) {
  const [sx, sy] = p(x, motion.performer ? 1.32 : walker.groundAt(x, z), z)
  const radius = scale * (motion.air ? 0.38 : 0.55)
  c.save()
  c.translate(sx, sy)
  c.scale(1, 0.53)
  if (!(motion.seated > 0.25)) glow(c, 0, 0, radius * 1.46, '#1c102b9c')
  c.restore()
  drawAvatar(c, ...p(x, y, z), scale * (motion.performer ? 2.05 : motion.hero ? 1.86 : 1.68), look, motion)
}

function town(c, p, scale, { game, map, walker, spots }) {
  map.transit ??= image(art.transit)
  drawTransit(c, p, scale, map, map.transit, map.frame, game.t)
  // These bulbs are on in the plate. Darken only the switched-off panes.
  for (const {
    id,
    at: [x, z],
  } of spots) {
    if (game.lamps?.[id] !== false) continue
    const [u, v] = p(x, walker.groundAt(x, z) + 2.26, z)
    c.save()
    c.translate(u, v)
    c.scale(scale, scale)
    glow(c, 0, 0, 0.82, '#071633a0')
    c.fillStyle = '#283954'
    c.beginPath()
    c.moveTo(-0.35, -0.34)
    c.quadraticCurveTo(0, 0.03, 0.35, -0.34)
    c.lineTo(0.27, 0.16)
    c.quadraticCurveTo(0, 0.51, -0.27, 0.16)
    c.closePath()
    c.fill()
    c.fillStyle = '#836548'
    c.fillRect(-0.02, -0.15, 0.04, 0.45)
    c.restore()
  }
  if (game.snowy)
    drawLittleSnow(
      c,
      ...p(1.5, 0, 8.3),
      scale * 0.688,
      game.t,
      game.snowy,
      undefined,
      Math.min(1, game.wave / 1.2),
    )
  if (game.magic > 0) drawTreeMagic(c, p, scale, game)
  if (game.magic > 0 && game.treeFx === 'lights')
    glow(c, ...p(0, 7.8, 0), scale * (1.4 + 0.53 * Math.sin(game.t * 5)), '#fff3a5da')
}

// Project the frame's actual corners, so replacing its photo or moving the
// camera uses the same plane as the raycaster and the WebGL scene.
function picture(c, p, frame, photo) {
  const mesh = frame.children.find((o) => o.geometry?.isPlaneGeometry || o.geometry?.type === 'PlaneGeometry')
  if (!mesh || !photo.naturalWidth) return
  const { width, height } = mesh.geometry.parameters
  function corner(x, y) {
    const pos = new Vector3(x * width, y * height, 0).applyMatrix4(mesh.matrixWorld)
    return p(pos.x, pos.y, pos.z)
  }
  const [x, y] = corner(-0.5, 0.5)
  const [a, b] = corner(0.5, 0.5)
  const [u, v] = corner(-0.5, -0.5)
  c.save()
  c.transform(a - x, b - y, u - x, v - y, x, y)
  c.drawImage(photo, 0, 0, 1, 1)
  c.restore()
}

function lodge(c, p, scale, { game, map }) {
  const { t, cat } = game
  const nodes = (map.fixtures ??= Object.fromEntries(map.hits.map((o) => [o.userData.action, o])))
  if (game.photo !== map.pictureSource) {
    map.pictureSource = game.photo
    map.photo = game.photo && image(game.photo)
  }
  if (map.photo && nodes.frame) picture(c, p, nodes.frame, map.photo)
  if (game.lit && nodes.flame) {
    for (let i = -1; i <= 1; i++) {
      const pos = new Vector3(i * 0.339, i ? 1.446 : 1.619, 0).applyMatrix4(nodes.flame.matrixWorld)
      const [x, y] = p(pos.x, pos.y, pos.z)
      glow(c, x, y, 0.76 * scale, '#ffad49a6')
      oval(c, x, y, 0.069 * scale, (0.16 + 0.025 * Math.sin(t * 10 + i)) * scale, '#fff9bd')
    }
  }
  if (game.gift) {
    map.gifts ??= image(art.items)
    const [x, y] = p(-5.82, 0.58 + Math.max(0, 1 - game.gift.age * 1.7) * 1.25, -3.64)
    glow(c, x, y, 1.2 * scale, '#ffdc52c4')
    if (map.gifts.naturalWidth)
      c.drawImage(map.gifts, ...spriteBoxes[0], x - 0.7 * scale, y - 0.7 * scale, scale * 1.4, scale * 1.4)
  }
  const balls = nodes.tree?.getObjectByProperty('isInstancedMesh', true)
  if (balls?.count) {
    const matrix = new Matrix4(),
      pos = new Vector3(),
      color = new Color()
    for (let i = 0; i < balls.count; i++) {
      balls.getMatrixAt(i, matrix)
      balls.getColorAt(i, color)
      pos.setFromMatrixPosition(matrix).applyMatrix4(balls.matrixWorld)
      const [x, y] = p(pos.x, pos.y, pos.z)
      oval(c, x, y, scale * 0.17, scale * 0.17, color.getStyle())
      oval(c, x - 0.05 * scale, y - 0.07 * scale, scale * 0.048, scale * 0.048, '#fff6ca')
    }
  }
  const toy = map.pet
  if (toy && cat) {
    const pos = new Vector3().setFromMatrixPosition(toy.matrixWorld)
    const [x, y] = p(pos.x, pos.y, pos.z)
    const size = scale * toy.scale.x * 0.89
    const projected = [x, y - size * (0.53 - (cat.pose.sleep || 0) * 0.27), size]
    drawHouseCat(c, { t, cat: { pose: cat.pose, breed: cat.breed, projected } })
  }
}

export function paintDiorama(canvas, tour) {
  const { map, walker: w, view, game } = tour
  const {
    span,
    center: [cx, cy],
    frame,
  } = view
  map.scene.updateMatrixWorld()
  const c = canvas.getContext('2d')
  const sx = canvas.width / span[0],
    sy = canvas.height / span[1]
  const ox = canvas.width * 0.5 - sx * cx,
    oy = canvas.height * 0.5 - sy * cy
  function project(x, y, z) {
    const v = tour.vector.set(x, y, z).project(view.camera)
    return [((v.x + 1) * canvas.width) / 2, ((1 - v.y) * canvas.height) / 2]
  }
  c.save()
  c.drawImage(map.sky, 0, 0, canvas.width, canvas.height)
  const { width, height, mid } = frame
  map.frame = frame
  map.perspective = view.camera.isPerspectiveCamera
  const plate = (map.plate ??= image(art[map.id === 'snow' ? 'town' : map.id === 'room' ? 'lodge' : map.id]))
  if (plate.naturalWidth)
    c.drawImage(plate, ox - width * sx * 0.5, oy + (mid - height * 0.5) * sy, width * sx, height * sy)
  if (map.id === 'room') lodge(c, project, sy, tour)
  else if (!map.room) town(c, project, sy, tour)
  else if (map.id === 'arch' && (tour.melody || tour.dancing)) {
    for (let i = 0; i < 9; i++) {
      const u = game.t * 1.8 + (i * 2 * Math.PI) / 9
      glow(
        c,
        ...project(-2.42 + 2.7 * Math.cos(u), 1.38, -2.42 - 2.7 * Math.cos(u)),
        sy * 1.2,
        i % 2 ? '#ffd760bb' : '#70e9ffd9',
      )
    }
  }
  if (map.target.visible) {
    const { position, scale } = map.target
    const [x, y] = project(position.x, position.y, position.z)
    const r = 0.44 * scale.x * sy
    c.beginPath()
    c.ellipse(x, y, r, r * Math.SQRT1_2, 0, 0, Math.PI * 2)
    c.lineWidth = Math.max(1.5, 0.088 * sy)
    c.strokeStyle = tour.held && !tour.held.valid ? '#ef3e32' : '#ffb42a'
    c.stroke()
  }
  const actors = map.people.map(({ actor, spot, state }) => ({ actor, look: spot.look, state }))
  if (tour.dancing) actors.push(...map.cast)
  actors.push({
    actor: map.hero,
    look: tour.look,
    state: { ...map.motion, hero: true, yaw: map.hero.object.rotation.y },
  })
  for (const { actor, look, state } of actors.sort(
    (a, b) =>
      b.actor.object.position.distanceToSquared(view.camera.position) -
      a.actor.object.position.distanceToSquared(view.camera.position),
  )) {
    const { x, y, z } = actor.object.position
    const scale = view.camera.isPerspectiveCamera
      ? (sy * (map.room ? 34 : 54)) / actor.object.position.distanceTo(view.camera.position)
      : sy
    figure(c, project, scale, w, x, y, z, look, {
      ...state,
      performer: map.cast?.some((p) => p.actor === actor),
      lean:
        -actor.object.rotation.z * Math.cos(view.heading) - actor.object.rotation.x * Math.sin(view.heading),
      yaw: state.yaw + Math.PI / 4 - view.heading,
    })
  }
  c.restore()
}
