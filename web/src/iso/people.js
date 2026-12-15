import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

export const wardrobe = {
  gender: ['男', '女'],
  hair: ['雪白卷发', '栗色短发', '乌黑齐刘海', '金色侧分'],
  outfit: ['圣诞老人', '森林精灵', '小镇邮差', '面包师', '冬日礼服', '滑雪夹克'],
}

const { PI, cos, sin, abs, min, max } = Math
const sides = [-1, 1]
const cream = 0xfff7df,
  gold = 0xffba2c,
  boot = 0x342338,
  coal = 0x201426
const red = 0xe92535,
  evergreen = 0x088459,
  navy = 0x29489f,
  chocolate = 0x70352a
const hairColors = [0xfff7eb, 0x88351c, 0x302538, 0xffac3e]
// Coat, cuff, mitten, trousers, shoe.
const suits = [
  [red, cream, evergreen, 0x991635, boot],
  [evergreen, red, 0xb41b30, cream, chocolate],
  [navy, 0x142950, chocolate, 0x142950, 0x713024],
  [0xb34d2a, cream, 0xe69468, 0x514064, chocolate],
  [0x932978, 0xf19dca, 0xffda95, 0x492665, boot],
  [0x24b4cf, 0x174687, 0xff9426, 0x203070, 0x174687],
]

function pivot(parent, x = 0, y = 0, z = 0) {
  const g = new T.Group()
  g.position.set(x, y, z)
  parent.add(g)
  return g
}

// Draw only the expanded back faces *after* every solid piece. This keeps
// the outline on the silhouette, without lines around the eyes and buttons.
// Its minimum width is measured in screen pixels at the town overview zoom.
function outline(color, width, pixels, order) {
  const mat = new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    uniforms: {
      ink: { value: new T.Color(color) },
      width: { value: width },
      minPixels: { value: pixels },
      height: { value: 800 },
    },
    vertexShader: `
      uniform float width, minPixels, height;
      void main(){
        vec4 eye = modelViewMatrix * vec4(position,1.);
        vec4 clip = projectionMatrix * eye;
        vec2 n = (normalMatrix * normal).xy;
        float pixel = 2. * clip.w / (projectionMatrix[1][1] * height);
        eye.xy += n / max(.07, length(n)) * max(width, minPixels * pixel);
        eye.z -= .246;
        gl_Position = projectionMatrix * eye;
      }`,
    fragmentShader: `
      uniform vec3 ink;
      void main(){
        gl_FragColor=vec4(ink,1.);
        #include <colorspace_fragment>
      }`,
  })
  mat.onBeforeRender = (renderer) => {
    mat.uniforms.height.value = renderer.domElement.height
  }
  mat.userData.order = order
  return mat
}

// Bake the coloured pieces of each rigid part into a single draw.
function mold(parent, materials) {
  const parts = []
  function add(c, g) {
    const rgb = new T.Color(c)
    const n = g.attributes.position.count
    const col = new Float32Array(n * 3)
    for (let i = 0; i < n; i++) rgb.toArray(col, 3 * i)
    g.setAttribute('color', new T.BufferAttribute(col, 3))
    g.deleteAttribute('uv')
    parts.push(g)
  }
  function oval(c, x, y, z, rx, ry = rx, rz = rx, turn = 0) {
    const n = rx > 0.25 ? 18 : rx > 0.078 ? 12 : 8
    add(
      c,
      new T.SphereGeometry(1, n, n === 18 ? 12 : n === 12 ? 7 : 5)
        .scale(rx, ry, rz)
        .rotateZ(turn)
        .translate(x, y, z),
    )
  }
  function ring(c, y, r, h, zScale = 1, x = 0, z = 0) {
    // Short rounded bands instead of flat-ended pipes.
    const round = min(h * 0.33, r * 0.135)
    profile(
      c,
      [
        [0, -h / 2],
        [r - round, -h / 2],
        [r, -h / 2 + round],
        [r, h / 2 - round],
        [r - round, h / 2],
        [0, h / 2],
      ],
      zScale,
      x,
      y,
      z,
    )
  }
  function profile(c, points, zScale = 1, x = 0, y = 0, z = 0) {
    add(
      c,
      new T.LatheGeometry(
        points.map((p) => new T.Vector2(...p)),
        16,
      )
        .scale(1, 1, zScale)
        .translate(x, y, z),
    )
  }
  function cord(c, r, points) {
    const path = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)))
    add(c, new T.TubeGeometry(path, points.length * 2, r, 6))
  }
  function finish() {
    const geometry = mergeGeometries(parts)
    for (const piece of parts) piece.dispose()
    const body = new T.Mesh(geometry, materials[0])
    body.castShadow = body.receiveShadow = true
    parent.add(body)
    for (const paint of materials.slice(1)) {
      const edge = new T.Mesh(geometry, paint)
      edge.renderOrder = paint.userData.order
      edge.raycast = () => {}
      parent.add(edge)
    }
  }
  return { add, oval, ring, profile, cord, finish }
}

function hairStyle(m, hair, dark, female, outfit) {
  // The tilted cap leaves the face clear, wrapping lower at the nape.
  const shell = new T.SphereGeometry(1, 18, 9, 0, 2 * PI, 0, PI * 0.53)
  m.add(dark, shell.rotateX(-0.985).scale(0.422, 0.405, 0.396).translate(0, 0.016, -0.032))
  if (outfit === 5) m.oval(dark, 0, 0.285, 0.164, 0.315, 0.121, 0.21)
  for (const side of sides) {
    if (female) {
      const long = hair === 2
      m.oval(dark, 0.352 * side, -0.03, -0.09, 0.108, 0.245, 0.208, side * 0.12)
      m.oval(dark, 0.385 * side, -0.19, -0.18, 0.131, 0.164, 0.141, -side * 0.27)
      if (!long) {
        m.oval(red, 0.374 * side, -0.157, -0.103, 0.111, 0.043, 0.115, side * 0.17)
        m.oval(dark, 0.4 * side, -0.261, -0.108, 0.104, 0.133, 0.114, side * 0.33)
      }
    } else {
      m.oval(dark, 0.352 * side, 0.057, 0.043, 0.073, 0.129, 0.156, -side * 0.26)
    }
    if (hair === 0) m.oval(dark, 0.31 * side, 0.145, 0.191, 0.086, 0.091, 0.086)
  }
  if (hair === 0) {
    for (let i = -2; i <= 2; i++)
      m.oval(dark, i * 0.107, 0.208 + 0.017 * cos(i * 3), 0.294 - i * i * 0.018, 0.097, 0.085, 0.092)
  } else if (hair === 1) {
    m.oval(dark, -0.145, 0.208, 0.286, 0.201, 0.078, 0.088, 0.45)
    m.oval(dark, 0.181, 0.204, 0.267, 0.162, 0.077, 0.094, -0.48)
  } else if (hair === 2) {
    for (let i = -1; i <= 1; i++)
      m.oval(dark, 0.184 * i, 0.208, 0.302 - 0.053 * abs(i), 0.132, 0.096, 0.087, -i * 0.15)
  } else {
    m.oval(dark, -0.091, 0.208, 0.323, 0.221, 0.079, 0.066, 0.398)
    m.oval(dark, 0.214, 0.196, 0.264, 0.123, 0.081, 0.081, -0.76)
  }
}

function cap(m, id, base) {
  if (id === 0 || id === 1) {
    const santa = id === 0
    // Offset the rings of the soft cap so it folds towards the shoulder.
    const sections = [
      [0.367, 0.249, 0],
      [0.357, 0.315, 0.006],
      [0.294, 0.428, 0.058],
      [0.212, 0.493, 0.118],
      [0.145, 0.533, 0.208],
      [0.103, 0.516, 0.302],
      [0.066, 0.474, 0.375],
      [0.018, 0.377, 0.443],
    ]
    if (!santa)
      sections.splice(
        2,
        6,
        [0.257, 0.452, -0.03],
        [0.129, 0.537, -0.105],
        [0.055, 0.61, -0.21],
        [0, 0.646, -0.27],
      )
    const g = new T.LatheGeometry(
      sections.map(([r, y]) => new T.Vector2(r, y)),
      18,
    )
    const a = g.attributes.position
    for (let i = 0; i < a.count; i++) {
      const idx = i % sections.length
      const shift = sections[idx][2]
      const u = idx / sections.length
      const bend = santa ? u * u * 2.5 : -u * 0.9
      const v = a.getX(i)
      a.setXYZ(i, shift + v * cos(bend), a.getY(i) - v * sin(bend), a.getZ(i) * 0.956 - 0.038 * u)
    }
    g.computeVertexNormals()
    m.add(base, g)
    m.ring(santa ? cream : red, 0.284, 0.407, 0.128, 0.986)
    if (santa) {
      m.oval(cream, 0.432, 0.346, -0.048, 0.12)
    } else {
      m.oval(gold, -0.251, 0.621, -0.031, 0.074)
      m.oval(gold, 0.176, 0.265, 0.36, 0.052)
    }
  } else if (id === 2) {
    m.oval(base, 0, 0.325, -0.018, 0.427, 0.166, 0.409)
    m.ring(0x162451, 0.245, 0.383, 0.099)
    m.oval(0x162451, 0, 0.207, 0.332, 0.291, 0.038, 0.135)
    m.oval(gold, 0, 0.291, 0.396, 0.067, 0.067, 0.014)
  } else if (id === 3) {
    m.ring(cream, 0.282, 0.354, 0.168)
    for (let i = 0; i < 5; i++) {
      const a = (2 * PI * i) / 5
      m.oval(cream, 0.21 * sin(a), 0.438, 0.204 * cos(a), 0.197, 0.157, 0.196)
    }
    m.oval(cream, 0, 0.487, -0.011, 0.241, 0.137, 0.245)
  } else if (id === 4) {
    m.oval(base, -0.041, 0.334, -0.02, 0.435, 0.148, 0.407, 0.16)
    m.oval(0xec9dca, -0.064, 0.468, 0, 0.057, 0.041, 0.057)
    for (const s of sides) m.oval(0xffbed3, 0.322 + s * 0.047, 0.25, 0.229, 0.07, 0.091, 0.048, -s * 0.55)
    m.oval(gold, 0.32, 0.255, 0.272, 0.036)
  } else {
    m.cord(
      0x174687,
      0.044,
      Array.from({ length: 9 }, (_, i) => {
        const a = (PI * i) / 8
        return [0.419 * cos(a), 0.435 * sin(a), -0.022]
      }),
    )
    for (const s of sides) {
      m.oval(0x174687, s * 0.408, -0.014, -0.027, 0.09, 0.166, 0.159)
      m.oval(0xff9928, s * 0.455, -0.015, -0.026, 0.081, 0.151, 0.138)
    }
  }
}

function face(head, mat, { hair, gender, outfit }) {
  const m = mold(head, mat)
  const female = gender === 1
  const beard = outfit === 0 && !female
  const skin = female ? 0xffc195 : 0xffb07a
  const color = hairColors[hair]
  m.oval(skin, 0, 0, 0, 0.399, 0.381, 0.373)
  hairStyle(m, hair, color, female, outfit)
  for (const side of sides) {
    m.oval(skin, side * 0.39, -0.032, 0.013, 0.056, 0.076, 0.053)
    m.oval(0xf37b70, side * 0.222, -0.041, 0.304, 0.053, 0.032, 0.019)
    if (female) m.oval(gold, side * 0.413, -0.094, 0.056, 0.025)
  }
  cap(m, outfit, suits[outfit][0])
  if (beard) {
    m.oval(color, 0, -0.225, 0.163, 0.335, 0.217, 0.246)
    for (const side of sides) {
      m.oval(color, side * 0.292, -0.136, 0.158, 0.085, 0.125, 0.092)
      m.oval(color, side * 0.171, -0.279, 0.229, 0.126, 0.135, 0.136)
      m.oval(cream, side * 0.11, -0.128, 0.37, 0.142, 0.061, 0.07, -side * 0.275)
      m.oval(color, side * 0.153, 0.106, 0.341, 0.074, 0.022, 0.018, -side * 0.14)
    }
    m.oval(color, 0, -0.335, 0.267, 0.13, 0.127, 0.108)
  }
  m.cord(0x662c28, 0.011, [
    [-0.049, beard ? -0.17 : -0.123, beard ? 0.404 : 0.354],
    [0, beard ? -0.194 : -0.143, beard ? 0.416 : 0.35],
    [0.049, beard ? -0.17 : -0.123, beard ? 0.404 : 0.354],
  ])
  m.oval(
    beard ? 0xf17e61 : 0xff9a79,
    0,
    -0.071,
    0.37,
    beard ? 0.063 : 0.03,
    beard ? 0.055 : 0.024,
    beard ? 0.06 : 0.024,
  )
  m.finish()
  const eyes = pivot(head, 0, 0.013, 0.344)
  const e = mold(eyes, [mat[0]])
  for (const s of sides) {
    e.oval(coal, s * 0.147, 0, 0, 0.032, 0.045, 0.024)
    e.oval(cream, s * 0.147 - 0.008, 0.017, 0.018, 0.009)
  }
  e.finish()
  return eyes
}

function jacket(torso, mat, id, female) {
  const [coat, cuff] = suits[id]
  const m = mold(torso, mat)
  const skirt = female && id !== 5
  const w = skirt ? 0.333 : 0.298
  m.profile(
    coat,
    [
      [0, -0.017],
      [w - 0.024, -0.016],
      [w, 0.024],
      [w, 0.087],
      [0.245, 0.377],
      [0.215, 0.486],
      [0.15, 0.536],
      [0, 0.536],
    ],
    0.854,
  )
  if (id === 0 || id === 1) {
    m.ring(cuff, 0.021, w + 0.01, 0.071, 0.868)
    m.oval(cuff, 0, 0.292, skirt ? 0.242 : 0.219, 0.035, 0.215, 0.023)
    m.ring(boot, 0.154, skirt ? 0.336 : 0.296, 0.099, 0.865)
    m.oval(gold, 0, 0.154, skirt ? 0.294 : 0.257, 0.076, 0.063, 0.016)
    m.oval(chocolate, 0, 0.154, skirt ? 0.305 : 0.27, 0.039, 0.031, 0.009)
    if (id === 1) {
      for (const s of sides) {
        m.oval(red, s * 0.108, 0.444, 0.172, 0.117, 0.098, 0.062, -s * 0.48)
      }
    }
    for (const y of [0.274, 0.378]) m.oval(gold, 0, y, skirt ? 0.256 : 0.244, 0.028)
  } else if (id === 2) {
    m.ring(cuff, 0.027, w + 0.008, 0.054, 0.856)
    for (let i = 0; i < 2; i++)
      for (const side of sides)
        m.oval(gold, side * 0.079, 0.148 + 0.119 * i, (skirt ? 0.267 : 0.238) - i * 0.013, 0.028)
    m.cord(chocolate, 0.034, [
      [-0.144, 0.508, 0.116],
      [-0.108, 0.372, 0.209],
      [0.1, 0.227, 0.208],
      [0.285, 0.156, 0.091],
    ])
    m.oval(chocolate, 0.264, 0.078, 0.127, 0.112, 0.138, 0.122)
    m.oval(0xc96b29, 0.276, 0.122, 0.147, 0.118, 0.082, 0.129)
    m.oval(gold, 0.298, 0.1, 0.26, 0.021)
  } else if (id === 3) {
    m.oval(cream, 0, 0.154, skirt ? 0.241 : 0.212, 0.21, 0.219, 0.085)
    m.ring(cream, 0.196, skirt ? 0.335 : 0.302, 0.059, 0.868)
    for (const s of sides)
      m.cord(cream, 0.038, [
        [0.158 * s, 0.472, 0.132],
        [0.112 * s, 0.356, 0.212],
        [0.115 * s, 0.243, 0.225],
      ])
    m.ring(red, 0.506, 0.215, 0.092, 0.943)
    m.oval(red, 0.09, 0.424, 0.213, 0.053, 0.106, 0.034, 0.47)
  } else if (id === 4) {
    m.ring(cuff, 0.029, w + 0.012, 0.064, 0.88)
    m.ring(0x4a1d57, 0.17, skirt ? 0.33 : 0.294, 0.046, 0.883)
    for (const s of sides) m.oval(cuff, 0.062 * s, 0.389, 0.207, 0.078, 0.069, 0.048, s * 0.21)
    m.oval(gold, 0, 0.383, 0.242, 0.039)
    m.oval(gold, 0, 0.266, skirt ? 0.258 : 0.23, 0.025)
  } else {
    for (let i = 0; i < 3; i++) m.ring(coat, 0.084 + i * 0.128, 0.303 - i * 0.012, 0.152, 0.91)
    m.ring(cuff, 0.029, w + 0.011, 0.055, 0.88)
    m.oval(cuff, 0, 0.21, 0.249, 0.019, 0.196, 0.026)
    m.oval(0xffa532, -0.129, 0.309, 0.238, 0.057, 0.199, 0.062, -0.22)
  }
  m.ring(id === 5 ? 0xffa532 : id === 3 ? red : id === 2 ? 0x142950 : cream, 0.51, 0.256, 0.109, 0.9)
  m.finish()
}

function limbs(torso, mat, id, s) {
  const [coat, cuff, glove, trouser, shoe] = suits[id]
  const arm = pivot(torso, s * 0.252, 0.418)
  const a = mold(arm, mat)
  a.add(coat, new T.CapsuleGeometry(0.097, 0.211, 3, 10).translate(0, -0.107, 0))
  a.ring(cuff, -0.258, 0.111, 0.086)
  a.oval(glove, 0, -0.357, 0, 0.098, 0.114, 0.101)
  a.oval(glove, -s * 0.047, -0.34, 0.082, 0.047, 0.055, 0.05)
  a.finish()
  const leg = pivot(torso, s * 0.129, 0)
  const l = mold(leg, mat)
  l.add(trouser, new T.CapsuleGeometry(0.094, 0.262, 3, 10).translate(0, -0.117, 0))
  if (id === 1) {
    l.ring(red, -0.184, 0.096, 0.055)
    l.ring(red, -0.076, 0.096, 0.055)
  }
  l.finish()
  const foot = pivot(torso, s * 0.129, 0)
  const f = mold(foot, mat)
  f.ring(shoe, 0.158, 0.11, 0.156)
  f.ring(id === 0 ? 0x553346 : cuff, 0.218, 0.119, 0.042)
  f.oval(shoe, 0, 0.095, 0.048, 0.116, 0.091, 0.167)
  f.ring(0x271728, 0.029, 0.115, 0.058, 1.457, 0, 0.044)
  f.finish()
  return { arm, leg, foot, s }
}

// One cycle is two steps. During stance, the toe moves backwards at exactly
// the amount travelled by the character. During recovery, bring it forward
// in a shallow arc. Speed only changes the lift and stance fraction.
const cycle = 1.56
function pose({ arm, leg, foot, s }, phase, walk, run, air, fall, wave, hip, t) {
  const p = ((phase + (s === 1 ? 0.5 : 0)) % 1) - 0.5
  const contact = 0.423 - 0.081 * run
  const swing = (p + (p < 0 ? 1 : 0) - contact * 0.5) / (1 - contact)
  const grounded = abs(p) <= contact * 0.5
  let z = -cycle * p
  let lift = 0
  let pitch = 0
  if (!grounded) {
    const u = swing
    const arch = sin(PI * u) ** 2
    z = cycle * (u * u * (3 - 2 * u) - u * (1 - contact) - contact * 0.5)
    lift = arch * (0.134 + 0.071 * run)
    pitch = arch * (0.36 - 0.63 * u)
  }
  z = z * walk * (1 - air) + air * s * (0.224 - 0.083 * fall)
  pitch = pitch * walk * (1 - air) + air * (s < 0 ? 0.76 : -0.25)
  lift = lift * walk * (1 - air) + air * (s < 0 ? 0.081 : 0.163) * (1 - 0.58 * fall)
  const ankle = 0.161 + lift + abs(pitch) * 0.059
  foot.position.set(s * 0.129, ankle - 0.161 * cos(pitch) - hip, z - 0.161 * sin(pitch))
  foot.rotation.x = pitch
  leg.rotation.x = -Math.atan2(z, hip - ankle)
  leg.scale.y = Math.hypot(hip - ankle, z) / 0.288
  const hello = s === 1 ? wave : 0
  arm.rotation.order = 'ZXY'
  arm.rotation.z = s * (0.15 + 0.105 * walk + air * 0.98 + hello * (2.08 + 0.26 * sin(13 * t)))
  arm.rotation.x = (z * 2.43 - 0.082) * (1 - hello) - 0.195 * hello
}

export function makePerson(look = {}, hero = false) {
  const outfit = look.outfit ?? 0
  const gender = look.gender ?? 0
  const hair = look.hair ?? 0
  const materials = [new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.81 })]
  if (hero) materials.push(outline(0xffeb97, 0.054, 2.12, 1), outline(0x42213a, 0.018, 0.75, 2))
  const object = new T.Group()
  const torso = pivot(object)
  const head = pivot(torso, 0, 0.839, 0)
  jacket(torso, materials, outfit, gender === 1)
  const eyes = face(head, materials, { hair, gender, outfit })
  const arms = sides.map((s) => limbs(torso, materials, outfit, s))
  const offset = (outfit * 13 + hair * 5 + gender * 7) * 0.94
  let last = 0,
    amount = 0,
    jump = 0,
    greeting = 0
  function update(t, { stride = 0, speed = 0, air = false, vy = 0, wave = 0 } = {}) {
    const dt = min(0.12, max(0, t - last))
    last = t
    const smooth = 1 - Math.exp(-23 * dt)
    amount += (min(1, speed / 1.38) - amount) * smooth
    jump += (Number(air) - jump) * smooth
    greeting += (wave - greeting) * smooth
    const run = min(1, max(0, (speed - 2) * 0.34))
    const phase = stride / cycle
    const bob = cos(4 * PI * phase)
    const swing = sin(2 * PI * phase)
    const fall = min(1, max(0, -vy * 0.26))
    const idle = sin(t * 2.94 + offset) * (1 - amount) * (1 - jump)
    const hip = 0.45 + 0.006 * idle + (0.024 + 0.013 * run) * bob * amount * (1 - jump)
    torso.position.y = hip
    torso.rotation.y = 0.066 * swing * amount
    head.rotation.y = -torso.rotation.y * 0.69 + 0.038 * sin(1.7 * t + offset)
    head.rotation.x = -0.217 + 0.068 * amount + 0.026 * idle + 0.101 * jump * (fall - 0.5)
    head.rotation.z = 0.026 * amount * swing + 0.07 * greeting + 0.018 * idle
    const blink = abs(((t + 0.51 * offset) % 4.09) - 2.9)
    eyes.scale.y = 1 - 0.968 * max(0, 1 - blink * 12)
    for (const limb of arms) pose(limb, phase, amount, run, jump, fall, greeting, hip, t)
  }
  function dispose() {
    const geometries = new Set()
    object.traverse((o) => {
      if (o.geometry) geometries.add(o.geometry)
    })
    for (const g of geometries) g.dispose()
    for (const m of materials) m.dispose()
  }
  update(0)
  return { object, update, dispose }
}
