import { makeCompanion } from './snowScene'
import { lightSpill } from './porch'
import { moving } from './lighting'
import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { makeSnowman } from './snowman'
import { makeChalet } from './chalet'
import { makeFir } from './fir'
import { clamp } from './data'

const { sin, cos, exp, abs, pow, PI } = Math
const tau = 2 * PI

function randomStream(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) | 0
    return (seed >>> 0) / 4294967296
  }
}
function mappedSurface(w, h, paint) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  paint(canvas.getContext('2d'), w, h)
  const texture = new T.CanvasTexture(canvas)
  texture.colorSpace = T.SRGBColorSpace
  return texture
}

function sky(scene, rnd) {
  // The only painted part of the landscape is the distant sky.
  const map = mappedSurface(2560, 1200, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h)
    g.addColorStop(0, '#02091e')
    g.addColorStop(0.23, '#07183b')
    g.addColorStop(0.51, '#0e285a')
    g.addColorStop(0.72, '#205698')
    g.addColorStop(0.94, '#7db1db')
    g.addColorStop(1, '#ffe1cb')
    c.fillStyle = g
    c.fillRect(0, 0, w, h)
    const radiance = (x, y, r, color) => {
      const grad = c.createRadialGradient(x, y, 0, x, y, r)
      grad.addColorStop(0, color)
      grad.addColorStop(1, 'rgba(83,137,230,0)')
      c.fillStyle = grad
      c.fillRect(x - r, y - r, 2 * r, 2 * r)
    }
    for (let i = 0; i < 500; i++) {
      const x = rnd() * w,
        y = 850 + sin(x * 0.006) * 55 + rnd() * 180
      c.save()
      c.scale(1, 0.14)
      radiance(x, y / 0.14, 30 + rnd() * 270, '#b9e0ff18')
      c.restore()
    }
    // Painted lunar maria, with a soft halo through the haze.
    const x = 786,
      y = 715
    radiance(x, y, 322, '#9cceff7e')
    radiance(x, y, 130, '#d1ecffc0')
    for (let i = 0; i < 1800; i++) {
      const u = rnd() * w,
        v = rnd() * 1020
      const r = pow(rnd(), 6) * 1.5 + 0.38
      c.globalAlpha = (0.3 + rnd() * 0.67) * Math.min(1, (1010 - v) / 160)
      if (r > 1.55) radiance(u, v, r * 6, '#89c3ff66')
      c.fillStyle = rnd() > 0.5 ? '#fff6dd' : '#e0f4ff'
      c.beginPath()
      c.arc(u, v, r, 0, tau)
      c.fill()
    }
    c.globalAlpha = 1
    c.save()
    c.beginPath()
    c.arc(x, y, 45, 0, tau)
    c.clip()
    c.fillStyle = '#f3f7ff'
    c.fillRect(x - 45, y - 45, 90, 90)
    for (let i = 0; i < 82; i++) {
      const u = x - 50 + 100 * rnd(),
        v = y - 50 + 100 * rnd()
      radiance(u, v, 2 + rnd() * 13, '#5a8cc357')
    }
    c.restore()
    radiance(x, y, 61, '#fffbeea8')
  })
  const k = (1490 + 7150) / 1490
  const wall = new T.Mesh(
    new T.PlaneGeometry(2560 * k, 1200 * k),
    new T.MeshBasicMaterial({ map, fog: false }),
  )
  wall.position.set(836, -505 + 480 * k, -7150)
  scene.add(wall)
  scene.background = new T.Color(0x9ebfdb)
}

function peaks(scene, rnd) {
  // Offset, ridged terrain strips create overlapping ranges without an image backdrop.
  for (let row = 0; row < 3; row++) {
    const dist = 4550 - row * 1060
    const g = new T.PlaneGeometry(10600, 900, 256, 20)
    const p = g.attributes.position
    const colors = []
    const noise = Array.from({ length: 257 }, () => rnd() - 0.5)
    for (let j = 0; j <= 20; j++) {
      for (let i = 0; i <= 256; i++) {
        const n = j * 257 + i
        const x = p.getX(n)
        const phase = i + row * 16
        const high =
          570 -
          row * 138 +
          187 * sin(phase * 0.091) +
          126 * sin(phase * 0.21) +
          47 * sin(phase * 0.46) +
          14 * sin(i * 2.897)
        const ridge = high + noise[i] * 75
        const stripe = sin(phase * 0.83 + j * 0.29) * 0.5 + noise[i]
        p.setXYZ(n, x, -590 + ridge - j * 61, 22 * stripe + j * (40 + 6 * stripe))
        const snow = clamp((high - 517 + row * 123 - j * 42 + stripe * 128) / 92, 0, 1)
        const color = new T.Color([0x34598c, 0x274877, 0x1c3d68][row]).lerp(new T.Color(0x91b8de), snow * 0.8)
        color.multiplyScalar(0.74 + stripe * 0.19)
        colors.push(color.r, color.g, color.b)
      }
    }
    g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
    const range = new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true }))
    range.position.set(836, 0, -dist)
    scene.add(range)
  }
}

function evergreens(scene, rnd) {
  // Each whorl consists of bent radial sprays. Snow rests on their top faces only.
  function treeModel(detail) {
    const vertices = [],
      colors = []
    function tri(a, b, c, col) {
      for (const [x, y, z, shade] of [a, b, c]) {
        vertices.push(x, y, z)
        colors.push(col.r * shade, col.g * shade, col.b * shade)
      }
    }
    const fir = new T.Color('#173f47'),
      snow = new T.Color('#bcdafa')
    const layers = detail ? 19 : 14
    // The central leader remains visible in the narrow gaps between branches.
    for (let j = 0; j < 7; j++) {
      const a = (tau * j) / 7,
        b = (tau * (j + 1)) / 7
      tri(
        [cos(a) * 0.021, 0, sin(a) * 0.021, 0.32],
        [cos(b) * 0.021, 0, sin(b) * 0.021, 0.32],
        [0, 0.994, 0, 0.66],
        fir,
      )
    }
    for (let j = 0; j < layers; j++) {
      const f = j / layers
      const y = 0.108 + f * 0.898
      const branches = (detail ? 13 : 9) - Math.floor(f * 4)
      const rot = rnd() * tau
      for (let k = 0; k < branches; k++) {
        const theta = rot + (k * tau) / branches
        const r = (0.18 * (1 - f) + 0.028) * (0.7 + 0.59 * rnd())
        const fall = 0.014 + r * (0.34 + 0.27 * rnd())
        const spread = r * (0.26 + 0.17 * rnd())
        const shift = rnd() * 0.42 - 0.21
        const light = (0.14 + 0.47 * f + 0.21 * rnd()) * (0.84 - 0.23 * cos(theta + 0.55))
        const point = (len, side, h, shade) => {
          const d = spread * (side + shift * len)
          return [
            cos(theta) * r * len - sin(theta) * d,
            y + h - fall * len * len,
            sin(theta) * r * len + cos(theta) * d,
            shade,
          ]
        }
        const root = point(0, 0, 0.007, 0.28)
        const edge = [point(0.7, -1, -0.014, 0.4), point(0.69, 1, -0.013, 0.46)]
        const end = point(1, 0, -0.004, 0.85)
        for (let s = 0; s < 2; s++) {
          tri(root, edge[s], end, fir)
          const a = s * 2 - 1
          for (let i = 0; i < (detail ? 6 : 2); i++) {
            const l = 0.44 + i * 0.065
            tri(
              point(l, 0.39 * a, 0, 0.34),
              point(l + 0.17, 0.12 * a, -0.011, 0.64),
              point(l + 0.16 + rnd() * 0.18, (1.5 - l) * a, -0.018 - rnd() * 0.03, 0.82),
              fir,
            )
          }
        }
        // A softly curved snow cap on each branch with a blue, shaded underside.
        const cap = point(0.03, 0, 0.029, light * 0.84)
        const tip = point(0.986, 0, 0.007, light * 0.62)
        const thickness = 0.013 + 0.014 * (1 - f) + rnd() * 0.008
        const mid = point(0.55, 0, thickness * 1.45, light * 1.42)
        const bottom = point(0.54, 0, -0.018, light * 0.24)
        if (rnd() < 0.08 && f < 0.6) continue
        for (const sign of [-1, 1]) {
          const width = 0.84 + rnd() * 0.24
          const ridge = point(0.56, width * sign, 0.004, light * 0.73)
          const front = point(0.86, width * sign * 0.63, 0.005, light * 0.66)
          const top = point(0.82, width * sign * 0.32, thickness * 0.8, light * 1.16)
          tri(cap, mid, ridge, snow)
          tri(mid, ridge, top, snow)
          tri(ridge, top, front, snow)
          tri(top, tip, front, snow)
          tri(mid, top, tip, snow)
          tri(ridge, front, bottom, snow)
          tri(cap, ridge, bottom, snow)
          tri(front, tip, bottom, snow)
        }
      }
    }
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
    return g
  }
  const m = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide })
  for (const near of [false, true]) {
    const specs = []
    if (!near) {
      for (let i = 0; i < 42; i++) {
        const z = -500 - rnd() * 2250
        specs.push([(rnd() - 0.5) * 5900 + 836, z, 270 + rnd() * 440])
      }
    } else {
      specs.push(
        [27, -120, 780],
        [164, -68, 541],
        [258, -380, 467],
        [523, -460, 420],
        [1450, -560, 646],
        [1640, -35, 730],
        [1770, -50, 775],
        [1536, 354, 724],
        [257, 526, 725],
        [1498, 512, 469],
      )
    }
    const group = new T.InstancedMesh(treeModel(near), m, specs.length)
    const obj = new T.Object3D()
    specs.forEach(([x, z, r], i) => {
      obj.position.set(x, -728, z)
      obj.rotation.y = rnd() * tau
      obj.scale.setScalar(r)
      obj.updateMatrix()
      group.setMatrixAt(i, obj.matrix)
      group.setColorAt(i, new T.Color().setScalar(near ? 0.72 : 0.49))
    })
    scene.add(group)
  }
}

function ground(scene, rnd) {
  const snowSpill = lightSpill()
  const warm = new T.Color('#ffce95')
  const g = new T.PlaneGeometry(3150, 2750, 236, 212)
  const p = g.attributes.position,
    colors = []
  const d2 = (x, z, cx, cz, w, d) => exp(-(((x - cx) / w) ** 2 + ((z - cz) / d) ** 2))
  const path = (z) => 990 - 156 * clamp((z - 215) / 463, 0, 1) + sin((z - 230) * 0.011) * 19
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) + 830,
      z = 78 - p.getY(i) * 0.738
    const drift =
      0.92 * sin(x * 0.014 + sin(z * 0.021)) * sin(z * 0.017) +
      0.34 * cos(x * 0.036 - z * 0.014) +
      cos(z * 0.083 + x * 0.049) * 0.15
    const edge = abs(x - path(z))
    const bank = clamp((edge - 95) / 90, 0, 1)
    const h = bank * (4 + drift * 4 + 27 * d2(x, z, 1255, 556, 198, 285) + 16 * d2(x, z, 509, 335, 218, 155))
    const y = -707 + h + drift * 1.44 + rnd() * 2
    p.setXYZ(i, x, y, z)
    const ambient = 0.82 + 0.08 * drift + 0.06 * rnd() + 0.19 * bank
    const shadow =
      0.83 * d2(x, z, 686, 464, 26, 28) +
      0.86 * d2(x, z, 1196, 482, 28, 27) +
      0.83 * d2(x, z, 425, 10, 199, 134) +
      0.89 * d2(x, z, 437, 565, 87, 74) +
      0.56 * d2(x, z, 560, 538, 160, 54) +
      0.9 * d2(x, z, 1060, -30, 720, 138) +
      0.36 * d2(x, z, 1000, 233, 222, 22) +
      0.79 * d2(x, z, 1606, 208, 160, 654) +
      0.52 * d2(x, z, 245, 450, 110, 400)
    const pools =
      0.33 * d2(x, z, 697, 92, 123, 124) +
      0.33 * d2(x, z, 1318, 117, 148, 148) +
      0.5 * d2(x, z, 447, 176, 162, 120)
    const color = new T.Color('#b2c9ed').multiplyScalar(ambient * clamp(1 - shadow, 0.11, 1))
    color.lerp(warm, clamp(pools, 0, 1))
    const dr = warm.r - color.r,
      dg = warm.g - color.g,
      db = warm.b - color.b
    const power = 0.58 * d2(x, z, 984, 231, 141, 160)
    const side = clamp((x - 856) / 256, 0, 1)
    snowSpill.add(
      i,
      dr,
      dg,
      db,
      Math.min(1, 1.05 * d2(x, z, 686, 464, 107, 107)),
      Math.min(1, 1.1 * d2(x, z, 1196, 482, 113, 113)),
      power * (1 - side),
      power * side,
    )
    colors.push(color.r, color.g, color.b)
  }
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  g.computeVertexNormals()
  const texture = mappedSurface(512, 512, (c, w, h) => {
    const data = c.createImageData(w, h)
    for (let i = 0; i < data.data.length; i += 4) {
      const n = 227 + 28 * rnd()
      data.data.set([n, n, n, 255], i)
    }
    c.putImageData(data, 0, 0)
  })
  texture.wrapS = texture.wrapT = T.RepeatWrapping
  texture.repeat.set(12, 10)
  const landscape = new T.Mesh(
    g,
    new T.MeshStandardMaterial({ vertexColors: true, map: texture, side: T.DoubleSide, roughness: 0.84 }),
  )
  scene.add(landscape)
  // Broad stepping stones sit just above the compressed snow.
  const stones = []
  const pathSpill = lightSpill()
  let offset = 0
  for (let i = 0; i < 11; i++) {
    const z = 267 + i * 55
    for (let j = -1; j <= 1; j++) {
      const tile = new T.CylinderGeometry(0.96, 1, 1, 10)
      tile.rotateY(PI / 8 + rnd() * 0.49)
      tile.scale(33 + rnd() * 6, 6, 25 + rnd() * 3)
      const attr = tile.attributes.position
      const pigments = []
      for (let k = 0; k < attr.count; k++) {
        const u = attr.getX(k),
          v = attr.getZ(k)
        const frost = clamp(
          0.02 + 0.35 * sin(0.075 * u + 0.2 * v + i + j) + 0.17 * Math.abs(j) + (0.5 * (v + 25)) / 50,
          0,
          1,
        )
        const color = new T.Color(0x556f9d).lerp(new T.Color(0xb1caf1), frost)
        const strength = 0.6 * exp(-((i / 3) ** 2)) + 0.21 * exp(-(((i - 4) / 3) ** 2))
        const side = clamp((path(z) + j * 68 + u - 845) / 260, 0, 1)
        const shift = new T.Color(0xefbc87).sub(color)
        pathSpill.add(offset + k, shift.r, shift.g, shift.b, strength * (1 - side), strength * side)
        pigments.push(color.r, color.g, color.b)
      }
      tile.setAttribute('color', new T.Float32BufferAttribute(pigments, 3))
      tile.rotateX((rnd() - 0.5) * 0.08)
      tile.translate(path(z) + j * 68 + rnd() * 6, -708 + rnd() * 2, z + rnd() * 6)
      stones.push(tile)
      offset += attr.count
    }
  }
  const paving = mergeGeometries(stones)
  const stonesMesh = new T.Mesh(
    paving,
    new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, map: texture }),
  )
  scene.add(stonesMesh)
  const snow = snowSpill.bind(g.attributes.color)
  const pathLights = pathSpill.bind(paving.attributes.color)
  return (left, right, leftWall, rightWall) => {
    snow(left, right, leftWall, rightWall)
    pathLights(leftWall, rightWall)
  }
}

function lanterns(scene) {
  const brass = new T.MeshStandardMaterial({ color: 0x5c3923, metalness: 0.45, roughness: 0.39 })
  const cap = new T.MeshStandardMaterial({ color: 0xe2eeff })
  const halo = mappedSurface(128, 128, (c) => {
    const grad = c.createRadialGradient(64, 64, 0, 64, 64, 64)
    grad.addColorStop(0, '#ffecadb5')
    grad.addColorStop(0.34, '#ff971646')
    grad.addColorStop(1, '#fb781000')
    c.fillStyle = grad
    c.fillRect(0, 0, 128, 128)
  })
  const lights = []
  const anchors = {}
  for (const [x, z] of [
    [686, 464],
    [1196, 482],
  ]) {
    const name = x < 990 ? 'leftLamp' : 'rightLamp'
    const holder = new T.Group()
    holder.userData.action = name
    scene.add(holder)
    const flame = new T.MeshBasicMaterial({ color: 0xfff9c3 })
    const groups = new Map([
      [brass, []],
      [flame, []],
      [cap, []],
    ])
    function lathe(y, top, bottom, h, mat = brass) {
      const g = new T.CylinderGeometry(top, bottom, h, 8)
      g.translate(x, -704 + y, z)
      groups.get(mat).push(g)
    }
    lathe(26, 14, 17, 66)
    lathe(57, 23, 21, 6)
    lathe(76, 16, 14, 36, flame)
    lathe(96, 24, 23, 4)
    lathe(106, 4, 24, 17)
    lathe(110, 4, 23, 17, cap)
    lathe(120, 3, 4, 6)
    for (let j = 0; j < 6; j++) {
      const g = new T.CylinderGeometry(1.35, 1.35, 38, 6)
      g.translate(x + 17 * cos((tau * j) / 6), -628, z + 17 * sin((tau * j) / 6))
      groups.get(brass).push(g)
    }
    const light = new T.Sprite(
      new T.SpriteMaterial({ map: halo, blending: T.AdditiveBlending, transparent: true, depthWrite: false }),
    )
    light.position.set(x, -627, z + 24)
    light.scale.set(143, 150, 1)
    light.raycast = () => {}
    moving(light)
    holder.add(light)
    const anchor = new T.Object3D()
    anchor.position.set(x, -628, z)
    holder.add(anchor)
    anchors[name] = anchor
    groups.forEach((geos, m) => holder.add(new T.Mesh(mergeGeometries(geos), m)))
    lights.push({ name, light, flame })
  }
  return { lights, anchors }
}

function snowflakes(scene, rnd) {
  const geo = new T.BufferGeometry(),
    verts = []
  for (let i = 0; i < 1500; i++) verts.push(rnd(), rnd(), rnd())
  geo.setAttribute('position', new T.Float32BufferAttribute(verts, 3))
  const mat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { time: { value: 0 }, ratio: { value: 1 } },
    vertexShader: `uniform float time,ratio; varying float opacity;
    void main(){
      float z=position.z*1880.-760.;
      float a=position.x*47.;
      float y=fract(position.y-time*(.042+.018*sin(a)))*1140.-743.;
      float x=fract(position.x+time*.007)*2100.-200.+sin(time*.45+a)*27.;
      vec4 mv=modelViewMatrix*vec4(x,y,z,1.);
      gl_Position=projectionMatrix*mv;
      gl_PointSize=clamp((2.1+sin(a)*.94)*1550./(-mv.z)*ratio,1.,11.);
      opacity=(.48+.22*sin(a+y*.013))*smoothstep(-707.,-598.,y);
    }`,
    fragmentShader: `varying float opacity;
    void main(){
      float d=length(gl_PointCoord-.5);
      gl_FragColor=vec4(.92,.96,1.,opacity*(1.-smoothstep(.18,.5,d)));
    }`,
  })
  const points = new T.Points(geo, mat)
  points.frustumCulled = false
  scene.add(points)
  moving(points)
  return (game) => {
    geo.setDrawRange(0, Math.round(game.config.snow * 13))
    mat.uniforms.time.value = game.t
    mat.uniforms.ratio.value = game.scale
  }
}

export function makeWinter(scene) {
  const rnd = randomStream(5417)
  scene.fog = new T.FogExp2(0x52699a, 0.00011)
  const key = new T.DirectionalLight(0xb9d6ff, 1.4)
  key.position.set(-600, 950, 480)
  const warm = new T.DirectionalLight(0xffdea9, 0.86)
  warm.position.set(3, 1, 1)
  warm.layers.set(1)
  scene.add(warm)
  scene.add(key, new T.HemisphereLight(0xbad6ff, 0x6777ae, 1.1))
  sky(scene, rnd)
  peaks(scene, rnd)
  evergreens(scene, randomStream(632))
  const updateGround = ground(scene, rnd)
  const posts = lanterns(scene)
  const snow = snowflakes(scene, rnd)
  const cabin = makeChalet(scene)
  const little = makeCompanion(scene)
  const man = makeSnowman()
  man.object.position.set(437, -698, 565)
  man.object.rotation.y = 0.6
  man.object.userData.action = 'man'
  const face = new T.Object3D()
  face.position.set(0, 149, 40)
  man.object.add(face)
  const fir = makeFir(true)
  fir.object.position.set(418, -705, 0)
  fir.object.scale.setScalar(0.86)
  const pine = new T.Object3D()
  pine.position.set(0, 271, 105)
  fir.object.add(pine)
  scene.add(man.object, fir.object)
  moving(man.object)
  let mask = -1
  function switchLights({ leftLamp = true, rightLamp = true, leftWall = true, rightWall = true } = {}) {
    const next = +leftLamp | (rightLamp << 1) | (leftWall << 2) | (rightWall << 3)
    if (mask === next) return
    if (mask === -1 || (mask ^ next) & 12) cabin.switchWalls(leftWall, rightWall)
    for (const { name, light, flame } of posts.lights) {
      light.visible = name === 'leftLamp' ? leftLamp : rightLamp
      flame.color.setHex(light.visible ? 0xfff9c3 : 0x2b405d)
    }
    updateGround(leftLamp, rightLamp, leftWall, rightWall)
    mask = next
  }
  switchLights()
  return {
    anchors: { ...cabin.anchors, ...posts.anchors, man: face, little: little.anchor, pine },
    revision: () => mask,
    update(game) {
      switchLights(game.lamps)
      posts.lights.forEach(({ light }, i) => (light.material.opacity = 0.91 + 0.09 * sin(game.t * 4.7 + i)))
      man.update(game)
      little.update(game)
      cabin.update(game)
      fir.update(game)
      snow(game)
    },
  }
}
