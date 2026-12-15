import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import {
  altitude,
  depth,
  viewHeight,
  colors,
  parcels,
  coachSlot,
  townColors,
  snow,
  honey,
  cherry,
  navy,
  district,
  paint,
  rink,
  landscape,
  random,
  light,
} from './trainArt'
const { sin, cos, PI } = Math
const sides = [-1, 1],
  burgundy = '#981733',
  pine = '#05695d',
  lit = '#ffe682'

// Per-model vertex colours keep every coach down to one draw call. All of the
// stationary houses, trees, fences and lamps share two more.
function kit() {
  const cube = new T.BoxGeometry(),
    ball = new T.SphereGeometry(1, 10, 6),
    bead = new T.SphereGeometry(1, 7, 4)
  const shapes = new Map()
  const matte = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.68 })
  const light = new T.MeshBasicMaterial({ vertexColors: true })
  const pt = new T.Vector3(),
    normal = new T.Matrix3(),
    m = new T.Matrix4(),
    col = new T.Color()
  const scale = new T.Vector3(),
    q = new T.Quaternion(),
    e = new T.Euler()
  const piles = [[], []]
  let origin = new T.Matrix4()
  function shape(key, make) {
    if (!shapes.has(key)) shapes.set(key, make())
    return shapes.get(key)
  }
  function draw(g, c, x, y, z, w = 1, h = 1, d = 1, rx = 0, ry = 0, rz = 0) {
    const a = piles[c === lit ? 1 : 0]
    const { position: p, normal: n } = g.attributes
    const start = a[0]?.length / 3 || 0
    if (!a.length) a.push([], [], [], [])
    m.compose(pt.set(x, y, z), q.setFromEuler(e.set(rx, ry, rz, 'YXZ')), scale.set(w, h, d)).premultiply(
      origin,
    )
    normal.getNormalMatrix(m)
    col.set(c)
    for (let i = 0; i < p.count; i++) {
      pt.fromBufferAttribute(p, i).applyMatrix4(m)
      a[0].push(pt.x, pt.y, pt.z)
      pt.fromBufferAttribute(n, i).applyNormalMatrix(normal)
      a[1].push(pt.x, pt.y, pt.z)
      a[2].push(col.r, col.g, col.b)
      if (!g.index) a[3].push(start + i)
    }
    if (g.index) for (const i of g.index.array) a[3].push(start + i)
  }
  return {
    place(x, y, z, yaw, s, fn, rx = 0) {
      const prev = origin
      origin = origin
        .clone()
        .multiply(m.compose(pt.set(x, y, z), q.setFromEuler(e.set(rx, yaw, 0, 'YXZ')), scale.setScalar(s)))
      fn()
      origin = prev
    },
    box(c, x, y, z, w, h, d, r = 0, rz = 0) {
      if (!r) draw(cube, c, x, y, z, w, h, d, 0, 0, rz)
      else
        draw(
          shape([w, h, d, r].join(), () => new RoundedBoxGeometry(w, h, d, 1, r)),
          c,
          x,
          y,
          z,
          1,
          1,
          1,
          0,
          0,
          rz,
        )
    },
    orb(c, x, y, z, w, h = w, d = w) {
      draw(w < 0.2 ? bead : ball, c, x, y, z, w, h, d)
    },
    drum(c, x, y, z, r, h, axis = 'y', t = 1, n = 12) {
      draw(
        shape(t + '/' + n, () => new T.CylinderGeometry(t, 1, 1, n)),
        c,
        x,
        y,
        z,
        r,
        h,
        r,
        axis === 'z' ? PI / 2 : 0,
        0,
        axis === 'x' ? PI / 2 : 0,
      )
    },
    finish() {
      const group = new T.Group()
      piles.forEach((a, i) => {
        if (!a.length) return
        const g = new T.BufferGeometry()
        ;['position', 'normal', 'color'].forEach((k, j) =>
          g.setAttribute(k, new T.Float32BufferAttribute(a[j], 3)),
        )
        g.setIndex(a[3])
        group.add(new T.Mesh(g, i ? light : matte))
        a.length = 0
      })
      return group
    },
  }
}

function sheet(canvas, w, h = w, overlay = false) {
  const tex = new T.CanvasTexture(canvas)
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = 2
  const mesh = new T.Mesh(
    new T.PlaneGeometry(w, h),
    new T.MeshBasicMaterial({ map: tex, transparent: overlay, depthWrite: !overlay }),
  )
  mesh.rotation.x = -PI / 2
  return mesh
}

function town(b, n) {
  const list = district(n)
  const village = new T.Group(),
    edge = n * 0.5
  const ground = sheet(landscape(list), 42)
  ground.position.y = -0.31
  village.add(ground, sheet(rink(n), n))
  b.box(navy, 0, -0.18, 0, n + 0.86, 0.29, n + 0.86, 0.11)
  b.box(honey, 0, -0.089, 0, n + 0.79, 0.08, n + 0.79, 0.035)
  b.box('#543443', 0, -0.033, 0, n + 0.68, 0.052, n + 0.68, 0.023)
  const { box, orb, drum } = b
  for (let k = 0; k < 4; k++) {
    b.place(0, 0, 0, (k * PI) / 2, 1, () => {
      box('#992136', 0, 0.015, edge + 0.169, n + 0.356, 0.135, 0.29)
      box('#ffb953', 0, 0.071, edge + 0.12, n + 0.211, 0.038, 0.067)
      for (let j = 0; j < n; j++) {
        const x = j + 0.5 - edge
        box(j % 2 ? cherry : snow, x, 0.079, edge + 0.239, 0.997, 0.088, 0.168)
        if (j % 2) continue
        box('#522737', x, 0.112, edge + 0.264, 0.176, 0.285, 0.192)
        box(honey, x, 0.236, edge + 0.264, 0.207, 0.053, 0.218)
        orb(lit, x, 0.319, edge + 0.264, 0.089)
      }
      const x = edge + 0.178
      drum(navy, x, 0.119, x, 0.244, 0.34)
      drum(honey, x, 0.257, x, 0.235, 0.1)
      orb(lit, x, 0.46, x, 0.195)
      drum(cherry, x, 0.666, x, 0.271, 0.174, 'y', 0.27, 8)
      orb(snow, x, 0.756, x, 0.104, 0.071, 0.104)
    })
  }
  for (const { kind, x, z, scale: s, far, color, yaw } of list) {
    if (kind === 'fir') {
      if (!far) drum('#453243', x, -0.084, z, 0.086 * s, 0.45 * s)
      for (let j = far ? 1 : 0; j < 3; j++) {
        const r = (0.509 - j * 0.091) * s,
          y = (0.177 + j * 0.389) * s
        drum(far ? '#164368' : '#075365', x, y, z, r, s * 0.75, 'y', 0.08, 8)
        drum(far ? '#6492bc' : '#d6f2ff', x, y + 0.13 * s, z, r * 0.9, s * 0.71, 'y', 0.025, 8)
      }
      continue
    }
    b.place(x, -0.31, z, yaw, s, () => {
      const c = townColors[color]
      box(c, 0, 0.53, 0, 1.372, 1.065, 1.168)
      box('#552a35', 0, 0.211, 0, 1.41, 0.191, 1.231)
      box('#473453', 0, 0.429, 0.601, 0.332, 0.776, 0.088)
      box('#862738', 0, 0.413, 0.651, 0.276, 0.732, 0.059)
      box(lit, 0, 0.648, 0.684, 0.17, 0.165, 0.022)
      const angle = 0.568
      box(c, 0, 0.965, 0, 0.839, 0.839, 1.163, 0, PI / 4)
      for (const j of sides) {
        box('#4e2536', j * 0.407, 1.261, 0, 1.087, 0.164, 1.49, 0, -angle * j)
        box('#e1f0ff', j * 0.407, 1.366, 0, 1.076, 0.173, 1.486, 0, -angle * j)
        box('#fff0d7', j * 0.653, 0.671, 0.592, 0.075, 0.853, 0.073)
        box('#633141', j * 0.412, 0.638, 0.601, 0.337, 0.443, 0.08)
        box(lit, j * 0.412, 0.638, 0.651, 0.253, 0.343, 0.033)
        box('#915538', j * 0.412, 0.661, 0.669, 0.311, 0.032, 0.044)
        box(snow, j * 0.412, 0.399, 0.658, 0.381, 0.074, 0.109)
        box(lit, j * 0.697, 0.632, 0.026, 0.05, 0.432, 0.534)
        box('#78403b', j * 0.721, 0.632, 0.026, 0.061, 0.45, 0.053)
      }
      drum(lit, 0, 1.233, 0.61, 0.126, 0.065, 'z')
      box('#9a5341', 0.378, 1.521, -0.187, 0.234, 0.594, 0.235)
      box(snow, 0.378, 1.844, -0.187, 0.295, 0.124, 0.296)
    })
  }
  village.add(b.finish())
  return village
}

function wheels(b) {
  const { box, drum } = b
  box(navy, 0, 0.19, 0, 0.717, 0.23, 0.866, 0.042)
  for (const side of sides)
    for (const z of [-0.27, 0.27]) {
      drum(navy, 0.346 * side, 0.174, z, 0.169, 0.112, 'x')
      drum(burgundy, 0.403 * side, 0.174, z, 0.125, 0.029, 'x')
      drum(honey, 0.422 * side, 0.174, z, 0.062, 0.037, 'x')
    }
}

function locomotive(b) {
  const { box, drum, orb } = b
  wheels(b)
  box(burgundy, 0, 0.276, 0, 0.841, 0.143, 0.99, 0.055)
  box(honey, 0, 0.344, 0, 0.849, 0.049, 0.945)
  drum(cherry, 0, 0.485, 0.133, 0.275, 0.624, 'z', 1, 18)
  for (const z of [-0.069, 0.061, 0.3, 0.43]) drum(honey, 0, 0.485, z, 0.278, 0.038, 'z', 1, 18)
  drum('#323550', 0, 0.485, 0.472, 0.257, 0.085, 'z')
  drum(honey, 0, 0.486, 0.519, 0.173, 0.056, 'z')
  drum(lit, 0, 0.486, 0.557, 0.131, 0.031, 'z')
  box(cherry, 0, 0.58, -0.264, 0.676, 0.52, 0.407, 0.038)
  for (const s of sides) {
    box(lit, s * 0.339, 0.646, -0.241, 0.025, 0.237, 0.264)
    box('#f13830', s * 0.338, 0.646, -0.24, 0.054, 0.26, 0.038)
    box(navy, s * 0.336, 0.304, 0.475, 0.149, 0.152, 0.168, 0.033)
    orb(lit, s * 0.336, 0.314, 0.555, 0.067)
  }
  box(navy, 0, 0.849, -0.283, 0.855, 0.144, 0.487, 0.064)
  box(cherry, 0, 0.914, -0.283, 0.86, 0.127, 0.493, 0.059)
  box(honey, 0, 0.971, -0.281, 0.405, 0.057, 0.243, 0.026)
  box(cherry, 0, 0.991, -0.278, 0.333, 0.046, 0.166)
  drum('#192941', 0, 0.835, 0.256, 0.134, 0.257, 'y', 1.22)
  drum(honey, 0, 0.971, 0.256, 0.183, 0.063)
  drum('#222738', 0, 1.015, 0.256, 0.19, 0.045)
  drum('#05091a', 0, 1.042, 0.256, 0.124, 0.011)
  orb(honey, 0, 0.786, -0.011, 0.095, 0.151, 0.095)
  box(cherry, 0, 0.192, 0.489, 0.699, 0.164, 0.187, 0.037)
  for (let j = -2; j <= 2; j++) box(honey, j * 0.118, 0.212, 0.571, 0.048, 0.138, 0.04)
  return b.finish()
}

function traveler(b, index, waiting) {
  const { box, orb, drum } = b
  const skin = ['#ffcb92', '#f4ac7c', '#c98258', '#ffd7ae'][index % 4]
  const hat = colors[index % colors.length],
    coat = colors[(index + 2) % colors.length]
  const scarf = index % 2 ? honey : cherry
  orb(coat, 0, 0.313, 0, 0.218, 0.254, 0.151)
  for (const side of sides) {
    orb(navy, side * 0.102, 0.132, 0.062, 0.099, 0.142, 0.124)
    const lift = waiting && side < 0
    orb(coat, side * 0.213, lift ? 0.414 : 0.297, 0.062, 0.072, 0.143, 0.108)
    orb(scarf, side * 0.25, lift ? 0.57 : 0.229, 0.122, 0.087)
  }
  drum(scarf, 0, 0.462, 0, 0.207, 0.109)
  box(scarf, -0.104, 0.359, 0.142, 0.108, 0.207, 0.064, 0.021)
  b.place(
    0,
    0.662,
    0.029,
    0,
    1,
    () => {
      orb('#633633', 0, 0.021, -0.03, 0.282, 0.27, 0.241)
      orb(skin, 0, 0, 0.034, 0.258, 0.241, 0.224)
      for (const side of sides) {
        orb(navy, 0.091 * side, 0.026, 0.246, 0.029, 0.043, 0.022)
        orb('#fa8074', 0.149 * side, -0.035, 0.224, 0.043, 0.026, 0.017)
      }
      orb('#7d382a', 0, -0.061, 0.252, 0.048, 0.019, 0.012)
      orb(hat, 0, 0.166, -0.014, 0.291, 0.208, 0.269)
      drum(snow, 0, 0.114, 0, 0.305, 0.094, 'y', 1, 18)
      orb(snow, 0, 0.389, -0.042, 0.092)
    },
    waiting ? -0.641 : -0.86,
  )
}

function coach(b, index) {
  wheels(b)
  const { box } = b
  const color = index % 2 ? burgundy : pine
  box(color, 0, 0.321, 0, 0.781, 0.294, 0.833, 0.056)
  box(honey, 0, 0.489, 0, 0.814, 0.069, 0.858, 0.031)
  box(navy, 0, 0.526, 0, 0.706, 0.047, 0.754)
  box(color, 0, 0.601, -0.356, 0.731, 0.196, 0.102, 0.045)
  for (const side of sides) {
    box(color, side * 0.373, 0.54, 0, 0.082, 0.192, 0.795, 0.029)
    box(honey, side * 0.373, 0.635, 0, 0.099, 0.057, 0.814)
  }
  if (parcels[index]) {
    const { paper, ribbon } = parcels[index]
    box(paper, 0, 0.686, 0, 0.551, 0.298, 0.553, 0.035)
    box(paper, 0, 0.842, 0, 0.594, 0.101, 0.598, 0.026)
    box(ribbon, 0, 0.722, 0, 0.103, 0.357, 0.603, 0.012)
    box(ribbon, 0, 0.726, 0, 0.605, 0.362, 0.097, 0.012)
    for (const s of sides) box(ribbon, s * 0.084, 0.946, 0, 0.181, 0.08, 0.105, 0.031, s * 0.471)
    b.orb(ribbon, 0, 0.934, 0, 0.061)
  } else b.place(0, 0.414, 0.048, 0, 0.841, () => traveler(b, index - parcels.length, false))
  return b.finish()
}

function snowfall(scene) {
  const rng = random()
  const stars = new T.BufferGeometry()
  const pos = Float32Array.from({ length: 390 }, () => rng())
  const a = new T.BufferAttribute(new Float32Array(pos.length), 3)
  stars.setAttribute('position', a)
  const flakes = new T.Points(
    stars,
    new T.PointsMaterial({
      color: 0xffffff,
      size: 0.052,
      transparent: true,
      depthWrite: false,
      opacity: 0.651,
    }),
  )
  flakes.frustumCulled = false
  scene.add(flakes)
  return (t) => {
    for (let j = 0; j < pos.length; j += 3) {
      const x = pos[j] * 31 - 15.5
      a.setXYZ(
        j / 3,
        x + 0.39 * sin(t * 0.95 + x),
        1 + pos[j + 1] * 1.7,
        ((pos[j + 2] * 31 + t * (0.36 + pos[j + 1] * 0.46)) % 31) - 15.5,
      )
    }
    a.needsUpdate = true
  }
}

function signal() {
  const sign = new T.Group()
  const ring = sheet(
    paint(256, (c) => {
      light(c, 128, 128, 127, '#ffcc22')
      c.beginPath()
      c.arc(128, 128, 74, 0, PI * 2)
      c.fillStyle = '#ffc22d'
      c.fill()
      for (const [color, width] of [
        ['#ab3529', 12],
        ['#fff9c1', 6],
      ]) {
        c.lineWidth = width
        c.strokeStyle = color
        c.stroke()
      }
    }),
    1.807,
    1.807,
    true,
  )
  sign.add(ring)
  const ping = new T.Mesh(
    new T.RingGeometry(0.49, 0.531, 36),
    new T.MeshBasicMaterial({ color: 0xfff6ab, transparent: true, depthWrite: false }),
  )
  ping.rotation.x = -PI / 2
  sign.add(ping)
  return { sign, ping }
}

function exhaust(scene) {
  const geo = new T.SphereGeometry(1, 9, 6)
  const clouds = Array.from({ length: 6 }, () => {
    const p = new T.Mesh(
      geo,
      new T.MeshBasicMaterial({ color: 0xfffdf6, transparent: true, depthWrite: false }),
    )
    scene.add(p)
    return p
  })
  return (t, head) => {
    const angle = head.rotation.y
    clouds.forEach((p, i) => {
      const f = (t * 1.78 + i / clouds.length) % 1
      const r = 0.064 + f * 0.139
      const trail = 0.27 - 0.962 * f
      p.position.set(
        head.position.x + sin(angle) * trail + 0.078 * sin(i * 2 + t * 7) * f,
        1.127 + 0.622 * f,
        head.position.z + cos(angle) * trail,
      )
      p.scale.setScalar(r)
      p.material.opacity = 0.972 * (1 - f)
    })
  }
}

export function makeTrain(scene) {
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 85)
  camera.position.set(0, depth * 35, altitude * 35)
  camera.lookAt(0, 0, 0)
  scene.background = new T.Color('#081638')
  scene.environmentIntensity = 0.32
  const key = new T.DirectionalLight(0xffebce, 2.46)
  key.position.set(-5, 9, 4)
  const moon = new T.DirectionalLight(0xb4d8ff, 1.65)
  moon.position.set(4, 4, -7)
  scene.add(key, moon, new T.HemisphereLight(0xdceeff, 0x819ada, 1.43))
  const b = kit()
  const head = locomotive(b)
  const coaches = Array.from({ length: parcels.length + colors.length }, (_, i) => coach(b, i))
  const guests = colors.map((_, i) => {
    traveler(b, i, true)
    return b.finish()
  })
  const { sign, ping } = signal()
  const shadow = sheet(
    paint(64, (c) => light(c, 32, 32, 32, '#142453d7')),
    1.618,
    1.54,
    true,
  )
  const link = new T.Mesh(
    new T.BoxGeometry(0.118, 0.109, 0.5),
    new T.MeshStandardMaterial({ color: 0x653c24 }),
  )
  const arrow = sheet(
    paint(128, (c) => {
      c.beginPath()
      c.moveTo(23, 41)
      c.lineTo(64, 91)
      c.lineTo(105, 41)
      for (const [color, width] of [
        ['#8f281c', 37],
        ['#ffcd32', 25],
        ['#fffbcd', 9],
      ]) {
        c.strokeStyle = color
        c.lineWidth = width
        c.stroke()
      }
    }),
    0.662,
    0.593,
    true,
  )
  arrow.position.set(0, 0.051, 0.853)
  head.add(arrow)
  const runner = new T.Group()
  scene.add(sign, runner, head)
  // Batch repeated coaches and their ground contacts independently, including
  // the last passenger after a full 20-stop route.
  const batches = []
  function batch({ geometry, material }, capacity) {
    const result = new T.InstancedMesh(geometry, material, capacity)
    result.frustumCulled = false
    result.instanceMatrix.setUsage(T.DynamicDrawUsage)
    batches.push(result)
    scene.add(result)
    return result
  }
  const sparks = batch(
    { geometry: new T.OctahedronGeometry(1), material: new T.MeshBasicMaterial({ color: 0xffc521 }) },
    12,
  )
  const item = new T.Object3D()
  function put(group, x, y, z, yaw = 0, roll = 0, s = 1, h = s) {
    item.position.set(x, y, z)
    item.rotation.set(0, yaw, roll)
    item.scale.set(s, h, s)
    item.updateMatrix()
    group.setMatrixAt(group.count++, item.matrix)
  }
  const flakes = snowfall(scene),
    puff = exhaust(scene)
  let seats, shades, bars
  return {
    camera,
    update(run, aspect) {
      const { size: n, time: t, cars, passenger, crash, pickup } = run
      if (!seats) {
        scene.add(town(b, n))
        seats = coaches.map((model, i) =>
          batch(model.children[0], parcels[i] ? 1 : Math.ceil(run.target / colors.length)),
        )
        shades = batch(shadow, run.target + 3)
        shades.geometry.rotateX(-PI / 2)
        bars = batch(link, run.target + 2)
      }
      const radius = (n - 1) * 0.5,
        h = viewHeight(n, aspect) * 0.5
      camera.left = -h * aspect
      camera.right = h * aspect
      camera.top = h
      camera.bottom = -h
      camera.updateProjectionMatrix()
      flakes(t)
      for (const group of batches) group.count = 0
      cars.forEach((pose, i) => {
        const x = pose.x - radius,
          z = pose.z - radius + 0.21
        const move = x + 0.073 * crash * sin(t * 63),
          bob = 0.016 + 0.014 * sin(t * 12 + 2 * i)
        put(shades, x, 0.013, z)
        if (!i) {
          head.position.set(move, bob, z)
          head.rotation.y = pose.heading
        } else {
          put(seats[coachSlot(i)], move, bob, z, pose.heading)
          const dx = cars[i - 1].x - pose.x,
            dz = cars[i - 1].z - pose.z
          put(bars, x + dx * 0.5, 0.213, z + dz * 0.5, Math.atan2(dx, dz))
        }
      })
      arrow.visible = run.phase === 'running' || run.phase === 'ready'
      arrow.position.z = 0.842 + 0.047 * sin(t * 7)
      puff(t, head)
      runner.visible = sign.visible = !!passenger
      if (passenger) {
        const { index } = passenger
        const model = guests[index % guests.length]
        if (runner.children[0] !== model) {
          runner.clear()
          runner.add(model)
        }
        const x = passenger.x - radius,
          z = passenger.z - radius
        const cycle = (t * 1.39) % 1
        sign.position.set(x, 0.022, z)
        ping.scale.setScalar(1 + cycle * 0.47)
        ping.material.opacity = 1 - cycle
        runner.position.set(x + 0.034 * sin(t * 6), 0.046 + 0.076 * Math.abs(sin(t * 4)), z + 0.29)
        runner.rotation.z = 0.1 * sin(t * 4)
      }
      if (pickup > 0)
        for (let i = 0; i < 12; i++) {
          const a = (PI * i) / 6 + t * 0.77,
            r = 0.463 + (1 - pickup) * 0.86
          put(
            sparks,
            head.position.x + r * sin(a),
            0.773 + sin(pickup * PI) * 0.384,
            head.position.z + r * cos(a),
            0,
            a,
            0.059 * pickup,
            0.149 * pickup,
          )
        }
      for (const group of batches) {
        group.visible = group.count > 0
        group.instanceMatrix.needsUpdate = true
      }
    },
  }
}
