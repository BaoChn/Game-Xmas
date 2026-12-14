import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { makeSleigh } from './sleigh'

const { PI, sin, cos, abs, max, min, pow } = Math
const TAU = PI * 2,
  TRACK = 5.25,
  BLOCK = 100
function paint(w, h, draw) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  draw(c.getContext('2d'), w, h)
  const t = new T.CanvasTexture(c)
  t.colorSpace = T.SRGBColorSpace
  return t
}

function heavens(scene, random) {
  // A section of a celestial sphere, with a soft curtain of aurora.
  const sky = paint(3072, 1024, (c, w, h) => {
    const grad = c.createLinearGradient(0, 0, 0, h)
    for (const [u, v] of [
      [0, '#020826'],
      [0.45, '#082156'],
      [0.69, '#28558b'],
      [0.81, '#8f93cb'],
      [0.92, '#edb1c5'],
      [1, '#7986c1'],
    ])
      grad.addColorStop(u, v)
    c.fillStyle = grad
    c.fillRect(0, 0, w, h)
    c.globalCompositeOperation = 'lighter'
    for (let i = 0; i < w; i++) {
      const y = 605 + 66 * sin(i * 0.004) + 18 * cos(i * 0.011)
      const a = c.createLinearGradient(0, y - 230, 0, y + 20)
      a.addColorStop(0, '#26b5f600')
      a.addColorStop(0.86, '#2affb54c')
      a.addColorStop(1, '#3ad6c200')
      c.globalAlpha = (0.26 + 0.23 * sin(i * 0.008)) * (0.82 + 0.18 * random())
      c.fillStyle = a
      c.fillRect(i, y - 230, 1, 250)
    }
    for (let i = 0; i < 4200; i++) {
      const x = random() * w,
        y = random() * 790,
        r = 0.47 + pow(random(), 6) * 1.9
      c.globalAlpha = 0.25 + random() * 0.68
      c.fillStyle = '#c5faff'
      c.beginPath()
      c.arc(x, y, r, 0, TAU)
      c.fill()
      if (r > 2.15) {
        c.fillRect(x - 5, y - 0.48, 10, 0.96)
        c.fillRect(x - 0.48, y - 6, 0.96, 12)
      }
    }
    const x = w * 0.606,
      y = 647
    c.globalAlpha = 1
    const a = c.createRadialGradient(x, y, 2, x, y, 194)
    a.addColorStop(0, '#fffde4')
    a.addColorStop(0.27, '#84b8ffb0')
    a.addColorStop(1, '#568cfc00')
    c.fillStyle = a
    c.fillRect(x - 194, y - 194, 388, 388)
    c.globalCompositeOperation = 'source-over'
    c.beginPath()
    c.arc(x, y, 44, 0, TAU)
    c.clip()
    c.fillStyle = '#fff7db'
    c.fillRect(x - 44, y - 44, 88, 88)
    for (let i = 0; i < 52; i++) {
      c.fillStyle = '#b2c5da2c'
      c.beginPath()
      c.arc(x + random() * 94 - 47, y + random() * 94 - 47, 2 + random() * 13, 0, TAU)
      c.fill()
    }
  })
  // Horizontal field 162 degrees. The vertical angle subtended by the
  // moon remains constant as the player's viewport changes.
  const geo = new T.SphereGeometry(340, 72, 36, PI * 1.05, 0.9 * PI, PI / 2 - 0.724, 0.944)
  scene.add(new T.Mesh(geo, new T.MeshBasicMaterial({ map: sky, side: T.BackSide, fog: false })))
  for (let k = 0; k < 3; k++) {
    const peaks = new T.PlaneGeometry(730, 75, 300, 14)
    const { position: p } = peaks.attributes
    const colors = []
    const heights = Array.from(
      { length: 301 },
      (_, i) =>
        13 +
        10 * sin(i * 0.108 + 4 * k) +
        6 * sin(i * 0.32 + k * 1.6) +
        3 * sin(i * 0.9) +
        3 * random() -
        k * 8,
    )
    for (let i = 0; i < p.count; i++) {
      const j = i % 301,
        v = Math.floor(i / 301),
        u = Math.min(300, j + Math.floor(v * 0.54))
      const y = heights[u] - v * 6.2 - 6
      p.setXYZ(i, p.getX(i), y, -247 + 53 * k + v * 6 + random() * 3)
      const tint = new T.Color([0x56669d, 0x2d4278, 0x162657][k])
      if (v < 2 + random() * 2) tint.lerp(new T.Color(0xaebfff), 0.53 - k * 0.1)
      tint.multiplyScalar((heights[u] - heights[max(0, u - 1)] > 0 ? 0.82 : 0.55) + random() * 0.08)
      tint.lerp(new T.Color(0x344d81), T.MathUtils.smoothstep(16 - y, 1, 34))
      colors.push(tint.r, tint.g, tint.b)
    }
    peaks.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
    scene.add(new T.Mesh(peaks, new T.MeshBasicMaterial({ fog: false, vertexColors: true })))
  }
}

// Bake one mesh per moving village section or pickup, sharing it between copies.
function sculpture() {
  const list = []
  function add(g, c, x, y, z, rx = 0, ry = 0, rz = 0) {
    const m = g.index ? g.toNonIndexed() : g
    m.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x, y, z)

    if (!m.attributes.color) {
      const rgb = new Float32Array(m.attributes.position.count * 3)
      const tint = new T.Color(c)
      for (let j = 0; j < rgb.length; j += 3) tint.toArray(rgb, j)
      m.setAttribute('color', new T.BufferAttribute(rgb, 3))
    }
    list.push(m)
  }
  function box(c, x, y, z, w, h, d, rz = 0) {
    add(new T.BoxGeometry(w, h, d), c, x, y, z, 0, 0, rz)
  }
  function egg(c, x, y, z, w, h = w, d = w, a = 0) {
    add(new T.SphereGeometry(1, 14, 9).scale(w, h, d), c, x, y, z, 0, 0, a)
  }
  function finish(material) {
    const g = mergeGeometries(list)
    list.forEach((s) => s.dispose())
    list.length = 0
    return new T.Mesh(g, material)
  }
  return { add, box, egg, finish }
}

function village(scene, rng, soft) {
  const { add, box, finish } = sculpture()
  const points = []
  const snow = 0x5169a3
  function fir(x, y, z, h) {
    for (let i = 0; i < 3; i++) {
      const r = h * (0.26 - i * 0.048),
        cy = y + h * (0.28 + i * 0.225)
      add(new T.ConeGeometry(r, h * 0.52, 7), 0x143252, x, cy, z)
      add(new T.ConeGeometry(r * 0.96, h * 0.45, 7), snow, x, cy + h * 0.068, z)
    }
  }
  function chalet(x, y, z, scale) {
    const beam = 0x602d29
    const w = 5 * scale,
      h = 4.6 * scale,
      d = 5 * scale
    box(0x713827, x, y + h / 2, z, w, h, d)
    add(
      new T.CylinderGeometry(1, 1, d, 3).scale(w * 0.59, 1, w * 0.341),
      beam,
      x,
      y + h + 0.13 * w,
      z,
      -PI / 2,
    )
    for (const s of [-1, 1]) {
      const a = -s * 0.704
      box(beam, x + s * w * 0.3, y + h + 0.172 * w, z, w * 0.82, 0.48, d + 1.05, a)
      box(0x819dd4, x + s * w * 0.3, y + h + 0.236 * w, z, w * 0.82, 0.44, d + 1.21, a)
      for (const u of [-1, 1]) {
        const cx = x + s * w * 0.28,
          cy = y + h * 0.49 + u * h * 0.17,
          cz = z + d / 2 + 0.04
        box(0xffce64, cx, cy, cz, w * 0.195, 1.1, 0.13)
        box(beam, cx, cy, cz + 0.082, 0.065, 1.1, 0.05)
        box(0xffac48, x + s * (w / 2 + 0.02), cy, z + u * d * 0.29, 0.09, 1, d * 0.25)
        points.push(cx, cy, cz + 0.1)
      }
    }
    box(0x674044, x + w * 0.24, y + h + 1.71, z - 0.86, 0.86, 2.74, 0.82)
    box(0xe8eaff, x + w * 0.24, y + h + 3.12, z - 0.86, 1.09, 0.29, 1.07)
  }
  const terrain = new T.PlaneGeometry(440, BLOCK, 110, 40).rotateX(-PI / 2)
  const p = terrain.attributes.position
  function land(x, z) {
    return -17 + sin(0.3 * x + (z * TAU) / BLOCK) * 1.4 + min(5, abs(x) * 0.08)
  }
  for (let i = 0; i < p.count; i++) p.setY(i, land(p.getX(i), p.getZ(i)))
  terrain.computeVertexNormals()
  add(terrain, 0x314679, 0, 0, 0)
  for (let i = -6; i <= 6; i++)
    for (let j = 0; j < 9; j++) {
      const x = i * 12 + rng() * 3,
        z = (j - 4) * 11 + rng() * 2
      if (rng() < 0.42 && abs(x) > 4) chalet(x, land(x, z) - 1, z, 0.78 + 0.56 * rng())
      else
        for (let n = 0; n < 4; n++) {
          const a = x + rng() * 9 - 4,
            b = z + rng() * 9 - 4
          fir(a, land(a, b) - 1, b, 4 + rng() * 6)
        }
    }
  const mesh = finish(new T.MeshLambertMaterial({ vertexColors: true }))
  const color = mesh.geometry.attributes.color
  for (let i = 0; i < color.count; i++) {
    const lamp = color.getX(i) > 0.94
    color.setXYZ(
      i,
      color.getX(i) * (lamp ? 3 : 0.44),
      color.getY(i) * (lamp ? 0.8 : 0.55),
      color.getZ(i) * (lamp ? 0.31 : 0.64),
    )
  }
  const bulbs = new T.BufferGeometry()
  bulbs.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  mesh.add(
    new T.Points(
      bulbs,
      new T.PointsMaterial({
        size: 8,
        map: soft,
        color: 0xff9323,
        fog: false,
        opacity: 0.82,
        depthWrite: false,
        blending: T.AdditiveBlending,
        transparent: true,
      }),
    ),
  )
  const clouds = sculpture()
  const mist = new T.MeshBasicMaterial({
    map: soft,
    color: 0xb8d7ff,
    opacity: 0.37,
    transparent: true,
    depthWrite: false,
  })
  for (let i = 0; i < 25; i++) {
    clouds.add(
      new T.PlaneGeometry(27 + rng() * 23, 6 + rng() * 6),
      0xffffff,
      (i % 2 ? 1 : -1) * (12 + rng() * 30),
      -3 - rng() * 6,
      100 * rng() - 50,
      -0.42,
    )
  }
  mesh.add(clouds.finish(mist))
  const meshes = [mesh, mesh.clone()]
  scene.add(...meshes)
  return (distance) => {
    for (let i = 0; i < meshes.length; i++)
      meshes[i].position.z = ((distance + i * BLOCK + 144) % (2 * BLOCK)) - 144
  }
}

function tracks(scene, rng, soft) {
  const m = new T.ShaderMaterial({
    uniforms: { travel: { value: 0 } },
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    vertexShader: `
      varying vec2 vUv;
      void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }
    `,
    fragmentShader: `
      varying vec2 vUv;
      uniform float travel;
      void main(){
        float x=abs(vUv.x-.5)*2.;
        float u=fract((vUv.y*101.+travel)/5.);
        float fade=smoothstep(.0,.29,1.-vUv.y);
        float edge=exp(-abs(x-.72)*35.);
        float dash=smoothstep(.22,.48,u)*(1.-smoothstep(.48,.54,u));
        float shine=.18*exp(-x*3.)+.12*exp(-x*x*50.)+.27*edge+dash*(.5*exp(-x*12.)+.25*edge);
        gl_FragColor=vec4(.25,.72,1.,fade*shine);
      }
    `,
  })
  for (let i = -1; i <= 1; i++) {
    const strip = new T.Mesh(new T.PlaneGeometry(5.1, 101).rotateX(-PI / 2), m)
    strip.position.set(i * TRACK, -1.35, -32)
    scene.add(strip)
  }
  const g = new T.BufferGeometry()
  const stars = []
  for (let i = 0; i < 650; i++)
    stars.push((Math.floor(rng() * 3) - 1) * TRACK + (rng() - 0.5) * 2, -1.2 + rng() * 0.24, rng() * 100)
  for (let i = 0; i < 1100; i++) stars.push(rng() * 88 - 44, rng() * 31 - 12, rng() * 100)
  const attr = new T.Float32BufferAttribute(stars, 3)
  g.setAttribute('position', attr)
  const dots = new T.Points(
    g,
    new T.PointsMaterial({
      size: 0.21,
      color: 0xfffbd2,
      fog: false,
      blending: T.AdditiveBlending,
      map: soft,
      transparent: true,
      depthWrite: false,
    }),
  )
  dots.frustumCulled = false
  scene.add(dots)
  // Only stretch snowflakes passing outside the lanes. Near the vanishing
  // point the flakes stay small to preserve the silhouettes of pickups.
  const streaks = new T.BufferGeometry()
  const vertices = new T.Float32BufferAttribute(new Float32Array(124 * 6), 3)
  streaks.setAttribute('position', vertices)
  const wind = new T.LineSegments(
    streaks,
    new T.LineBasicMaterial({
      color: 0xadddff,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  )
  wind.frustumCulled = false
  scene.add(wind)
  return (distance, t, pace) => {
    m.uniforms.travel.value = distance
    for (let i = 0; i < attr.count; i++) {
      attr.setZ(i, ((stars[3 * i + 2] + distance) % 100) - 82)
      if (i >= 650) attr.setY(i, stars[3 * i + 1] + sin(i + t) * 0.86)
    }
    attr.needsUpdate = true
    wind.material.opacity = 0.09 + pace * 0.14
    for (let j = 0; j < vertices.count; j += 2) {
      const id = 650 + j
      const x = attr.getX(id)
      const y = attr.getY(id)
      const z = attr.getZ(id)
      const length = abs(x) > 8 ? 0.6 + 1.8 * pace : 0
      vertices.setXYZ(j, x, y, z)
      vertices.setXYZ(j + 1, x, y, z - length)
    }
    vertices.needsUpdate = true
  }
}

function stardust(sleigh, soft, rng) {
  // The runner endpoints, expressed in local space, bank with the carriage.
  const n = 164
  const geo = new T.BufferGeometry()
  const positions = new T.Float32BufferAttribute(new Float32Array(n * 3), 3)
  const colors = new T.Float32BufferAttribute(new Float32Array(n * 3), 3)
  const seed = Array.from({ length: n }, () => rng())
  geo.setAttribute('position', positions)
  geo.setAttribute('color', colors)
  const trail = new T.Points(
    geo,
    new T.PointsMaterial({
      map: soft,
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      fog: false,
      blending: T.AdditiveBlending,
      size: 0.42,
    }),
  )
  trail.frustumCulled = false
  sleigh.add(trail)
  return (distance, dash, hit) => {
    for (let i = 0; i < n; i++) {
      const q = (seed[i] + distance * 0.17) % 1,
        side = i % 2 ? 1 : -1
      const spread = 0.003 + 0.035 * q
      positions.setXYZ(
        i,
        -0.419 - q * (0.42 + dash * 0.2),
        -0.133 + cos(i * 6.61) * spread,
        side * 0.047 + sin(i) * spread,
      )
      const light = pow(1 - q, 2) * (0.55 + 0.45 * sin(i + distance)) * 1.6
      colors.setXYZ(i, light, light * (0.65 - hit * 0.5), light * (0.16 + 0.84 * dash))
    }
    positions.needsUpdate = colors.needsUpdate = true
  }
}

function collectibles(soft) {
  const { add, box, egg, finish } = sculpture()
  const mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.35, metalness: 0.12 })
  const milk = 0xfff9df,
    red = 0xee1234,
    gold = 0xffc442
  const templates = {}
  function save(name, color, scale = 3.7, material = mat) {
    const mesh = finish(material)
    const glow = new T.Sprite(
      new T.SpriteMaterial({
        map: soft,
        color,
        transparent: true,
        depthWrite: false,
        opacity: name === 'ring' ? 0.07 : 0.58,
        fog: false,
        blending: T.AdditiveBlending,
      }),
    )
    glow.scale.setScalar(scale)
    glow.position.z = -0.62
    mesh.add(glow)
    templates[name] = mesh
  }
  box(0x00c161, 0, 0, 0, 1.42, 1.41, 1.42)
  box(0x02f78b, 0, 0.57, 0, 1.53, 0.32, 1.53)
  box(gold, 0, 0, 0, 0.28, 1.51, 1.56)
  box(gold, 0, 0.31, 0, 1.55, 0.17, 1.54)
  box(gold, 0, 0, 0, 1.56, 1.51, 0.28)
  for (const d of [-1, 1]) egg(gold, d * 0.27, 0.85, 0, 0.36, 0.14, 0.19, d * 0.43)
  egg(red, 0, 0.83, 0, 0.19)
  save('gift', 0xffd65a)
  egg(red, -0.17, 0.05, 0, 0.46, 0.87, 0.41)
  egg(red, 0.08, -0.49, 0, 0.78, 0.42, 0.4, 0.22)
  egg(milk, 0.62, -0.36, 0, 0.29, 0.36, 0.375, -0.1)
  egg(milk, -0.17, 0.79, 0, 0.62, 0.23, 0.49)
  for (let i = 0; i < 7; i++)
    egg(
      gold,
      -0.17 + 0.39 * sin((i * TAU) / 7),
      0.24 + 0.085 * cos((i * TAU) / 7),
      0.355 * cos((i * TAU) / 7),
      0.08,
    )
  save('stocking', 0xff5b33)
  egg(0xff9234, 0.13, 0, 0, 0.92, 0.526, 0.36)
  for (const s of [-1, 1]) {
    egg(0xff6e2a, -0.86, s * 0.19, 0, 0.45, 0.22, 0.18, -s * 0.71)
    egg(milk, 0.58, 0.12, 0.288 * s, 0.146)
    egg(0x312431, 0.583, 0.12, 0.399 * s, 0.087)
    egg(gold, -0.08, 0, 0.328 * s, 0.28, 0.155, 0.074, 0.34)
  }
  egg(gold, -0.12, 0.48, 0, 0.29, 0.129, 0.112)
  save('fish', 0xffae38)
  for (const s of [-1, 1, 0]) {
    const h = s ? 2.44 : 3.6
    const crystal = new T.OctahedronGeometry(1).scale(0.82, h / 2, 0.8)
    const colors = []
    for (let i = 0; i < crystal.attributes.position.count; i++) {
      const y = crystal.attributes.position.getY(i)
      const c = new T.Color(y > 0 ? 0xb6ffff : y < 0 ? 0x2535ff : 0x00bbff)
      colors.push(c.r, c.g, c.b)
    }
    crystal.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
    add(crystal, 0xffffff, s * 0.87, s ? -0.26 : 0.31, 0, 0, 0, -s * 0.47)
  }
  save('ice', 0x047fff, 5, new T.MeshPhongMaterial({ vertexColors: true, shininess: 66, flatShading: true }))
  add(new T.TorusGeometry(2.14, 0.135, 10, 48), gold, 0, 0, 0)
  for (let i = 0; i < 16; i++) egg(milk, 2.14 * sin((i * PI) / 8), 2.14 * cos((i * PI) / 8), 0, 0.137)
  save('ring', 0xffb52a, 6, new T.MeshBasicMaterial({ vertexColors: true }))
  const aura = paint(128, 128, (c) => {
    const a = c.createRadialGradient(64, 64, 0, 64, 64, 64)
    a.addColorStop(0, '#ffb62100')
    a.addColorStop(0.48, '#ffad3a14')
    a.addColorStop(0.65, '#ffda5aff')
    a.addColorStop(1, '#ff990000')
    c.fillStyle = a
    c.fillRect(0, 0, 128, 128)
  })
  const hoop = new T.Mesh(
    new T.PlaneGeometry(6.53, 6.53),
    new T.MeshBasicMaterial({
      map: aura,
      transparent: true,
      depthWrite: false,
      fog: false,
      blending: T.AdditiveBlending,
    }),
  )
  templates.ring.add(hoop)
  return templates
}

export function makeFlight(scene) {
  let seed = 7024131
  const rng = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const camera = new T.PerspectiveCamera(48, 1, 0.3, 500)
  const soft = paint(64, 64, (c) => {
    const a = c.createRadialGradient(32, 32, 0, 32, 32, 32)
    a.addColorStop(0, 'white')
    a.addColorStop(0.24, '#ffffff74')
    a.addColorStop(1, '#ffffff00')
    c.fillStyle = a
    c.fillRect(0, 0, 64, 64)
  })
  scene.fog = new T.FogExp2(0x344d81, 0.016)
  scene.environmentIntensity = 0.38
  heavens(scene, rng)
  const moon = new T.DirectionalLight(0x92c5ff, 1.4)
  moon.position.set(-6, 7, -4)
  const key = new T.DirectionalLight(0xffe4b4, 2.2)
  key.position.set(3, 5, 7)

  scene.add(moon, key, new T.HemisphereLight(0xc8d8ff, 0x8276ae, 1.13))
  const santa = makeSleigh()
  scene.add(santa.object)
  const updateTown = village(scene, rng, soft)
  const updateTrails = tracks(scene, rng, soft)
  const sparks = stardust(santa.object, soft, rng)
  const templates = collectibles(soft)
  const pool = {},
    counts = {}
  for (const name of Object.keys(templates)) pool[name] = []
  return {
    camera,
    update(run, aspect) {
      const { time: t, bank, lane, jump, dash, hit, distance, readyTime = 0 } = run
      // The preflight glide advances the scenery only. Its frozen offset
      // carries through launch, leaving collision positions in game units.
      const travel = distance + 12 * readyTime
      const cruising = T.MathUtils.smoothstep(distance, 0, 14)
      const pace = cruising * (0.42 + 0.58 * min(1, distance / 320)) + dash * 0.4
      const turn = abs(bank) < 0.012 ? 0 : bank
      const portrait = max(0, min(1, (1.1 - aspect) * 1.6))
      camera.aspect = aspect
      camera.fov = 47 + portrait * 11.5 + pace * 2.4 + dash * 4
      camera.position.set(lane * 1.45, 8.75 + portrait * 2 + jump * 0.7, 24.66 + portrait * 4.7)
      camera.rotation.set(-0.245 + portrait * 0.041, 0, -turn * 0.022)
      camera.updateProjectionMatrix()
      updateTown(travel)
      updateTrails(travel, t, pace)
      sparks(travel, dash, hit)
      santa.update(t + travel * 0.018)
      santa.object.scale.set(8.52, 8.52, 11.4)
      santa.object.position.set(lane * TRACK, jump * 3.4 + (0.25 - cruising * 0.13) * sin(t * 3), 4.19)
      // makeSleigh's forward axis is +X. The lane axis is exactly -Z.
      santa.object.rotation.set(
        0.017 * sin(t * 2),
        PI / 2 - turn * 0.19,
        -turn * 0.23 + hit * 0.19 * sin(t * 48),
        'ZXY',
      )
      for (const name in pool) counts[name] = 0
      for (const { lane, kind, taken, at } of run.items) {
        const z = distance - at
        if (z < -82 || z > 10) continue
        const i = counts[kind]++
        let mesh = pool[kind][i]
        if (!mesh) {
          mesh = pool[kind][i] = templates[kind].clone()

          scene.add(mesh)
        }
        mesh.visible = true
        const q = taken ? min(1, max(0, z / 7)) : 0
        mesh.position.set(lane * TRACK, sin(t * 2.8 + at) * 0.16 + q * 3, z)
        const turn = t * 1.83 + at
        const ring = kind === 'ring'
        mesh.rotation.set(
          0,
          kind === 'gift' ? turn : ring ? 0 : sin(turn) * (kind === 'ice' ? 0.32 : 0.72),
          ring ? t * 0.68 : 0.1 * cos(turn),
        )
        mesh.scale.setScalar(min(1, (82 + z) / 8) * (ring ? 1 + q : 1 - q) * min(1, (10 - z) / 3))
      }
      for (const name in pool)
        for (let i = counts[name]; i < pool[name].length; i++) pool[name][i].visible = false
    },
  }
}
