import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

export const wardrobe = {
  gender: ['男', '女'],
  hair: ['雪白卷发', '栗色短发', '乌黑齐刘海', '金色侧分'],
  outfit: [
    '圣诞老人',
    '森林精灵',
    '小镇邮差',
    '面包师',
    '冬日礼服',
    '滑雪夹克',
    '星夜礼帽',
    '极光车长',
    '冰晶王冠',
  ],
}

const { PI, cos, sin, abs, min, max } = Math
const sides = [-1, 1]
const clamp01 = (n) => max(0, min(1, n))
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
  [0x523580, 0x2c1b4d, cream, 0x361c47, 0x271c38],
  [0x12745d, 0x152a3c, cream, 0x163240, 0x3d2632],
  [0x52acff, 0xedfdff, 0x8cc1ff, 0xcbf5ff, 0x4e68c7],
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
        eye.z -= .445;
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
// Smooth the seam of a deformed surface of revolution. The UV seam is not
// visible on coloured resin, so the normals on both sides must agree.
function smooth(g, stride) {
  g.computeVertexNormals()
  const a = g.attributes.normal
  const v = new T.Vector3(),
    u = new T.Vector3()
  for (let i = 0; i < stride; i++) {
    const j = i + a.count - stride
    v.fromBufferAttribute(a, i).add(u.fromBufferAttribute(a, j)).normalize()
    a.setXYZ(i, v.x, v.y, v.z)
    a.setXYZ(j, v.x, v.y, v.z)
  }
  return g
}

function mold(parent, materials) {
  const parts = []
  const fine = materials[0].userData.fine
  function add(c, g, shade) {
    const rgb = new T.Color(c),
      color = rgb.clone()
    const { position, normal } = g.attributes
    const col = new Float32Array(position.count * 3)
    for (let i = 0; i < position.count; i++) {
      color.copy(rgb)
      if (shade) shade(color, position.getX(i), position.getY(i), position.getZ(i))
      // A little contact shading under raised, overlapping toy pieces.
      color.multiplyScalar(0.94 + 0.06 * normal.getY(i)).toArray(col, 3 * i)
    }
    g.setAttribute('color', new T.BufferAttribute(col, 3))
    g.deleteAttribute('uv')
    parts.push(g)
  }
  function oval(c, x, y, z, rx, ry = rx, rz = rx, turn = 0, shade) {
    const radius = max(rx, ry, rz)
    const seg = radius > 0.21 ? (fine ? 26 : 16) : radius > 0.06 ? (fine ? 16 : 10) : fine ? 12 : 8
    const g = new T.SphereGeometry(1, seg, Math.ceil(seg * 0.57))
      .scale(rx, ry, rz)
      .rotateZ(turn)
      .translate(x, y, z)
    add(c, g, shade)
  }
  // Each profile section stores height, both ellipse radii and optional
  // depth and lateral offsets, from the sole up to the top of the piece.
  function shape(c, rows, shade) {
    const n = rows.length
    const large = rows.some((p) => p[1] > 0.18)
    const seg = large ? (fine ? 28 : 16) : fine ? 16 : 10
    const g = new T.LatheGeometry(
      rows.map(([y, r]) => new T.Vector2(r, y)),
      seg,
    )
    const a = g.attributes.position
    for (let i = 0; i < a.count; i++) {
      const [y, rx, rz = rx, z = 0, x = 0] = rows[i % n]
      const angle = (Math.floor(i / n) * 2 * PI) / seg
      a.setXYZ(i, x + rx * sin(angle), y, z + rz * cos(angle))
    }
    add(c, smooth(g, n), shade)
  }
  function ring(c, y, r, h, zScale = 1, x = 0, z = 0) {
    const d = h * 0.5,
      bevel = min(d * 0.7, r * 0.19)
    const profile = [
      [-d, r - bevel],
      [-d + bevel * 0.27, r - bevel * 0.29],
      [-d + bevel, r],
      [d - bevel, r],
      [d - bevel * 0.73, r - bevel * 0.29],
      [d, r - bevel],
    ]
    shape(c, [
      [y - d, 0, 0, z, x],
      ...profile.map(([h, w]) => [y + h, w, w * zScale, z, x]),
      [y + d, 0, 0, z, x],
    ])
  }
  // A tapered, curved tuft with a rounded root and a narrower tip. Its wide
  // axis follows the path rather than staying parallel to the moulding plane.
  function tuft(c, points, width, depth = width * 0.72) {
    const curve = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)))
    const rows = fine ? 11 : 8,
      seg = fine ? 10 : 7
    const g = new T.LatheGeometry(
      Array.from({ length: rows }, (_, j) => new T.Vector2(1, j)),
      seg,
    )
    const a = g.attributes.position
    const side = new T.Vector3(),
      front = new T.Vector3(0, 0, 1)
    for (let j = 0; j < rows; j++) {
      const v = j / (rows - 1)
      const t = (1 - cos(PI * v)) * 0.5
      const center = curve.getPoint(t),
        dir = curve.getTangent(t)
      side.crossVectors(dir, front).normalize()
      front.crossVectors(side, dir).normalize()
      const radius = Math.pow(sin(v * PI), 0.93) * (1.27 - 0.61 * t)
      for (let i = 0; i <= seg; i++) {
        const angle = (i * 2 * PI) / seg
        const u = sin(angle) * radius * width,
          b = cos(angle) * radius * depth
        a.setXYZ(
          i * rows + j,
          center.x + side.x * u + front.x * b,
          center.y + side.y * u + front.y * b,
          center.z + side.z * u + front.z * b,
        )
      }
    }
    add(c, smooth(g, rows))
  }
  function cord(c, r, points) {
    const path = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)))
    add(c, new T.TubeGeometry(path, points.length * (fine ? 3 : 2), r, fine ? 8 : 6))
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
  return { add, oval, ring, shape, cord, tuft, finish, fine }
}

function hairStyle(m, hair, dark, female, outfit) {
  const shell = new T.SphereGeometry(1, m.fine ? 50 : 30, m.fine ? 17 : 12, 0, 2 * PI, 0, PI * 0.55)
  shell.rotateX(-1.014)
  const nape = shell.attributes.position
  for (let i = 0; i < nape.count; i++) {
    const x = nape.getX(i),
      y = nape.getY(i),
      z = nape.getZ(i)
    const wave = cos((hair === 0 ? 12 : 9) * Math.atan2(x, -z) + sin(y * 3))
    const r = 1 + (0.009 + 0.007 * wave) * clamp01(-z * 3)
    nape.setXYZ(i, x * r, y, z * r)
  }
  shell.computeVertexNormals()
  m.add(dark, shell.scale(0.443, 0.408, 0.417).translate(0, 0.016, -0.022))
  if (outfit === 5) m.oval(dark, 0, 0.262, 0.168, 0.352, 0.15, 0.209)
  const light = [0xfffbee, 0xa94d27, 0x43314a, 0xffc356][hair]
  for (const s of sides) {
    // Curved locks tucked behind the ears continue to the back of the head.
    m.tuft(
      dark,
      [
        [s * 0.36, 0.212, 0.087],
        [s * 0.413, 0.035, 0.058],
        [s * 0.362, -0.118, 0.047],
      ],
      0.066,
      0.129,
    )
    m.tuft(
      light,
      [
        [s * 0.29, 0.066, -0.231],
        [s * 0.345, -0.085, -0.208],
        [s * 0.235, -0.26, -0.188],
      ],
      0.094,
      0.089,
    )
    if (female) {
      m.oval(dark, s * 0.365, -0.084, -0.122, 0.128, 0.224, 0.192, s * 0.12)
      if (hair !== 2) {
        m.ring(outfit === 0 ? evergreen : red, -0.199, 0.105, 0.058, 1.08, s * 0.401, -0.132)
        m.tuft(
          dark,
          [
            [s * 0.398, -0.18, -0.137],
            [s * 0.444, -0.304, -0.106],
            [s * 0.397, -0.431, -0.117],
          ],
          0.118,
          0.134,
        )
        m.tuft(
          light,
          [
            [s * 0.384, -0.217, -0.062],
            [s * 0.395, -0.293, 0.002],
            [s * 0.48, -0.387, -0.039],
          ],
          0.058,
          0.052,
        )
      } else {
        m.tuft(
          dark,
          [
            [s * 0.381, 0.005, -0.07],
            [s * 0.442, -0.154, -0.016],
            [s * 0.368, -0.316, -0.013],
          ],
          0.084,
          0.142,
        )
      }
    }
  }
  if (hair === 0) {
    for (let i = -2; i <= 2; i++) {
      const x = i * 0.12,
        z = 0.316 - 0.025 * i * i
      m.tuft(
        i % 2 ? dark : light,
        [
          [x - 0.051, 0.246, z - 0.034],
          [x, 0.21, z],
          [x + 0.032, 0.164 + 0.012 * cos(i * 3), z + 0.014],
          [x - 0.024, 0.14, z],
        ],
        0.076,
        0.068,
      )
    }
    for (const s of sides) m.oval(dark, s * 0.348, 0.124, 0.19, 0.09, 0.112, 0.098, -s * 0.45)
  } else if (hair === 1) {
    for (const s of sides) {
      m.tuft(
        dark,
        [
          [s * 0.134, 0.252, 0.277],
          [s * 0.289, 0.185, 0.237],
          [s * 0.377, 0.053, 0.144],
        ],
        0.083,
        0.094,
      )
      m.tuft(
        light,
        [
          [0.046, 0.249, 0.314],
          [s * 0.132, 0.191, 0.335],
          [s * 0.304, 0.12, 0.274],
        ],
        0.077,
        0.068,
      )
    }
  } else if (hair === 2) {
    for (let i = -2; i <= 2; i++) {
      const x = i * 0.129,
        z = 0.314 - i * i * 0.027
      m.tuft(
        i % 2 ? dark : light,
        [
          [x * 0.8, 0.31, z - 0.088],
          [x, 0.208, z],
          [x + 0.021, 0.134, z + 0.053],
        ],
        0.09,
        0.078,
      )
    }
  } else {
    m.tuft(
      dark,
      [
        [0.046, 0.236, 0.282],
        [-0.21, 0.181, 0.301],
        [-0.38, 0.075, 0.152],
      ],
      0.089,
      0.068,
    )
    m.tuft(
      light,
      [
        [0.096, 0.251, 0.264],
        [-0.036, 0.187, 0.361],
        [-0.28, 0.121, 0.302],
      ],
      0.078,
      0.073,
    )
    m.tuft(
      dark,
      [
        [0.072, 0.242, 0.288],
        [0.216, 0.211, 0.304],
        [0.345, 0.092, 0.216],
      ],
      0.085,
      0.069,
    )
  }
}

// A closed, faceted stone. A second alternating radius turns it into a star.
function gem(m, color, x, y, z, w, h, points = 4, inner = 1, turn = 0) {
  const p = [0, 0, w * 0.48, 0, 0, -w * 0.42],
    index = []
  for (let i = 0; i < points; i++) {
    const a = (i * 2 * PI) / points,
      r = i % 2 ? inner : 1
    p.push(w * r * sin(a), h * r * cos(a), 0)
    const j = 2 + i,
      k = 2 + ((i + 1) % points)
    index.push(0, k, j, 1, j, k)
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3))
  g.setIndex(index)
  g.computeVertexNormals()
  m.add(color, g.rotateZ(turn).translate(x, y, z))
}

function limitedCap(m, id, base) {
  if (id === 6) {
    // Flaring opera hat, rolled brim and a star on the velvet band.
    m.ring(0x231940, 0.265, 0.492, 0.091, 0.96)
    m.shape(base, [
      [0.253, 0.37],
      [0.315, 0.333],
      [0.489, 0.335],
      [0.587, 0.362],
      [0.617, 0.38],
      [0.632, 0.371],
      [0.633, 0],
    ])
    m.ring(0x352250, 0.627, 0.381, 0.047)
    m.ring(0xce1942, 0.338, 0.371, 0.119)
    m.ring(gold, 0.395, 0.365, 0.019)
    gem(m, gold, 0.154, 0.36, 0.345, 0.097, 0.098, 10, 0.5, -0.16)
  } else if (id === 7) {
    // The high crown and curved peak are separate from the winged badge.
    m.shape(base, [
      [0.226, 0.373],
      [0.314, 0.413],
      [0.4, 0.487],
      [0.449, 0.499],
      [0.485, 0.454],
      [0.502, 0.301],
      [0.51, 0],
    ])
    m.ring(0x152a3c, 0.273, 0.424, 0.107)
    m.ring(gold, 0.327, 0.437, 0.024)
    m.ring(gold, 0.442, 0.506, 0.024)
    m.oval(0x132837, 0, 0.218, 0.321, 0.338, 0.038, 0.207)
    m.oval(gold, 0, 0.396, 0.486, 0.063, 0.064, 0.023)
    for (const s of sides) {
      m.oval(gold, 0.334 * s, 0.273, 0.261, 0.035)
      m.tuft(
        gold,
        [
          [0.05 * s, 0.389, 0.488],
          [0.119 * s, 0.394, 0.463],
          [0.191 * s, 0.426, 0.439],
        ],
        0.024,
        0.018,
      )
    }
  } else {
    // A star of seven crystals on a silver circlet, visible from above too.
    m.ring(0x6a84dd, 0.261, 0.417, 0.095)
    m.ring(0xedfcff, 0.223, 0.417, 0.028)
    for (let i = 0; i < 7; i++) {
      const a = (i * PI * 2) / 7,
        x = 0.364 * sin(a),
        z = 0.364 * cos(a)
      const crystal = new T.OctahedronGeometry(1)
      crystal.setIndex(Array.from({ length: crystal.attributes.position.count }, (_, j) => j))
      m.add(
        i % 2 ? 0xa9edff : 0x53c1ff,
        crystal
          .scale(0.124, i === 0 ? 0.244 : 0.174, 0.073)
          .rotateX(0.248)
          .translate(0, i === 0 ? 0.422 : 0.389, 0.372)
          .rotateY(a),
      )
      m.oval(0xeafcff, x, 0.302, z, 0.061)
    }
    gem(m, 0x3550c1, 0, 0.321, 0.426, 0.061, 0.099)
  }
}

function cap(m, id, base) {
  if (id >= 6) return limitedCap(m, id, base)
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
    const arc = new T.CatmullRomCurve3(sections.map((v) => new T.Vector3(...v)))
    const fold = arc.getPoints((sections.length - 1) * (m.fine ? 3 : 2))
    const g = new T.LatheGeometry(
      fold.map(({ x, y }) => new T.Vector2(x, y)),
      m.fine ? 32 : 22,
    )
    const a = g.attributes.position
    for (let i = 0; i < a.count; i++) {
      const idx = i % fold.length
      const shift = fold[idx].z
      const u = idx / fold.length
      const bend = santa ? u * u * 2.5 : -u * 0.9
      const v = a.getX(i)
      a.setXYZ(i, shift + v * cos(bend), a.getY(i) - v * sin(bend), a.getZ(i) * 0.956 - 0.038 * u)
    }
    smooth(g, fold.length)
    m.add(base, g)
    m.shape(santa ? cream : red, [
      [0.209, 0.346, 0.354],
      [0.212, 0.389, 0.381],
      [0.226, 0.415, 0.404],
      [0.259, 0.43, 0.418],
      [0.302, 0.427, 0.415],
      [0.338, 0.404, 0.387],
      [0.351, 0.367, 0.368],
      [0.35, 0.312, 0.314],
    ])
    if (santa) {
      m.oval(cream, 0.445, 0.329, -0.033, 0.123)
    } else {
      m.oval(gold, -0.251, 0.621, -0.031, 0.074)
      m.oval(gold, 0.176, 0.265, 0.36, 0.052)
    }
  } else if (id === 2) {
    m.oval(base, 0, 0.325, -0.018, 0.427, 0.166, 0.409)
    m.ring(0x162451, 0.248, 0.412, 0.09)
    m.oval(0x162451, 0, 0.207, 0.332, 0.291, 0.038, 0.135)
    m.oval(gold, 0, 0.291, 0.412, 0.067, 0.067, 0.014)
  } else if (id === 3) {
    m.ring(cream, 0.286, 0.395, 0.153)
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
  const skin = female ? 0xffc798 : 0xffbd86
  const color = hairColors[hair]
  const blush = new T.Color(0xf8736b)
  const cheek = new T.SphereGeometry(1, m.fine ? 48 : 30, m.fine ? 30 : 18)
  const p = cheek.attributes.position
  for (let i = 0; i < p.count; i++) {
    const h = p.getY(i)
    // Round cheeks, a gentle chin and a broad forehead. The colour is baked
    // into the mesh so the rosy tint can't float away from a turning head.
    const soft = Math.exp(-(((h + 0.34) / 0.32) ** 2))
    p.setXYZ(i, 0.418 * p.getX(i) * (1 + 0.037 * soft), 0.379 * h, 0.389 * p.getZ(i) * (1 + 0.028 * soft))
  }
  m.add(skin, smooth(cheek, cheek.parameters.widthSegments + 1), (c, x, y, z) => {
    if (z > 0) c.lerp(blush, 0.82 * Math.exp(-(((abs(x) - 0.249) / 0.084) ** 2 + ((y + 0.073) / 0.054) ** 2)))
    c.multiplyScalar(1 - 0.29 * Math.exp(-(((y - 0.24) / 0.103) ** 2)))
  })
  hairStyle(m, hair, color, female, outfit)
  for (const s of sides) {
    m.oval(skin, s * 0.415, -0.049, 0.041, 0.062, 0.081, 0.063)
    m.oval(0xee906c, s * 0.438, -0.047, 0.082, 0.029, 0.048, 0.024)
    if (female) m.oval(gold, s * 0.438, -0.12, 0.076, 0.024)
    const brow = beard ? color : new T.Color(color).multiplyScalar(0.48)
    m.tuft(
      brow,
      [
        [s * 0.093, 0.105, 0.369],
        [s * 0.161, 0.115, 0.345],
        [s * 0.206, 0.096, 0.316],
      ],
      beard ? 0.023 : 0.012,
      beard ? 0.024 : 0.014,
    )
  }
  cap(m, outfit, suits[outfit][0])
  if (beard) {
    const root = new T.Color(color).multiplyScalar(0.9)
    m.oval(root, 0, -0.234, 0.175, 0.352, 0.216, 0.246)
    for (const s of sides) {
      m.tuft(
        color,
        [
          [s * 0.352, -0.024, 0.168],
          [s * 0.34, -0.142, 0.181],
          [s * 0.19, -0.315, 0.177],
        ],
        0.083,
        0.102,
      )
      m.tuft(
        color,
        [
          [s * 0.317, -0.144, 0.224],
          [s * 0.246, -0.265, 0.245],
          [s * 0.107, -0.421, 0.211],
        ],
        0.102,
        0.117,
      )
      m.tuft(
        color,
        [
          [s * 0.167, -0.185, 0.297],
          [s * 0.145, -0.307, 0.323],
          [s * 0.038, -0.438, 0.263],
        ],
        0.109,
        0.087,
      )
      // Raised curled moustache ends leave the smile visible in between.
      m.tuft(
        cream,
        [
          [0, -0.086, 0.386],
          [s * 0.105, -0.124, 0.403],
          [s * 0.209, -0.155, 0.355],
          [s * 0.277, -0.109, 0.291],
        ],
        0.063,
        0.073,
      )
    }
    m.tuft(
      color,
      [
        [0, -0.236, 0.329],
        [-0.014, -0.367, 0.329],
        [0.046, -0.46, 0.236],
      ],
      0.112,
      0.09,
    )
  }
  const corner = beard ? -0.164 : -0.129
  const mouth = beard ? 0.419 : 0.376
  const smile = Array.from({ length: 5 }, (_, i) => {
    const u = (i - 2) / 2
    return [0.047 * u, corner - 0.019 * (1 - u * u), mouth - 0.003 * u * u]
  })
  m.cord(0x692e35, 0.01, smile)
  for (const s of [0, 4]) m.oval(0x692e35, ...smile[s], 0.01)
  m.oval(
    beard ? 0xff856b : 0xffa37c,
    0,
    -0.071,
    0.391,
    beard ? 0.073 : 0.028,
    beard ? 0.06 : 0.022,
    beard ? 0.061 : 0.02,
  )
  m.finish()
  const eyes = pivot(head, 0, 0.005, 0.361)
  const e = mold(eyes, [mat[0]])
  const iris = new T.Color(0x875146)
  for (const s of sides) {
    const x = s * 0.159
    const eye = new T.SphereGeometry(1, m.fine ? 20 : 12, m.fine ? 14 : 8)
    eye
      .scale(0.046, 0.061, 0.022)
      .rotateY(s * 0.376)
      .translate(x, 0, 0.003)
    e.add(coal, eye, (c, x, y) => c.lerp(iris, clamp01((-y - 0.014) * 22)))
    e.oval(0xfffbee, x - 0.012, 0.023, 0.022 + s * 0.005, 0.013, 0.015, 0.008)
    e.oval(0xffdcaa, x + 0.012, -0.028, 0.022 - s * 0.005, 0.006)
  }
  e.finish()
  return eyes
}

function limitedJacket(m, id, w, waist) {
  if (id === 6) {
    m.shape(0xbd194c, [
      [-0.096, 0, 0, -0.36],
      [-0.082, 0.298, 0.099, -0.326],
      [0.004, 0.384, 0.167, -0.267],
      [0.215, 0.354, 0.176, -0.184],
      [0.395, 0.318, 0.172, -0.129],
      [0.471, 0.21, 0.135, -0.071],
      [0.484, 0],
    ])
    m.ring(0x2d1a43, 0.021, w + 0.009, 0.056, 0.882)
    m.ring(0xce1942, 0.157, waist + 0.016, 0.058, 0.86)
    m.oval(cream, 0, 0.352, 0.213, 0.105, 0.16, 0.038)
    for (const s of sides) {
      m.tuft(
        0x25173d,
        [
          [0.188 * s, 0.454, 0.136],
          [0.121 * s, 0.33, 0.219],
          [0.019 * s, 0.193, 0.26],
        ],
        0.065,
        0.036,
      )
      m.oval(0xe92047, 0.084 * s, 0.388, 0.262, 0.086, 0.064, 0.041, s * 0.29)
    }
    m.oval(gold, 0, 0.387, 0.294, 0.041)
    gem(m, gold, 0, 0.155, 0.273, 0.061, 0.062, 10, 0.52)
  } else if (id === 7) {
    m.ring(0x182737, 0.028, w + 0.008, 0.048, 0.88)
    m.cord(gold, 0.01, [
      [0.064, 0.173, 0.255],
      [0.149, 0.119, 0.222],
      [0.222, 0.11, 0.182],
      [0.276, 0.17, 0.093],
    ])
    for (const s of sides) {
      m.tuft(
        0x123d40,
        [
          [0.212 * s, 0.469, 0.14],
          [0.126 * s, 0.372, 0.216],
          [0.014 * s, 0.264, 0.251],
        ],
        0.064,
        0.044,
      )
      for (const y of [0.173, 0.28]) m.oval(gold, 0.076 * s, y, 0.249, 0.027)
    }
    gem(m, 0xcf1e37, 0, 0.395, 0.25, 0.046, 0.087)
    m.oval(gold, 0.213, 0.159, 0.177, 0.055, 0.055, 0.036)
    m.oval(cream, 0.216, 0.159, 0.196, 0.042, 0.042, 0.023)
    m.cord(boot, 0.006, [
      [0.216, 0.185, 0.217],
      [0.216, 0.159, 0.22],
      [0.237, 0.149, 0.216],
    ])
  } else {
    m.ring(0xe9fcff, 0.012, w + 0.026, 0.084, 0.89)
    m.ring(0x6777cb, 0.174, waist + 0.015, 0.066, 0.89)
    m.shape(0x9cdfff, [
      [0.2, 0.245, 0.14],
      [0.262, 0.381, 0.25],
      [0.341, 0.356, 0.25],
      [0.422, 0.319, 0.238],
      [0.473, 0.304, 0.236],
      [0.505, 0],
    ])
    for (const s of sides)
      m.tuft(
        0xf3fdff,
        [
          [s * 0.33, 0.354, 0.026],
          [s * 0.241, 0.411, 0.163],
          [s * 0.127, 0.382, 0.24],
          [0, 0.312, 0.269],
        ],
        0.07,
        0.061,
      )
    gem(m, 0x3874ec, 0, 0.326, 0.276, 0.068, 0.104)
    gem(m, 0xc7faff, 0, 0.341, 0.305, 0.029, 0.041)
  }
}

function jacket(torso, mat, id, female) {
  const [coat, cuff] = suits[id]
  const m = mold(torso, mat)
  const skirt = id === 8 || (female && id !== 5)
  const w = skirt ? 0.333 : 0.302
  const waist = skirt ? 0.289 : 0.284
  // The seat of the trousers meets the cushion even behind the hip joints.
  m.oval(suits[id][3], 0, -0.01, -0.026, 0.242, 0.09, 0.183)
  // The waist narrows at the belt, then swells over the shoulders.
  m.shape(
    coat,
    [
      [-0.018, 0],
      [-0.016, w - 0.045, (w - 0.045) * 0.87],
      [0.005, w - 0.008, w * 0.84],
      [0.038, w, w * 0.861],
      [0.087, w - 0.004, w * 0.846],
      [0.15, waist - 0.005, 0.244],
      [0.221, waist, 0.25],
      [0.306, 0.275, 0.245],
      [0.395, 0.266, 0.226],
      [0.451, 0.245, 0.211],
      [0.51, 0.178, 0.164],
      [0.536, 0],
    ],
    (c, x, y) => c.multiplyScalar(1 - 0.39 * clamp01((y - 0.312) * 5.5) - 0.18 * clamp01((0.094 - y) * 11)),
  )
  if (id <= 1) {
    m.ring(cuff, 0.026, w + 0.01, 0.083, 0.887)
    m.tuft(
      cuff,
      [
        [0, 0.049, 0.249],
        [0, 0.243, 0.247],
        [0, 0.42, 0.208],
        [0, 0.484, 0.16],
      ],
      0.04,
      0.023,
    )
    m.ring(boot, 0.158, waist + 0.018, 0.096, 0.87)
    // Rectangular gilt buckle surrounding a leather centre.
    m.shape(gold, [
      [0.095, 0.063, 0.008, 0.27],
      [0.098, 0.078, 0.012, 0.27],
      [0.11, 0.086, 0.013, 0.27],
      [0.203, 0.086, 0.013, 0.27],
      [0.218, 0.077, 0.011, 0.27],
      [0.221, 0.061, 0.006, 0.27],
    ])
    m.shape(chocolate, [
      [0.122, 0.046, 0.004, 0.281],
      [0.127, 0.055, 0.006, 0.281],
      [0.188, 0.055, 0.006, 0.281],
      [0.193, 0.046, 0.004, 0.281],
    ])
    m.oval(gold, 0.039, 0.158, 0.287, 0.031, 0.009, 0.008)
    if (id === 1) {
      for (const s of sides)
        m.tuft(
          red,
          [
            [s * 0.212, 0.466, 0.114],
            [s * 0.157, 0.421, 0.188],
            [s * 0.081, 0.352, 0.243],
          ],
          0.07,
          0.055,
        )
    }
    for (const y of [0.281, 0.372]) m.oval(gold, 0, y, y > 0.31 ? 0.249 : 0.264, 0.028)
  } else if (id === 2) {
    m.ring(cuff, 0.018, w + 0.009, 0.06, 0.865)
    for (const s of sides) {
      m.tuft(
        cuff,
        [
          [s * 0.203, 0.466, 0.141],
          [s * 0.117, 0.411, 0.207],
          [s * 0.059, 0.306, 0.234],
        ],
        0.068,
        0.033,
      )
      for (let i = 0; i < (s === 1 ? 1 : 2); i++) m.oval(gold, s * 0.088, 0.133 + 0.116 * i, 0.241, 0.027)
    }
    m.cord(chocolate, 0.026, [
      [-0.16, 0.49, 0.129],
      [-0.104, 0.383, 0.224],
      [0.008, 0.304, 0.254],
      [0.176, 0.175, 0.219],
    ])
    m.shape(chocolate, [
      [0.001, 0.083, 0.043, 0.212, 0.215],
      [0.011, 0.118, 0.075, 0.212, 0.215],
      [0.028, 0.13, 0.078, 0.212, 0.215],
      [0.168, 0.13, 0.078, 0.212, 0.215],
      [0.182, 0.112, 0.064, 0.212, 0.215],
    ])
    m.shape(0xbd5e20, [
      [0.082, 0.089, 0.051, 0.236, 0.215],
      [0.105, 0.121, 0.069, 0.235, 0.215],
      [0.121, 0.132, 0.075, 0.224, 0.215],
      [0.182, 0.132, 0.08, 0.215, 0.215],
      [0.205, 0.106, 0.062, 0.215, 0.215],
      [0.22, 0, 0, 0.215, 0.215],
    ])
    m.oval(gold, 0.225, 0.11, 0.306, 0.025, 0.025, 0.01)
  } else if (id === 3) {
    // Curved bib and a short waist pocket follow the apron, not a flat quad.
    m.shape(cream, [
      [0.027, 0.141, 0.039, 0.23],
      [0.031, 0.191, 0.054, 0.22],
      [0.052, 0.205, 0.066, 0.22],
      [0.101, 0.214, 0.071, 0.217],
      [0.246, 0.178, 0.072, 0.21],
      [0.351, 0.132, 0.07, 0.19],
      [0.371, 0.105, 0.07, 0.17],
    ])
    m.ring(cream, 0.179, 0.3, 0.048, 0.87)
    for (const s of sides) {
      m.cord(cream, 0.026, [
        [s * 0.167, 0.484, 0.132],
        [s * 0.116, 0.405, 0.211],
        [s * 0.11, 0.303, 0.239],
      ])
      m.oval(gold, s * 0.109, 0.329, 0.242, 0.018)
    }
    m.tuft(
      red,
      [
        [0.14, 0.474, 0.184],
        [0.082, 0.407, 0.22],
        [-0.013, 0.352, 0.264],
      ],
      0.048,
      0.032,
    )
    m.shape(0xf8dfb7, [
      [0.057, 0.062, 0.011, 0.274],
      [0.077, 0.102, 0.019, 0.273],
      [0.147, 0.102, 0.016, 0.279],
      [0.154, 0.096, 0.013, 0.277],
    ])
  } else if (id === 4) {
    m.ring(cuff, 0.021, w + 0.014, 0.069, 0.881)
    m.ring(0x4a1d57, 0.157, waist + 0.019, 0.046, 0.865)
    for (const s of sides) m.oval(cuff, s * 0.071, 0.401, 0.217, 0.091, 0.072, 0.047, s * 0.25)
    m.oval(gold, 0, 0.394, 0.255, 0.038)
    m.oval(gold, 0, 0.274, 0.251, 0.028)
  } else if (id >= 6) {
    limitedJacket(m, id, w, waist)
  } else {
    for (let i = 0; i < 3; i++) m.ring(coat, 0.093 + i * 0.126, 0.322 - i * 0.012, 0.144, 0.884)
    m.ring(cuff, 0.029, w + 0.011, 0.055, 0.88)
    m.oval(cuff, 0, 0.209, 0.264, 0.018, 0.202, 0.026)
    m.cord(0xff9724, 0.056, [
      [-0.101, 0.506, 0.178],
      [-0.116, 0.417, 0.244],
      [-0.151, 0.179, 0.261],
    ])
    m.oval(0xffae33, -0.155, 0.182, 0.261, 0.058, 0.026, 0.052)
  }
  const trim = id === 5 ? 0xff982c : id === 3 ? red : id === 2 ? 0x142950 : cream
  m.ring(trim, 0.488, 0.264, 0.109, 0.927)
  if (id === 0)
    for (const s of sides) {
      m.tuft(
        cream,
        [
          [s * 0.218, 0.481, 0.054],
          [s * 0.164, 0.462, 0.171],
          [s * 0.036, 0.4, 0.231],
        ],
        0.06,
        0.055,
      )
    }
  m.finish()
}

function limbs(torso, mat, id, s) {
  const [coat, cuff, glove, trouser, shoe] = suits[id]
  const arm = pivot(torso, s * 0.252, 0.415)
  const a = mold(arm, mat)
  a.shape(coat, [
    [-0.28, 0.085, 0.08, 0.027],
    [-0.213, 0.106, 0.11, 0.017],
    [-0.149, 0.11, 0.113, 0.004],
    [-0.074, 0.116, 0.112, -0.003],
    [-0.022, 0.114, 0.111],
    [0.021, 0.102, 0.101],
    [0.057, 0.075, 0.071],
    [0.074, 0.047, 0.04],
    [0.083, 0],
  ])
  // Soft mitten body, curved finger pads, a separate thumb, and a deep cuff.
  a.shape(glove, [
    [-0.476, 0.024, 0.022, 0.051],
    [-0.457, 0.071, 0.072, 0.05],
    [-0.426, 0.093, 0.097, 0.048],
    [-0.37, 0.1, 0.108, 0.043],
    [-0.323, 0.089, 0.091, 0.04],
    [-0.274, 0.078, 0.08, 0.032],
  ])
  a.tuft(
    glove,
    [
      [0, -0.32, 0.083],
      [-s * 0.045, -0.346, 0.133],
      [-s * 0.086, -0.387, 0.12],
    ],
    0.047,
    0.047,
  )
  for (let i = -1; i <= 1; i++)
    a.oval(glove, -s * 0.032, -0.432, 0.057 + i * 0.046, 0.057, 0.038, 0.038, s * 0.09)
  a.ring(cuff, -0.266, 0.12, 0.095, 1, 0, 0.026)
  a.ring(id === 3 ? 0xedc89c : cuff, -0.306, 0.113, 0.026, 1, 0, 0.032)
  if (id === 6 || id === 7) a.ring(gold, -0.234, 0.121, 0.021, 1, 0, 0.023)
  a.finish()
  const leg = pivot(torso, s * 0.135, 0)
  const shin = pivot(torso, s * 0.135, 0)
  for (const part of [leg, shin]) {
    const l = mold(part, mat)
    l.add(trouser, new T.CapsuleGeometry(0.097, 0.127, 3, l.fine ? 16 : 10).translate(0, -0.069, 0))
    if (id === 1) l.ring(red, -0.052, 0.106, 0.048)
    l.finish()
  }
  const foot = pivot(torso, s * 0.135, 0)
  const f = mold(foot, mat)
  // Continuous smooth vamp over a separate outsole, widened at the front.
  f.shape(shoe, [
    [0.031, 0.102, 0.158, 0.054],
    [0.049, 0.122, 0.18, 0.058],
    [0.083, 0.122, 0.182, 0.057],
    [0.113, 0.118, 0.174, 0.052],
    [0.145, 0.112, 0.145, 0.034],
    [0.162, 0.105, 0.119, 0.014],
    [0.191, 0.106, 0.107, 0.001],
    [0.238, 0.109, 0.11],
    [0.241, 0],
  ])
  f.ring(0x271828, 0.025, 0.124, 0.05, 1.51, 0, 0.057)
  f.ring(0x764332, 0.051, 0.125, 0.019, 1.478, 0, 0.056)
  f.ring(id === 0 ? 0x67384a : cuff, 0.219, 0.117, 0.056)
  if (id === 0 || id === 2 || id === 7) {
    f.oval(0xbc7931, s * 0.114, 0.216, 0.016, 0.009, 0.02, 0.026)
  }
  f.finish()
  return { arm, leg, shin, foot, s }
}

// One cycle is two steps. During stance, the toe moves backwards at exactly
// the amount travelled by the character. During recovery, bring it forward
// in a shallow arc. Speed only changes the lift and stance fraction.
const cycle = 1.56
function pose({ arm, leg, shin, foot, s }, phase, walk, run, air, fall, wave, hip, t, seat, held) {
  const p = ((phase + (s === 1 ? 0.5 : 0)) % 1) - 0.5
  const contact = 0.394 - 0.108 * run
  const swing = (p + (p < 0 ? 1 : 0) - contact * 0.5) / (1 - contact)
  const grounded = abs(p) <= contact * 0.5
  let z = -cycle * p
  let lift = 0
  let pitch = 0
  if (!grounded) {
    const u = swing
    const arch = sin(PI * u) ** 2
    z = cycle * (u * u * (3 - 2 * u) - u * (1 - contact) - contact * 0.5)
    lift = arch * (0.106 + 0.057 * run)
    pitch = arch * (0.36 - 0.63 * u)
  }
  z = z * walk * (1 - air) + air * s * (0.224 - 0.083 * fall)
  pitch = pitch * walk * (1 - air) + air * (s < 0 ? 0.76 : -0.25)
  lift = lift * walk * (1 - air) + air * (s < 0 ? 0.081 : 0.163) * (1 - 0.58 * fall)
  const ankle = 0.161 + lift + abs(pitch) * 0.059
  // Solve two links in the sagittal plane. The knee folds on recovery
  // and extends as the boot meets the snow, without sliding the planted toe.
  const reach = Math.hypot(hip - ankle, z)
  const aim = Math.atan2(z, hip - ankle)
  const bend = Math.acos(min(1, reach / 0.335)) * max(walk, air)
  const length = (0.5 * reach) / cos(bend)
  // Blend joint angles rather than moving detached boots. The thigh rests
  // horizontally with its underside at y=.35, and the shin clears the edge
  // of the seat at z=.14 even when the foot swings back.
  const free = 1 - seat - held
  const kick = seat ? sin(t * 3.3) * s : 0
  const dangle = held ? sin(t * 3.71 + 0.51) * s : 0
  const thigh = (aim + bend) * free + seat * (PI / 2 + 0.024) + held * (0.184 + 0.218 * dangle)
  const calf = (aim - bend) * free + seat * (0.28 + 0.171 * kick) + held * (-0.193 + 0.262 * dangle)
  const upper = length * free + 0.208 * seat + 0.164 * held
  const lower = length * free + 0.162 * seat + 0.164 * held
  pitch = pitch * free - seat * (0.238 + 0.138 * kick) + held * (0.394 - 0.148 * dangle)
  leg.position.z = 0.074 * seat
  leg.rotation.x = -thigh
  shin.rotation.x = -calf
  shin.position.y = -upper * cos(thigh)
  shin.position.z = leg.position.z + upper * sin(thigh)
  leg.scale.y = upper / 0.168
  shin.scale.y = lower / 0.168
  foot.position.set(
    s * 0.135,
    shin.position.y - lower * cos(calf) - 0.161 * cos(pitch),
    shin.position.z + lower * sin(calf) - 0.161 * sin(pitch),
  )
  foot.rotation.x = pitch

  const hello = s === 1 ? wave * (1 - held) : 0
  arm.rotation.order = 'ZXY'
  const roll =
    free * (0.184 + 0.109 * walk + air * 0.98) - seat * 0.241 + held * (0.348 + 0.094 * sin(3.71 * t + 0.82))
  const reachArm = free * (z * 2.28 - 0.082) - seat * 0.808 + held * (-0.056 - 0.317 * dangle)
  arm.rotation.z = s * (roll * (1 - hello) + hello * (2.264 + 0.26 * sin(13 * t)))
  arm.rotation.x = reachArm * (1 - hello) - 0.195 * hello
}

export function makePerson(look = {}, hero = false, fine = hero) {
  const outfit = look.outfit ?? 0
  const gender = look.gender ?? 1
  const hair = look.hair ?? 0
  const materials = [new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.68 })]
  materials[0].userData.fine = fine
  if (hero) materials.push(outline(0xffeda6, 0.042, 1.88, 1), outline(0x563038, 0.012, 0.66, 2))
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
  function update(t, { stride = 0, speed = 0, air = false, vy = 0, wave = 0, seated = 0, lift = 0 } = {}) {
    const dt = min(0.12, max(0, t - last))
    last = t
    const smooth = 1 - Math.exp(-23 * dt)
    amount += (min(1, speed / 1.1) - amount) * smooth
    jump += (Number(air) - jump) * smooth
    greeting += (wave - greeting) * smooth
    const run = min(1, max(0, (speed - 2) * 0.34))
    const phase = stride / cycle
    const bob = cos(4 * PI * phase)
    const swing = sin(2 * PI * phase)
    const fall = min(1, max(0, -vy * 0.26))
    const idle = sin(t * 2.94 + offset) * (1 - amount) * (1 - jump)
    const held = clamp01(lift)
    const seat = clamp01(seated) * (1 - held)
    const free = 1 - seat - held
    const hip = 0.45 + free * (0.006 * idle + (0.022 + 0.017 * run) * (bob - 0.44) * amount * (1 - jump))
    // Swing from the grip at head height, not from the feet.
    const sway = held * 0.093 * sin(3.71 * t)
    torso.position.set(0.839 * sin(sway), hip + 0.839 * (1 - cos(sway)), 0)
    torso.rotation.z = sway
    torso.rotation.y = 0.066 * swing * amount * free

    head.rotation.y = -torso.rotation.y * 0.69 + 0.038 * sin(1.7 * t + offset)
    head.rotation.x = -0.217 + 0.068 * amount + 0.026 * idle + 0.101 * jump * (fall - 0.5)
    head.rotation.z = 0.026 * amount * swing + 0.07 * greeting + 0.018 * idle
    head.rotation.x += 0.059 * seat + 0.123 * held
    head.rotation.z -= 0.77 * sway
    const blink = abs(((t + 0.51 * offset) % 4.09) - 2.9)
    eyes.scale.y = 1 - 0.968 * max(0, 1 - blink * 12)
    for (const limb of arms) pose(limb, phase, amount, run, jump, fall, greeting, hip, t, seat, held)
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
