// Both the baker and the compatibility renderer address the same atlas.
// 4 railway vehicles x 16 headings. Below them are 8 gallop phases and
// 8 banking views. The spare strip contains the five roof silhouettes.
export const rail = { count: 16, cell: 128, span: 4, mid: -0.78 }
export const air = { count: 8, cell: 384, span: 10, y: rail.cell * 4 }
export const mask = { x: air.cell * 4, y: air.y, w: rail.count * rail.cell - air.cell * 4 }

function roofs(atlas, plate, frame) {
  const canvas = document.createElement('canvas')
  canvas.width = plate.naturalWidth
  canvas.height = plate.naturalHeight
  const c = canvas.getContext('2d')
  c.drawImage(
    atlas,
    mask.x,
    mask.y,
    mask.w,
    Math.round((mask.w * frame.height) / frame.width),
    0,
    0,
    canvas.width,
    canvas.height,
  )
  c.globalCompositeOperation = 'source-in'
  c.drawImage(plate, 0, 0)
  return canvas
}

const { cos, sin, asin, round, PI, floor } = Math
const heading = (yaw) => Math.atan2((sin(yaw) + cos(yaw)) * Math.SQRT1_2, sin(yaw) - cos(yaw))
function railway(c, p, scale, map, atlas) {
  const cars = (map.carriages ??= map.hits.filter((o) => o.userData.action === 'train'))
  const sorted = cars
    .map(({ position: { x, z }, rotation }, i) => ({ i, x, z, yaw: rotation.y }))
    .sort((a, b) => a.x + a.z - b.x - b.z)
  const size = rail.span * scale
  for (const { i, x, z, yaw } of sorted) {
    if (map.perspective && (x < -11 || z < -11)) continue
    const [u, v] = p(x, 0, z)
    c.save()
    c.translate(u, v)
    c.fillStyle = '#1720464d'
    c.beginPath()
    c.ellipse(0, 0, scale * 1.23, scale * 0.57, heading(yaw), 0, 2 * PI)
    c.fill()
    const cell = round((yaw * rail.count) / (2 * PI))
    const turn = heading(yaw) - heading((cell * 2 * PI) / rail.count)
    c.translate(0, rail.mid * scale)
    c.rotate(0.55 * Math.atan2(sin(turn), cos(turn)))
    c.drawImage(
      atlas,
      ((cell + rail.count) % rail.count) * rail.cell,
      i * rail.cell,
      rail.cell,
      rail.cell,
      -size / 2,
      -size / 2,
      size,
      size,
    )
    c.restore()
  }
  const steam = (map.puffs ??= map.scene.children.find(isSteam))
  if (steam) {
    c.fillStyle = '#e5efffb0'
    const transforms = steam.instanceMatrix.array
    for (let i = 0; i < steam.count; i++) {
      const offset = 16 * i
      const [x, y] = p(...transforms.subarray(offset + 12, offset + 15))
      c.beginPath()
      c.arc(x, y, scale * transforms[offset], 0, 2 * PI)
      c.fill()
    }
  }
}

export function isSteam(o) {
  return o.isInstancedMesh && o.geometry.type === 'IcosahedronGeometry'
}

function sleigh(c, p, scale, node, atlas, t) {
  const { x, y, z } = node.position
  const pose = node.children[0].rotation
  // Reflect the side-on poses on the return flight. The residual rotation
  // bridges consecutive turn samples so the team banks continuously.
  const yaw = asin(sin(pose.y))
  const bank = round((yaw * 8) / PI)
  const i = bank === 0 ? floor((t * 6.9 * air.count) / (2 * PI)) % air.count : bank > 0 ? 7 + bank : 11 - bank
  const size = air.span * scale
  c.save()
  c.translate(...p(x, y, z))
  c.scale(cos(pose.y) < 0 ? -1 : 1, 1)
  const angle = (a) => Math.atan2(-sin(a) * Math.SQRT1_2, cos(a))
  c.rotate(-pose.z * 0.94 + angle(yaw) - angle((bank * PI) / 8))
  c.drawImage(
    atlas,
    (i % 4) * air.cell,
    air.y + floor(i / 4) * air.cell,
    air.cell,
    air.cell,
    -size / 2,
    -size / 2,
    size,
    size,
  )
  c.restore()
}

export function drawTransit(c, p, scale, map, atlas, frame, t) {
  if (!atlas.naturalWidth || !map.plate.naturalWidth) return
  railway(c, p, scale, map, atlas)
  if (!map.perspective && map.train.position.x + map.train.position.z < 10) {
    map.roofs ??= roofs(atlas, map.plate, frame)
    const [x, y] = p(0, 0, 0)
    c.drawImage(
      map.roofs,
      x - (frame.width * scale) / 2,
      y + (frame.mid - frame.height / 2) * scale,
      frame.width * scale,
      frame.height * scale,
    )
  }
  sleigh(c, p, scale, map.sleigh, atlas, t)
}
