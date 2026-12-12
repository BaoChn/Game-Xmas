import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

const { sin, cos, exp, PI } = Math
const v = (x, y, z) => new T.Vector3(x, y, z)
const wool = 0xf51929
const coal = 0x271b23

// Tileable relief for the snow grains, felt nap and chevron knit.
function relief(knit) {
  const size = 128
  const bytes = new Uint8Array(size * size * 4)
  let seed = 5507
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      seed = (seed * 16807) % 2147483647
      const strand = sin((PI * (j + Math.abs((i % 16) - 8) * 1.2)) / 8)
      const n = seed / 2147483647
      const value = Math.floor(knit ? 177 + 55 * strand + n * 20 : 100 + 155 * n)
      bytes.set([value, value, value, 255], (j * size + i) * 4)
    }
  }
  const tex = new T.DataTexture(bytes, size, size)
  tex.wrapS = tex.wrapT = T.RepeatWrapping
  tex.generateMipmaps = true
  tex.magFilter = T.LinearFilter
  tex.minFilter = T.LinearMipmapLinearFilter
  tex.needsUpdate = true
  return tex
}

// Batch every rigid component of a joint by finish, not by color.
function sculpt(parent, material) {
  const parts = []
  function add(shape, color, tint) {
    const pos = shape.getAttribute('position')
    const base = new T.Color(color)
    const rgb = new Float32Array(pos.count * 3)
    for (let i = 0; i < pos.count; i++) {
      const c = tint ? tint(base.clone(), pos.getX(i), pos.getY(i), pos.getZ(i)) : base
      c.toArray(rgb, i * 3)
    }
    shape.setAttribute('color', new T.BufferAttribute(rgb, 3))
    parts.push(shape)
    return shape
  }
  function bead(color, x, y, z, r, ry = r, rz = r) {
    add(new T.SphereGeometry(1, 10, 7).scale(r, ry, rz).translate(x, y, z), color)
  }
  function rod(color, a, b, r, tip) {
    const q = new T.Quaternion().setFromUnitVectors(v(0, 1, 0), b.clone().sub(a).normalize())
    const mid = a.clone().lerp(b, 0.5)
    add(
      new T.CylinderGeometry(tip, r, a.distanceTo(b), 8).applyQuaternion(q).translate(mid.x, mid.y, mid.z),
      color,
    )
  }
  function finish() {
    const mesh = new T.Mesh(mergeGeometries(parts), material)
    parent.add(mesh)
    parts.forEach((p) => p.dispose())
  }
  return { add, bead, rod, finish }
}

function snowball(batch, y, r, ry, layer) {
  const geo = new T.SphereGeometry(1, 40, 26)
  const { position, uv } = geo.attributes
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i),
      h = position.getY(i),
      z = position.getZ(i)
    const lump =
      1 + 0.012 * sin(8 * x + 5 * h) * sin(6 * z + 7 * h) + 0.005 * sin(x * 17 + 9 * z) * sin(14 * h)
    position.setXYZ(i, x * r * lump, Math.max(layer === 0 ? 0 : -100, h * ry * lump + y), z * r * lump)
    uv.setXY(i, uv.getX(i) * 6, uv.getY(i) * 3)
  }
  geo.computeVertexNormals()
  // Soft contact darkening below the scarf, hat brim and upper snowballs.
  batch.add(geo, 0xeef6ff, (c, x, h, z) => {
    const near = (v, w) => exp((-v * v) / (w * w))
    if (layer === 0) c.multiplyScalar(1 - 0.42 * near(h, 13) - 0.48 * near(h - 81, 15))
    if (layer === 1) c.multiplyScalar(1 - 0.59 * near(h - 116, 10) - 0.42 * near(h - 80, 8))
    if (layer === 2) {
      c.multiplyScalar(1 - 0.62 * near(h - 32, 15) - 0.42 * near(h + 32, 11))
      if (z > 18) c.lerp(new T.Color(0xff9e8e), 0.64 * near(Math.abs(x) - 24, 9) * near(h + 6, 6))
    }
    if (layer !== 2 && z > 26) c.multiplyScalar(1 - 0.45 * near(x + 26, 15) * near(h - 83, 40))
    return c
  })
}

function face(head, felt, polished) {
  const details = sculpt(head, polished)
  for (const x of [-14, 14]) {
    details.bead(coal, x, 5, 39, 4.2, 4.7, 3.8)
    details.bead(0xfff7d7, x - 1, 6.6, 42.2, 1.05)
  }
  for (let i = -3; i <= 3; i++) {
    const x = i * 5.15,
      h = -15 + 0.67 * i * i
    details.bead(coal, x, h, 42.4 * Math.sqrt(1 - (x * x) / 43 ** 2 - (h * h) / 39 ** 2), 1.75, 1.8, 1.6)
  }
  const points = [
    [0.02, 0],
    [5.8, 0.3],
    [6.2, 3],
    [5.7, 7],
    [5.0, 8],
    [5.3, 9],
    [4.0, 17],
    [3.6, 18],
    [3.75, 19],
    [2.1, 28],
    [0.8, 34],
    [0, 34.5],
  ]
  const carrot = new T.LatheGeometry(
    points.map(([r, h]) => new T.Vector2(r, h)),
    16,
  )
  details.add(carrot.rotateX(1.55).rotateY(0.28).translate(0, -2, 39), 0xff7718, (c, x, y, z) =>
    c.multiplyScalar(0.92 + 0.08 * cos(1.35 * z)),
  )
  details.finish()

  const hat = new T.Group()
  head.add(hat)
  hat.position.y = 28
  hat.rotation.z = 0.123
  const cap = sculpt(hat, felt)
  const profile = [
    [0, -2],
    [46, -2],
    [49, -1],
    [49, 1],
    [46, 2.4],
    [34, 2.4],
    [32, 4],
    [34, 40],
    [33, 42],
    [32, 43],
    [0, 43],
  ]
  cap.add(
    new T.LatheGeometry(
      profile.map(([r, y]) => new T.Vector2(r, y)),
      48,
    ),
    0x242237,
  )
  cap.add(new T.CylinderGeometry(33.3, 32.9, 10, 48).translate(0, 9, 0), 0xc11f36)
  cap.finish()
}

function scarf(parent, knit) {
  const batch = sculpt(parent, knit)
  // A softly folded collar with a rounded cross section.
  const profile = [
    [29, 118],
    [44, 114],
    [49, 117],
    [49, 123],
    [46, 130],
    [45, 136],
    [43, 139],
    [36, 141],
    [23, 139],
    [29, 118],
  ]
  const collar = new T.LatheGeometry(
    profile.map(([r, y]) => new T.Vector2(r, y)),
    48,
  )
  const { position, uv } = collar.attributes
  for (let i = 0; i < position.count; i++) {
    const a = uv.getX(i) * 2 * PI
    position.setY(i, position.getY(i) + sin(a) * 1.9 + cos(2 * a) * 0.7)
    uv.setXY(i, uv.getX(i) * 12, uv.getY(i) * 2)
  }
  collar.computeVertexNormals()
  batch.add(collar, wool)
  function tail(x, extent, swing, offset) {
    const shape = new T.CylinderGeometry(1, 1, 1, 20, 21, true)
    const { position, uv } = shape.attributes
    function point(t, u, v) {
      const h = 129 - extent * t
      const xx = x + swing * t + u * 10
      // Smooth the drape where the wool bridges the two snowballs.
      const torso = 54 ** 2 - ((h - 98) * 1.12) ** 2
      const belly = 71 ** 2 - ((h - 36) * 1.23) ** 2
      const radius2 = (torso + belly + Math.hypot(torso - belly, 570)) / 2
      const z = Math.sqrt(radius2 - (xx - u * 3) ** 2)
      return new T.Vector3(xx, h + u * 2, z + offset + 4 * v + sin(PI * t * 2) * 1.3)
    }
    for (let i = 0; i < position.count; i++) {
      const p = point(0.5 - position.getY(i), position.getX(i), position.getZ(i))
      position.setXYZ(i, p.x, p.y, p.z)
      uv.setXY(i, uv.getX(i) * 2, uv.getY(i) * 3)
    }
    shape.computeVertexNormals()
    batch.add(shape, wool, (c, x, h) => c.multiplyScalar(h < 129 - extent + 7 ? 0.6 : 1))
    batch.add(
      new T.SphereGeometry(1, 12, 5)
        .scale(10, 1.75, 4)
        .rotateZ(0.2)
        .translate(...point(1, 0, 0).toArray()),
      0x951626,
    )
    for (let i = -4; i <= 4; i++) {
      const p = point(1, i * 0.21, 0)
      batch.rod(wool, p, v(p.x - 1, p.y - 7 + sin(i * 3), p.z + 3), 1.14, 0.78)
    }
  }
  tail(-22, 59, -16, 7)
  tail(-22, 77, 2, 10)
  batch.add(new T.SphereGeometry(1, 20, 14).scale(13, 12, 11).translate(-22, 126, 43), wool)
  batch.finish()
}

function twig(parent, material, side) {
  const joint = new T.Group()
  parent.add(joint)
  joint.position.set(side * 40, 102, 2)
  const arm = sculpt(joint, material)
  function stem(a, b, r, s) {
    const to = ([x, y, z]) => v(x * side, y, z)
    const p = to(b)
    arm.rod(0x653420, to(a), p, r, s)
    arm.bead(0x4e271b, p.x, p.y, p.z, s)
  }
  stem([0, 0, 0], [26, 11, -3], 4.3, 3.4)
  stem([26, 11, -3], [44, 29, 1], 3.6, 2.6)
  stem([44, 29, 1], [62, 40, 3], 2.9, 1.6)
  stem([44, 29, 1], [48, 47, -3], 2.1, 1.35)
  stem([40, 25, 1], [58, 26, 6], 2.2, 1.4)
  stem([25, 11, -3], [30, 24, -4], 1.9, 1.1)
  arm.finish()
  return joint
}

export function makeSnowman() {
  const object = new T.Group(),
    head = new T.Group()
  object.userData.action = 'man'
  object.add(head)
  head.position.y = 165
  const grain = relief(false),
    stitches = relief(true)
  const snow = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.86,
    bumpMap: grain,
    bumpScale: 0.34,
  })
  const felt = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.95,
    bumpMap: grain,
    bumpScale: 0.22,
  })
  const polished = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.36 })
  const knit = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.93,
    map: stitches,
    bumpMap: stitches,
    bumpScale: 0.33,
  })
  const body = sculpt(object, snow)
  snowball(body, 36, 71, 58, 0)
  snowball(body, 98, 54, 48, 1)
  body.finish()
  const buttons = sculpt(object, polished)
  for (const [y, z] of [
    [106, 53.5],
    [84, 51.5],
    [58, 66],
  ])
    buttons.bead(coal, 5, y, z, 4.6, 4.6, 3)
  buttons.finish()
  const skull = sculpt(head, snow)
  snowball(skull, 0, 43, 39, 2)
  skull.finish()
  face(head, felt, polished)
  scarf(object, knit)
  const waving = twig(object, felt, 1)
  twig(object, felt, -1)
  return {
    object,
    update(game) {
      const phase = 3 - (game.greeting || 0)
      const pulse = sin((PI * phase) / 3)
      head.rotation.z = 0.03 + 0.14 * pulse
      head.rotation.x = 0.04 + pulse * 0.12 * sin(phase * 5)
      head.rotation.y = 0.12 * pulse * sin(phase * 3)
      waving.rotation.z = pulse * (0.37 + 0.31 * sin(phase * 11))
    },
  }
}
