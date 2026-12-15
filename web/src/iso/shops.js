import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { haloTexture, winterPane } from './interiorFabric.js'

const { PI, sin, cos } = Math
const TAU = 2 * PI
const wood = 0x824027,
  oak = 0xb86b39,
  cocoa = 0x472128,
  brass = 0xb36c2f,
  gold = 0xf9b948
const paper = 0xffedbc,
  milk = 0xfff7dd,
  pine = 0x106151,
  ruby = 0xcb2432,
  red = 0x99222e,
  teal = 0x17768a
const navy = 0x153858,
  ice = 0x71ccd4,
  caramel = 0xd77829,
  crust = 0xf8af4b

// The same footprints and approach points are used for the live models and
// the compatibility plates. The clerk is created by the visitor controller.
export function shopLayout(id) {
  const bakery = id === 'bakery'
  return {
    clerk: [0, -4.15],
    spots: [
      {
        id: bakery ? 'counter' : 'desk',
        name: bakery ? '圣诞商店' : '邮局柜台',
        at: [0, -2.05],
        height: 1.16,
        stand: [0, 0],
      },
      {
        id: bakery ? 'oven' : 'mailbox',
        name: bakery ? '烤姜饼' : '寄送明信片',
        at: [-7.4, -3.4],
        height: bakery ? 2.05 : 2.55,
        stand: [-5.2, -3.4],
      },
      {
        id: bakery ? 'sweets' : 'stamps',
        name: bakery ? '糖果罐' : '盖纪念邮戳',
        at: [5.9, -0.4],
        height: 1.49,
        stand: [5.4, 1.75],
      },
      { id: 'window', name: '返回小镇', at: [-8.4, 5.74], height: 2.21, stand: [-6.94, 5.74] },
    ],
    blocks: [
      [-9, -9, -8.18, 9],
      [-9, -9, 9, -8.23], // Wall trim and entrance.
      [-8.47, -8.65, -2.57, -6.84],
      [2.53, -8.65, 8.47, -6.88],
      [-8.64, -5.73, -6.06, -1.13],
      [-8.59, -0.88, -7.36, 3.01],
      [-3.96, -3.01, 3.96, -1.09],
      [-0.52, -4.68, 0.52, -3.6],
      [4.49, -1.82, 7.31, 1.02],
      [5.36, -6.73, 8.38, -3.46],
      [-4.61, 2.99, -1.75, 5.85],
    ],
  }
}

function locate(parent, o, x, y, z, angle = 0) {
  parent.add(o)
  o.position.set(x, y, z)
  o.rotation.y = angle
  return o
}

// In each interactive group, instances of the same shape share a draw call.
// No shared state across stores, since either room may be disposed first.
function workshop(scene) {
  const shapes = {
    box: new T.BoxGeometry(),
    soft: new RoundedBoxGeometry(1, 1, 1, 1, 0.085),
    oval: new T.SphereGeometry(1, 10, 6),
    round: new T.CylinderGeometry(1, 1, 1, 16),
    narrow: new T.CylinderGeometry(0.63, 1, 1, 14),
    cone: new T.CylinderGeometry(0.075, 1, 1, 16),
    wire: new T.CylinderGeometry(1, 1, 1, 7),
    lamp: new T.SphereGeometry(1, 10, 7),
  }
  const matte = new T.MeshStandardMaterial({ roughness: 0.756 })
  const unlit = new T.MeshBasicMaterial()
  const color = new T.Color()
  const glowMap = haloTexture()
  function light(x, y, z, c, power, reach) {
    const bulb = new T.PointLight(c, power, reach, 1.75)
    return locate(scene, bulb, x, y, z)
  }
  function part(x = 0, y = 0, z = 0, angle = 0, action) {
    const root = locate(scene, new T.Group(), x, y, z, angle)
    if (action) root.userData.action = action
    const sets = new Map()
    function place(shape, c, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0) {
      if (!sets.has(shape)) sets.set(shape, [])
      const q = rx.isQuaternion ? rx : new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz, 'YXZ'))
      const matrix = new T.Matrix4().compose(new T.Vector3(x, y, z), q, new T.Vector3(w, h, d))
      sets.get(shape).push([matrix, c])
    }
    const box = (...args) => place('box', ...args)
    const soft = (...args) => place('soft', ...args)
    const oval = (c, x, y, z, w, h = w, d = w, rz = 0) => place('oval', c, x, y, z, w, h, d, 0, 0, rz)
    const disk = (c, x, y, z, r, h, rx = 0) => place('round', c, x, y, z, r, h, r, rx)
    function rod(c, a, b, r) {
      const from = new T.Vector3(...a),
        to = new T.Vector3(...b)
      const axis = to.clone().sub(from),
        length = axis.length()
      const rot = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), axis.normalize())
      const mid = from.lerp(to, 0.5)
      place('wire', c, mid.x, mid.y, mid.z, r, length, r, rot)
    }
    function glow(x, y, z, size, tint, power) {
      const sprite = new T.Sprite(
        new T.SpriteMaterial({
          map: glowMap,
          color: tint,
          opacity: power,
          depthWrite: false,
          blending: T.AdditiveBlending,
        }),
      )
      locate(root, sprite, x, y, z)
      sprite.scale.setScalar(size)
      sprite.raycast = () => {}
      return sprite
    }
    function done(moving = false) {
      for (const [shape, list] of sets) {
        const emissive = shape === 'lamp'
        const mesh = new T.InstancedMesh(shapes[shape], emissive ? unlit : matte, list.length)
        list.forEach(([matrix, c], i) => {
          mesh.setMatrixAt(i, matrix)
          mesh.setColorAt(i, color.setHex(c))
        })
        mesh.castShadow = !moving && !emissive
        mesh.receiveShadow = !emissive
        root.add(mesh)
      }
      sets.clear()
      return root
    }
    return { root, place, box, soft, oval, disk, rod, glow, done }
  }
  return { part, light }
}

// Tile the patisserie with two shades of biscuit. The post office has
// staggered oak boards. Paint the ledges and contact shadows onto the floor.
function floorMap(bakery) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 1024
  const c = canvas.getContext('2d')
  c.translate(512, 512)
  c.scale(1024 / 18, 1024 / 18)
  c.fillStyle = bakery ? '#be8b63' : '#733925'
  c.fillRect(-9, -9, 18, 18)
  if (bakery) {
    c.save()
    c.rotate(PI / 4)
    for (let i = -12; i < 12; i++)
      for (let j = -12; j < 12; j++) {
        c.fillStyle = (i + j) % 2 ? '#d99d71' : '#f4cf98'
        c.fillRect(i * 1.13 + 0.018, j * 1.13 + 0.018, 1.094, 1.094)
        c.fillStyle = '#ae694b'
        c.fillRect(i * 1.13 - 0.087, j * 1.13 - 0.087, 0.174, 0.174)
      }
    c.restore()
  } else {
    for (let j = -14; j < 14; j++)
      for (let i = -3; i < 3; i++) {
        const x = i * 4.7 + (j % 3) * 1.55,
          y = j * 0.66
        c.fillStyle = ['#ca8041', '#a65f32', '#b97344', '#bf723d'][Math.abs(i * 3 + j * 5) % 4]
        c.fillRect(x, y, 4.678, 0.643)
        c.fillStyle = '#ecac7280'
        c.fillRect(x, y, 4.67, 0.026)
        c.fillStyle = '#5e2d1b48'
        c.fillRect(x + 0.46, y + 0.33, 2.56, 0.018)
      }
  }
  for (let j = 0; j < 4; j++) {
    c.rotate(PI / 2)
    for (const [y, width, tint] of [
      [8.32, 0.61, '#713621'],
      [8.48, 0.071, '#e4a561'],
      [8.04, 0.083, '#a25931'],
    ]) {
      c.fillStyle = tint
      c.fillRect(-9, y, 18, width)
    }
  }
  c.save()
  c.translate(0.34, 2.343)
  c.fillStyle = bakery ? '#962331' : '#113769'
  c.beginPath()
  c.roundRect(-1.92, -3.15, 3.84, 6.3, 0.32)
  c.fill()
  for (const d of [0.097, 0.31]) {
    c.strokeStyle = '#ffc771'
    c.lineWidth = 0.061
    c.strokeRect(-1.92 + d, -3.15 + d, 3.84 - 2 * d, 6.3 - 2 * d)
  }
  c.strokeStyle = '#efc9919c'
  for (let i = 0; i < 8; i++) {
    c.rotate(PI / 4)
    c.beginPath()
    c.moveTo(0, 0)
    c.lineTo(0, 1.27)
    for (const s of [-1, 1])
      for (const y of [0.49, 0.81]) {
        c.moveTo(0, y)
        c.lineTo(0.246 * s, y + 0.263)
      }
    c.stroke()
  }
  c.restore()
  c.save()
  for (let j = 0; j < 2; j++) {
    const shade = c.createLinearGradient(-9, 0, -5.23, 0)
    shade.addColorStop(0, '#270719d4')
    shade.addColorStop(0.5, '#27071944')
    shade.addColorStop(1, '#27071900')
    c.fillStyle = shade
    c.fillRect(-9, -9, 3.81, 18)
    c.rotate(PI / 2)
  }
  c.restore()
  for (const [x, z, w, d] of [
    [0, -2.05, 6.48, 1.862],
    [-7.43, -3.38, 2.5, 3.62],
    [6.66, -4.87, 2.54, 2.55],
    [-3.18, 4.42, 2.38, 2.34],
    [5.9, -0.4, 2.34, 2.34],
  ]) {
    c.save()
    c.translate(x, z)
    c.scale(w, d)
    const g = c.createRadialGradient(0, 0, 0.29, 0, 0, 1)
    g.addColorStop(0, '#34111cd3')
    g.addColorStop(0.41, '#38191f66')
    g.addColorStop(1, '#38191f00')
    c.fillStyle = g
    c.fillRect(-1, -1, 2, 2)
    c.restore()
  }
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  return map
}

function holly(p, x, y, z, k) {
  p.oval(pine, x - 0.168 * k, y + 0.085 * k, z, 0.226 * k, 0.099 * k, 0.104 * k, -0.431)
  p.oval(0x47a359, x + 0.168 * k, y + 0.085 * k, z, 0.226 * k, 0.099 * k, 0.104 * k, 0.431)
  for (let i = -1; i <= 1; i++)
    p.oval(ruby, x + i * 0.111 * k, y - 0.069 * Math.abs(i) * k, z + 0.09 * k, 0.091 * k)
}
function swag(p, x, y, z, w) {
  for (let i = 0; i <= 24; i++) {
    const u = i / 24
    const a = x + w * (u - 0.5),
      v = y - 0.373 * sin(u * PI)
    p.oval(i % 2 ? pine : 0x267a4f, a, v, z, w * 0.038, 0.148, 0.164, -0.215)
    if (i % 4 === 1) p.place('lamp', 0xffe58b, a, v - 0.067, z + 0.133, 0.082, 0.099, 0.082)
    if (i % 6 === 0) p.oval(ruby, a, v - 0.129, z + 0.141, 0.131)
  }
}
function storefront({ part, light }, bay, bakery) {
  const { root, box, soft, oval, done } = bay
  const trim = bakery ? red : navy
  const floor = new T.Mesh(new T.PlaneGeometry(18, 18), new T.MeshStandardMaterial({ map: floorMap(bakery) }))
  floor.receiveShadow = true
  floor.rotation.x = -PI / 2
  root.add(floor)
  for (const [c, w, h, y] of [
    [cocoa, 18.68, 0.35, -1],
    [gold, 18.93, 0.115, -0.782],
    [trim, 18.784, 0.429, -0.523],
    [brass, 18.96, 0.107, -0.252],
    [wood, 18.85, 0.22, -0.117],
  ])
    soft(c, 0, y, 0, w, h, w)
  for (const left of [true, false]) {
    const b = part(left ? -9 : 0, 0, left ? 0 : -9, left ? PI / 2 : 0)
    const wall = bakery ? 0xffc97c : 0x438996
    b.box(wall, 0, 2.814, -0.218, 18.68, 5.628, 0.465)
    for (let i = -16; i <= 16; i++) {
      b.box(bakery ? 0xf3b974 : 0x47808d, i * 0.546, 3.438, 0.026, 0.221, 3.87, 0.014)
      if (i % 2 === 0) {
        b.box(oak, i * 0.546, 0.861, 0.091, 1.086, 1.68, 0.167)
        b.soft(trim, i * 0.546, 0.812, 0.192, 0.924, 1.261, 0.062)
      }
    }
    for (const [y, c, w, h, d] of [
      [0.147, cocoa, 18.32, 0.294, 0.5],
      [1.52, brass, 18.55, 0.151, 0.564],
      [1.663, wood, 18.55, 0.104, 0.527],
      [5.271, gold, 18.49, 0.096, 0.505],
      [5.392, trim, 18.51, 0.176, 0.598],
      [5.606, wood, 18.72, 0.275, 0.773],
      [5.81, cocoa, 18.78, 0.144, 0.859],
      [5.88, gold, 18.638, 0.034, 0.119],
    ])
      b.box(c, 0, y, -0.018, w, h, d)
    for (const s of [-1, 1]) {
      b.soft(wood, s * 8.991, 2.873, -0.082, 0.748, 5.747, 0.711)
      b.box(brass, s * 8.991, 2.66, 0.257, 0.145, 5.315, 0.092)
    }
    b.done()
  }
  // Night-sky panes and two striped canopies.
  const glass = new T.MeshBasicMaterial({ map: winterPane() })
  for (const side of [true, false]) {
    const w = part(side ? -8.918 : 0, 0, side ? 1.063 : -8.918, side ? PI / 2 : 0)
    locate(w.root, new T.Mesh(new T.PlaneGeometry(3.287, 3.728), glass), 0, 3.11, 0.093)
    for (const s of [-1, 1]) {
      w.soft(wood, s * 1.719, 3.103, 0.181, 0.246, 3.867, 0.351)
      w.box(paper, s * 0.533, 3.151, 0.163, 0.097, 3.681, 0.107)
      w.box(paper, 0, 3.151 + s * 0.593, 0.176, 3.34, 0.118, 0.137)
    }
    w.soft(oak, 0, 1.349, 0.301, 3.886, 0.245, 0.755)
    for (let i = -5; i <= 5; i++) {
      const color = i % 2 ? trim : paper
      w.box(color, i * 0.373, 4.96, 0.524, 0.375, 0.187, 1.17, 0.465)
      w.soft(color, i * 0.373, 4.565, 1.024, 0.378, 0.392, 0.165)
      w.oval(color, i * 0.373, 4.411, 1.024, 0.187, 0.17, 0.083)
    }
    w.glow(0, 3.338, 0.611, 4.313, 0x91c6ff, 0.273)
    w.done()
  }
  for (let i = -1; i <= 1; i++) {
    const x = i * 1.039
    soft(wood, -8.21, 0.681, 1.083 + x, 1.083, 1.269, 0.993)
    soft(trim, -7.65, 0.723, 1.083 + x, 0.067, 0.948, 0.873)
    oval(gold, -7.578, 1.011, 1.083 + x, 0.058)
    const color = i === 0 ? ruby : pine
    bay.place('narrow', color, -8.211, 1.616, 1.083 + x, 0.284, 0.446, 0.284, PI)
    for (let k = -1; k <= 1; k++) oval(pine, -8.207, 1.956, 1.083 + x + k * 0.169, 0.221, 0.28, 0.175)
    for (const k of [-1, 1]) oval(i === 0 ? milk : ruby, -8.052, 2.139, 1.081 + x + 0.106 * k, 0.097)
    oval(crust, -8.074, 2.263, 1.081 + x, 0.067)
  }
  soft(oak, -8.201, 1.311, 1.076, 1.319, 0.12, 3.245)
  const mat = bakery ? red : teal
  soft(mat, -7.035, 0.02, 5.735, 2.672, 0.039, 3.57)
  for (const s of [-1, 1]) {
    box(gold, -7.035, 0.046, 5.735 + s * 1.572, 2.39, 0.012, 0.061)
    box(gold, -7.035 + s * 1.177, 0.046, 5.735, 0.061, 0.012, 3.22)
  }
  done()
  const door = part(-8.93, 0, 5.74, PI / 2, 'window')
  door.soft(cocoa, 0, 2.31, 0.191, 3.69, 4.62, 0.36)
  door.soft(trim, 0, 2.18, 0.381, 3.145, 4.347, 0.151)
  for (const s of [-1, 1]) {
    door.soft(bakery ? ruby : teal, s * 0.678, 0.941, 0.494, 1.137, 1.449, 0.097)
    door.soft(bakery ? ruby : teal, s * 0.678, 2.967, 0.494, 1.137, 2.266, 0.097)
  }
  door.box(brass, 0, 4.506, 0.33, 3.915, 0.194, 0.544)
  door.oval(gold, -1.091, 1.669, 0.682, 0.179)
  for (let i = 0; i < 20; i++) {
    const a = tau(i, 20),
      x = 0.656 * cos(a),
      y = 3.031 + 0.656 * sin(a)
    door.oval(i % 2 ? 0x177750 : pine, x, y, 0.606, 0.215)
    if (i % 4 === 0) door.oval(gold, x, y, 0.792, 0.095)
  }
  holly(door, 0, 3.719, 0.87, 1.347)
  door.done()
  for (const side of [-1, 1]) {
    const rail = part(0, 0, 0, side < 0 ? PI / 2 : 0)
    rail.box(brass, 0, 0.002, 9.225, 17.893, 0.031, 0.072)
    for (let k = -8; k <= 8; k++) rail.oval(gold, k, -0.523, 9.394, 0.049)
    rail.done()
  }
  for (const z of [3.772, 7.856]) {
    const lantern = part(-8.576, 3.232, z, PI / 2)
    lantern.disk(brass, 0, 0, 0, 0.225, 0.794)
    lantern.place('lamp', 0xffeda3, 0, 0.012, 0.064, 0.242, 0.341, 0.274)
    lantern.place('cone', oak, 0, 0.533, 0, 0.37, 0.393, 0.37)
    lantern.glow(0, 0.067, 0.335, 2.339, 0xffb02b, 0.846)
    lantern.done()
  }
  light(-6.98, 3.293, 5.64, 0xffb546, 12, 7)
  light(0.682, 3.471, -7.51, 0x7cbdff, 10, 7)
}
function tau(i, count) {
  return (TAU * i) / count
}

function parcel(p, x, y, z, w, h, d, c, knot) {
  p.soft(c, x, y + h * 0.5, z, w, h, d)
  p.box(knot, x, y + h * 0.498, z, w * 1.015, h + 0.023, d * 0.105)
  p.box(knot, x, y + h * 0.508, z, w * 0.099, h + 0.033, d * 1.013)
  for (const s of [-1, 1])
    p.oval(knot, x + s * w * 0.14, y + h + w * 0.077, z, 0.162 * w, 0.076 * w, 0.09 * d, s * 0.44)
}
function letter(p, x, y, z, w, horizontal = false) {
  // Fold lines and an embossed wax seal.
  if (horizontal) {
    p.box(paper, x, y, z, w, 0.037, w * 0.67)
    for (const s of [-1, 1])
      p.rod(brass, [x, y + 0.027, z + 0.082 * w], [x + s * 0.48 * w, y + 0.027, z - 0.28 * w], 0.016)
    p.disk(ruby, x, y + 0.048, z + 0.078 * w, w * 0.096, 0.042)
  } else {
    p.soft(paper, x, y, z, w, w * 0.67, 0.07)
    for (const s of [-1, 1])
      p.rod(brass, [x, y - 0.082 * w, z + 0.054], [x + s * 0.48 * w, y + 0.28 * w, z + 0.054], 0.016)
    p.disk(ruby, x, y - 0.078 * w, z + 0.066, w * 0.096, 0.042, PI / 2)
  }
}
function loaf(p, x, y, z, s) {
  p.oval(caramel, x, y + 0.216 * s, z, 0.496 * s, 0.286 * s, 0.341 * s)
  for (let i = -1; i <= 1; i++)
    p.oval(crust, x + i * 0.188 * s, y + 0.331 * s, z + 0.036 * s, 0.139 * s, 0.178 * s, 0.289 * s, -0.25)
}
function pie(p, x, y, z, r, flavor = 0) {
  const cream = flavor === 1 ? 0xffaea6 : milk
  p.disk(cocoa, x, y + 0.187 * r, z, r, 0.356 * r)
  p.disk(cream, x, y + 0.373 * r, z, r * 1.01, 0.148 * r)
  p.disk(flavor === 2 ? cocoa : caramel, x, y + 0.573 * r, z, r, 0.291 * r)
  p.disk(cream, x, y + 0.749 * r, z, r * 1.032, 0.182 * r)
  for (let j = 0; j < 12; j++) {
    const a = tau(j, 12)
    p.oval(
      cream,
      x + r * 0.907 * sin(a),
      y + 0.711 * r,
      z + r * 0.907 * cos(a),
      0.158 * r,
      (j % 2 ? 0.276 : 0.189) * r,
      0.158 * r,
    )
    if (j % 2 === 1) {
      const dx = x + r * 0.68 * sin(a),
        dz = z + r * 0.68 * cos(a)
      p.oval(flavor === 2 ? navy : ruby, dx, y + 0.979 * r, dz, 0.177 * r, 0.215 * r, 0.17 * r)
      p.oval(pine, dx, y + 1.175 * r, dz, 0.117 * r, 0.04 * r, 0.105 * r)
    }
  }
}
function cookie(p, x, y, z, r) {
  const dough = 0xc47031
  p.disk(dough, x, y, z, r, 0.19 * r, PI / 2)
  for (let i = 0; i < 16; i++) {
    const a = tau(i, 16)
    p.oval(
      paper,
      x + 0.852 * r * sin(a),
      y + 0.852 * r * cos(a),
      z + 0.087 * r,
      0.112 * r,
      0.112 * r,
      0.081 * r,
    )
  }
  for (const s of [-1, 1]) {
    p.oval(cocoa, x + s * r * 0.317, y + 0.131 * r, z + 0.106 * r, 0.073 * r, 0.102 * r, 0.077 * r)
    p.oval(0xfb876f, x + s * r * 0.432, y - 0.095 * r, z + 0.114 * r, 0.135 * r, 0.07 * r, 0.054 * r)
  }
  for (let i = -3; i <= 3; i++)
    p.oval(milk, x + r * 0.087 * i, y + r * (0.013 * i * i - 0.329), z + 0.124 * r, r * 0.062)
  holly(p, x, y + 0.637 * r, z + 0.152 * r, r * 0.827)
}
function clock({ part }, x, y, z) {
  const b = part(x, y, z, 0, 'desk')
  b.disk(wood, 0, 0, 0, 1.016, 0.266, PI / 2)
  b.disk(gold, 0, 0, 0.144, 0.939, 0.12, PI / 2)
  b.disk(paper, 0, 0, 0.212, 0.845, 0.06, PI / 2)
  for (let i = 0; i < 12; i++) {
    const a = tau(i, 12)
    b.box(navy, 0.721 * sin(a), 0.721 * cos(a), 0.26, 0.057, i % 3 ? 0.132 : 0.203, 0.04, 0, 0, -a)
  }
  b.rod(cocoa, [0, 0, 0.292], [-0.308, 0.172, 0.292], 0.061)
  b.rod(cocoa, [0, 0, 0.308], [0.266, 0.468, 0.308], 0.046)
  b.oval(ruby, 0, 0, 0.361, 0.093)
  b.done()
  const hand = part(x, y, z + 0.333, 0, 'desk')
  hand.rod(ruby, [0, -0.085, 0], [0, 0.645, 0], 0.019)
  const needle = hand.done(true)
  return (t) => {
    needle.rotation.z = (-TAU * Math.floor(t)) / 60
  }
}
function shelves(env, bakery) {
  const accent = bakery ? red : navy
  for (const s of [-1, 1]) {
    const p = env.part(s * 5.435, 0, -7.878)
    p.box(cocoa, 0, 2.163, -0.211, 5.35, 4.37, 0.915)
    for (const side of [-1, 1]) p.soft(wood, side * 2.576, 2.172, 0.034, 0.251, 4.287, 1.507)
    p.box(oak, 0, 0.588, 0.206, 4.926, 1.117, 1.093)
    for (let i = -1; i <= 1; i++) {
      p.soft(accent, i * 1.593, 0.567, 0.755, 1.519, 0.887, 0.133)
      p.oval(gold, i * 1.593, 0.716, 0.869, 0.09)
    }
    for (const y of [1.147, 2.204, 3.261, 4.314]) {
      p.box(wood, 0, y, 0.106, 5.546, 0.196, 1.593)
      p.box(brass, 0, y, 0.917, 5.483, 0.087, 0.04)
    }
    if (bakery) {
      for (let j = 0; j < 3; j++) {
        const y = 1.256 + j * 1.056
        for (let i = -2; i <= 2; i++) {
          const x = i * 0.949
          if ((j === 2 && s === 1) || (j === 0 && s === -1)) {
            p.disk(i % 2 ? teal : ruby, x, y + 0.297, 0.586, 0.312, 0.552)
            p.disk(gold, x, y + 0.596, 0.586, 0.326, 0.125)
            p.box(paper, x, y + 0.288, 0.893, 0.362, 0.22, 0.041)
          } else if ((j === 1 && s === 1) || j === 2) {
            loaf(p, x, y, 0.667, 0.889)
            p.box(oak, x, y + 0.109, 0.941, 0.918, 0.189, 0.114)
          } else pie(p, x, y, 0.519, 0.414, (i + 3) % 3)
        }
      }
    } else {
      for (let j = 0; j < 3; j++)
        for (let i = -2; i <= 2; i++) {
          const x = i * 0.961,
            y = 1.256 + j * 1.056
          if (s === 1 && j === 2) {
            parcel(
              p,
              x,
              y,
              0.496,
              0.888,
              0.656 + 0.146 * cos(i * 2),
              0.793,
              i % 2 ? oak : 0xd59c61,
              ivoryTwine,
            )
          } else if ((i + 2 * j) % 4 === 1) {
            letter(p, x, y + 0.368, 0.596, 0.801)
          } else {
            p.soft(i % 2 ? navy : 0x285470, x, y + 0.416, 0.548, 0.898, 0.81, 0.649)
            p.box(brass, x, y + 0.469, 0.886, 0.471, 0.245, 0.054)
            p.box(paper, x, y + 0.469, 0.923, 0.368, 0.136, 0.021)
            p.oval(gold, x, y + 0.254, 0.922, 0.085)
          }
        }
    }
    swag(p, 0, 4.435, 0.891, 5.223)
    p.done()
    env.light(s * 5.523, 4.315, -6.123, 0xffc06b, 8, 4.9)
  }
  if (bakery) {
    const p = env.part(0, 4.331, -7.461)
    cookie(p, 0, 0, 0, 0.861)
    p.done()
    return () => {}
  }
  return clock(env, 0, 4.313, -7.446)
}
const ivoryTwine = 0xffdaa0

function sideTable(env, x, z, angle, action, c) {
  const p = env.part(x, 0, z, angle, action)
  p.disk(cocoa, 0, 0.129, 0, 1.217, 0.224)
  p.disk(c, 0, 0.696, 0, 1.17, 1.1)
  p.disk(brass, 0, 1.187, 0, 1.294, 0.129)
  p.disk(wood, 0, 1.321, 0, 1.367, 0.166)
  p.disk(oak, 0, 1.423, 0, 1.312, 0.073)
  for (let i = 0; i < 16; i++) {
    const a = tau(i, 16)
    p.box(brass, 1.171 * sin(a), 0.687, 1.171 * cos(a), 0.064, 0.972, 0.052, 0, a)
  }
  return p
}

function counter(env, bakery) {
  const p = env.part(0, 0, -2.05, 0, bakery ? 'counter' : 'desk')
  const accent = bakery ? red : navy
  p.soft(wood, 0, 0.558, 0, 7.416, 1.084, 1.608)
  p.soft(cocoa, 0, 0.153, 0, 7.592, 0.274, 1.715)
  p.soft(brass, 0, 1.101, 0, 7.628, 0.184, 1.788)
  p.soft(oak, 0, 1.203, 0, 7.863, 0.179, 1.862)
  for (let i = -2; i <= 2; i++) {
    p.soft(accent, i * 1.423, 0.656, 0.822, 1.298, 0.72, 0.103)
    p.box(brass, i * 1.423, 0.656, 0.89, 0.271, 0.271, 0.046, 0, 0, PI / 4)
  }
  p.disk(gold, 0, 1.363, 0.359, 0.297, 0.094)
  p.oval(brass, 0, 1.463, 0.359, 0.226, 0.165, 0.226)
  p.oval(gold, 0, 1.664, 0.359, 0.069)
  for (const s of [-1, 1]) {
    const x = s * 2.448
    if (bakery) {
      p.soft(cocoa, x, 1.363, 0, 2.405, 0.138, 1.51)
      p.box(paper, x, 1.441, 0, 2.35, 0.029, 1.42)
      if (s === 1) {
        for (const k of [-1, 1]) pie(p, x + k * 0.555, 1.461, 0, 0.501, k === 1 ? 2 : 1)
      } else {
        for (const k of [-1, 1]) for (const side of [-1, 1]) loaf(p, x + side * 0.562, 1.461, k * 0.32, 0.909)
      }
      for (const side of [-1, 1])
        for (const z of [-0.694, 0.694]) p.disk(brass, x + side * 1.168, 1.929, z, 0.032, 0.987)
      const glass = new T.Mesh(
        new T.BoxGeometry(2.39, 0.975, 1.391),
        new T.MeshPhongMaterial({
          transparent: true,
          opacity: 0.109,
          color: 0x94dcff,
          shininess: 89,
          specular: 0xffffff,
          depthWrite: false,
        }),
      )
      locate(p.root, glass, x, 1.921, 0)
      p.box(gold, x, 2.406, 0.679, 2.399, 0.046, 0.063)
      p.box(gold, x, 2.406, -0.679, 2.399, 0.042, 0.063)
      for (const side of [-1, 1]) p.box(gold, x + side * 1.168, 2.406, 0, 0.049, 0.042, 1.363)
    } else if (s === 1) {
      p.soft(cocoa, x, 1.382, 0, 1.929, 0.153, 1.017)
      p.disk(brass, x, 2.087, 0, 0.086, 1.38)
      p.oval(gold, x, 2.858, 0, 0.122)
      p.rod(gold, [x - 0.835, 2.649, 0], [x + 0.835, 2.649, 0], 0.062)
      for (const side of [-1, 1]) {
        const u = x + 0.787 * side
        for (const d of [-0.36, 0.36]) p.rod(brass, [u, 2.632, 0], [u, 1.811, d], 0.026)
        p.place('narrow', gold, u, 1.758, 0, 0.451, 0.14, 0.451, PI)
      }
      parcel(p, x + 0.763, 1.855, 0, 0.553, 0.427, 0.531, oak, paper)
    } else {
      for (let i = 0; i < 5; i++) letter(p, x + 0.51, 1.342 + 0.076 * i, 0.061, 0.933, true)
      p.disk(brass, x - 0.465, 1.387, 0, 0.351, 0.109)
      p.disk(gold, x - 0.465, 1.904, 0, 0.047, 0.994)
      p.soft(pine, x - 0.465, 2.39, 0, 1.124, 0.471, 0.611)
      p.place('lamp', 0xffe39a, x - 0.465, 2.216, 0, 0.505, 0.136, 0.269)
      p.glow(x - 0.465, 2.185, 0.346, 1.874, 0xffc352, 0.638)
    }
  }
  p.done()
}

function centerpiece(env, bakery) {
  const x = -3.18,
    z = 4.42
  if (bakery) {
    const p = sideTable(env, x, z, 0.29, 'counter', teal)
    p.disk(milk, 0, 1.518, 0, 1.099, 0.113)
    pie(p, 0, 1.591, 0, 0.931, 0)
    pie(p, 0, 2.423, 0, 0.589, 1)
    cookie(p, 0, 3.346, 0, 0.417)
    p.done()
  } else {
    const p = env.part(x, 0, z, -0.42, 'desk')
    for (let i = 0; i < 3; i++)
      parcel(
        p,
        -0.352,
        0.751 * i,
        -0.326,
        1.687,
        0.751,
        1.313,
        [0xd28647, 0xebba76, 0xba744a][i],
        i % 2 ? pine : ruby,
      )
    parcel(p, 0.589, 0, 0.619, 1.341, 0.691, 0.975, red, gold)
    letter(p, -0.661, 1.893, 0.36, 0.711)
    p.done()
  }
  const tree = env.part(6.839, 0, -5.096)
  tree.disk(wood, 0, 0.721, 0, 0.263, 1.368)
  tree.place('narrow', red, 0, 0.352, 0, 0.647, 0.66, 0.647, PI)
  for (let j = 0; j < 3; j++) {
    const r = 1.337 - 0.261 * j,
      y = 0.859 + j * 0.983
    tree.place('cone', j % 2 ? 0x23845c : pine, 0, y + 1.008, 0, r, 2.016, r)
    for (let i = 0; i < 14; i++) {
      const a = tau(i, 14) + j * 0.389
      tree.oval(i % 2 ? gold : ruby, r * 0.857 * sin(a), y + 0.309, r * 0.857 * cos(a), 0.12)
    }
  }
  tree.oval(gold, 0, 4.86, 0, 0.284)
  tree.glow(0, 4.936, 0.22, 1.984, 0xffb84b, 0.83)
  tree.done()
}
function oven(env) {
  const b = env.part(-7.597, 0, -3.4, PI / 2, 'oven')
  b.soft(cocoa, 0, 1.618, 0, 4.275, 3.192, 2.191)
  for (let j = 0; j < 8; j++) {
    for (let i = -2; i <= 2; i++) {
      const x = 0.834 * i
      b.soft((i + j) % 2 ? 0xb94b28 : 0xc65b30, x, 0.235 + j * 0.402, 0.171, 0.801, 0.376, 1.93)
    }
  }
  b.soft(cocoa, 0, 4.343, -0.319, 3.312, 2.74, 1.869)
  for (let j = 0; j < 6; j++) {
    for (let i = -2; i <= 2; i++)
      b.soft((i + j) % 2 ? 0xb94b28 : 0xc65b30, i * 0.639, 3.504 + j * 0.396, 0.609, 0.606, 0.351, 0.169)
  }
  b.soft(brass, 0, 5.647, -0.277, 3.599, 0.286, 2.028)
  b.soft(oak, 0, 5.865, -0.277, 3.716, 0.153, 2.116)
  b.soft(wood, 0, 3.318, 0.093, 4.488, 0.237, 2.43)
  b.soft(cocoa, 0, 1.324, 1.14, 2.997, 1.447, 0.133)
  b.disk(cocoa, 0, 1.914, 1.141, 1.491, 0.14, PI / 2)
  b.soft(brass, 0, 0.813, 1.196, 3.798, 0.196, 0.604)
  for (let i = 0; i <= 12; i++) {
    const a = (PI * i) / 12
    b.soft(paper, 1.591 * cos(a), 1.69 + 1.349 * sin(a), 1.261, 0.394, 0.363, 0.278, 0, 0, a)
  }
  for (const s of [-1, 1])
    for (let j = 0; j < 2; j++) b.soft(paper, 1.598 * s, 1.082 + j * 0.309, 1.261, 0.393, 0.279, 0.273)
  b.disk(brass, 0, 4.532, 0.768, 0.802, 0.158, PI / 2)
  cookie(b, 0, 4.532, 0.916, 0.724)
  b.rod(cocoa, [-1.26, 0.931, 1.382], [1.238, 0.931, 1.382], 0.132)
  b.glow(0, 1.658, 1.635, 5.27, 0xff7c1b, 0.79)
  for (let i = 0; i < 4; i++) loaf(b, -1.371 + 0.932 * i, 3.425, 0.547, 0.934)
  b.done()
  const light = env.light(-5.21, 1.672, -3.4, 0xff9b39, 8, 6)
  const flames = []
  for (let j = 0; j < 6; j++) {
    const x = (j - 2.5) * 0.384
    const f = env.part(-6.268, 0.942, -3.4 - x, PI / 2, 'oven')
    f.place('lamp', 0xff7927, 0, 0.472, 0, 0.293, 0.547, 0.167, 0, 0, 0.194)
    f.place('lamp', 0xffdd55, 0, 0.316, 0.177, 0.196, 0.348, 0.127, 0, 0, -0.195)
    flames.push(f.done(true))
  }
  return (t) => {
    light.intensity = 10.26 + 1.632 * sin(7.4 * t)
    flames.forEach((f, i) => {
      f.scale.y = 1.169 + 0.239 * sin(t * 7.71 + i * 1.36) + 0.157 * sin(t * 11.636 + i * 0.786)
      f.rotation.x = 0.136 * cos(i + 5 * t)
    })
  }
}

function mailbox(env) {
  const p = env.part(-7.4, 0, -3.4, PI / 2, 'mailbox')
  p.soft(cocoa, 0, 3.866, -1.314, 4.022, 2.332, 0.248)
  p.soft(teal, 0, 3.866, -1.156, 3.742, 2.096, 0.108)
  for (let i = -1; i <= 1; i++) letter(p, i * 1.104, 3.921, -1.023, 0.917)
  swag(p, 0, 5.126, -0.978, 4.164)
  for (const [c, r, h, y] of [
    [cocoa, 1.036, 0.311, 0.163],
    [navy, 0.956, 0.586, 0.456],
    [gold, 0.937, 0.114, 0.741],
    [ruby, 0.882, 2.206, 1.821],
    [gold, 0.928, 0.117, 2.973],
    [red, 1.037, 0.22, 3.123],
  ])
    p.disk(c, 0, y, 0, r, h)
  p.oval(ruby, 0, 3.21, 0, 1.02, 0.479, 1.02)
  p.oval(gold, 0, 3.723, 0, 0.162)
  p.soft(gold, 0, 2.471, 0.832, 1.337, 0.448, 0.159)
  p.box(cocoa, 0, 2.486, 0.925, 1.097, 0.18, 0.094)
  letter(p, 0, 1.648, 0.883, 0.953)
  p.done()
  env.light(-5.861, 3.21, -2.469, 0xffb457, 9.26, 5.36)
  const f = env.part(-6.238, 2.35, -3.4, PI / 2, 'mailbox')
  letter(f, 0, 0, 0, 0.89, true)
  const flying = f.done(true)
  return (t) => {
    flying.position.x = -6.131 + 0.216 * sin(2.17 * t)
    flying.position.y = 2.379 + 0.104 * sin(2.17 * t - 0.6)
    flying.rotation.z = 0.112 * sin(2.17 * t)
    flying.rotation.x = 0.21 + 0.096 * sin(2.17 * t)
  }
}
function sweets(env) {
  const p = sideTable(env, 5.9, -0.4, 0.647, 'sweets', red)
  const sugar = [ruby, ice, crust, 0xf16ba0, milk]
  const crystal = new T.MeshPhongMaterial({
    color: 0xceedff,
    opacity: 0.172,
    transparent: true,
    depthWrite: false,
    shininess: 65,
  })
  for (const i of [-1, 0, 1]) {
    const x = i * 0.727,
      z = i === 0 ? -0.353 : 0.224,
      r = i === 0 ? 0.493 : 0.391,
      h = i === 0 ? 1.614 : 1.19
    p.disk(gold, x, 1.521, z, r, 0.084)
    const jar = new T.Mesh(new T.CylinderGeometry(r, r, h, 16), crystal)
    locate(p.root, jar, x, 1.51 + h / 2, z)
    for (let j = 0; j < 23; j++) {
      const a = j * 2.4,
        limit = r * 0.656
      p.oval(
        sugar[(j + 1 + i) % 5],
        x + limit * cos(a),
        1.692 + (h - 0.325) * (j / 23),
        z + limit * sin(a),
        r * 0.34,
        0.13,
        r * 0.319,
      )
    }
    p.disk(red, x, 1.509 + h, z, r * 1.068, 0.136)
    p.oval(gold, x, 1.69 + h, z, 0.126)
  }
  p.done()
  const lolli = env.part(6.084, 3.586, -0.708, 0.647, 'sweets')
  lolli.rod(paper, [0, 0, 0], [0, -0.59, 0], 0.055)
  lolli.disk(milk, 0, 0, 0, 0.443, 0.101, PI / 2)
  for (let j = 0; j < 19; j++) {
    const r = j * 0.019,
      a = j * 0.511
    lolli.oval(ruby, r * cos(a), r * sin(a), 0.065, 0.075)
  }
  const spin = lolli.done(true)
  return (t) => {
    spin.rotation.z = 0.127 * sin(1.894 * t)
  }
}
function stamps(env) {
  const p = sideTable(env, 5.9, -0.4, 0.571, 'stamps', navy)
  p.soft(pine, 0, 1.476, 0, 1.913, 0.064, 1.66)
  letter(p, 0, 1.548, 0.306, 1.32, true)
  p.box(cocoa, 0.508, 1.565, -0.459, 0.7, 0.131, 0.527)
  p.box(ruby, 0.508, 1.645, -0.459, 0.591, 0.058, 0.417)
  p.disk(teal, -0.825, 1.689, -0.25, 0.226, 0.432)
  for (let j = -1; j <= 1; j++) {
    const x = -0.816 + 0.231 * j
    p.rod(gold, [-0.825, 1.827, -0.25], [x, 2.753, -0.25], 0.034)
    p.oval(j === 0 ? milk : ice, x, 2.61, -0.25, 0.112, 0.426, 0.079, -j * 0.343)
  }
  p.done()
  const q = env.part(6.194, 1.611, -0.321, 0.571, 'stamps')
  q.disk(ruby, 0, 0.063, 0, 0.427, 0.117)
  q.disk(brass, 0, 0.217, 0, 0.456, 0.192)
  q.place('narrow', gold, 0, 0.441, 0, 0.283, 0.311, 0.283)
  q.disk(wood, 0, 0.71, 0, 0.166, 0.42)
  q.oval(ruby, 0, 1.046, 0, 0.342, 0.377, 0.342)
  q.oval(gold, 0, 1.414, 0, 0.124)
  const stamp = q.done(true)
  return (t) => {
    stamp.position.y = 1.611 + 0.174 * Math.max(0, sin(2 * t)) ** 2
  }
}

export function makeShop(scene, id) {
  const bakery = id === 'bakery'
  const env = workshop(scene)
  const key = new T.DirectionalLight(0xffe3bf, 1.964)
  locate(scene, key, -3.819, 14.266, 11.618)
  key.castShadow = true
  key.shadow.mapSize.set(1536, 1536)
  key.shadow.bias = -0.0003
  key.shadow.normalBias = 0.026
  Object.assign(key.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 0.1, far: 39 })
  key.shadow.camera.updateProjectionMatrix()
  locate(scene, new T.DirectionalLight(0x88caff, 0.667), -6, 7, -9)
  scene.add(new T.HemisphereLight(0xffefd8, 0xbc9cae, 1.264))
  storefront(env, env.part(), bakery)
  counter(env, bakery)
  centerpiece(env, bakery)
  const animations = [
    shelves(env, bakery),
    bakery ? oven(env) : mailbox(env),
    bakery ? sweets(env) : stamps(env),
  ]
  return {
    ...shopLayout(id),
    update({ t }) {
      for (const animate of animations) animate(t)
    },
  }
}
