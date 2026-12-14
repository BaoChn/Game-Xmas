import { Color } from 'three'

const { abs, cos, exp, sin } = Math
const clamp = (x) => Math.min(1, Math.max(0, x))
const gaussian = (x, w) => exp(-(x * x) / (w * w))
const cream = new Color(0xf4dbb7)
const milk = new Color(0xfff9ee)
const cocoa = new Color(0x543335)
const smoke = new Color(0x706d80)
const lilac = new Color(0xada9bf)

// Coordinates here are local to the skull, before scaling to a breed's proportions.
function sealPoint(x, y, z) {
  const a = abs(x)
  const cheek = gaussian(a - 13, 11) * gaussian(y + 1, 9)
  const border = y + 0.016 * x * x - 5 * cheek
  const front = clamp((z - 4) * 0.097)
  const mask = front * clamp((22 - border) * 0.075) * clamp((31 - a) * 0.152) * clamp((y + 26) * 0.123)
  const c = cream.clone().lerp(cocoa, 1 - (1 - mask) ** 2)
  c.multiplyScalar(1 + 0.13 * gaussian(y - 21, 9) - 0.27 * cheek * front)
  c.r = Math.min(1, c.r)
  return c
}

function bicolor(x, y, z) {
  const a = abs(x)
  const near = clamp((z + 6) * 0.1)
  const blaze = 16 - 1.49 * a + 0.012 * a * a
  const whiskers = -10 + 0.072 * a + 1.25 * sin(a * 0.39)
  const white = clamp((Math.max(blaze, whiskers) - y) * 0.53)
  const c = smoke.clone().lerp(lilac, 0.64 * gaussian(y - 19, 11))
  c.lerp(milk, white * near)
  return c.multiplyScalar(1 - 0.26 * gaussian(a - 14, 9) * gaussian(y, 7) * near)
}

function curls(x, y, z) {
  const a = abs(x)
  const wave = cos(0.96 * y + 0.17 * x + 0.92 * sin(0.78 * x) + 0.8 * cos(z))
  const c = lilac.clone().lerp(smoke, clamp(0.24 + 0.22 * wave + 0.38 * gaussian(y - 16, 6)))
  c.lerp(milk, clamp((z - 11) * 0.15) * clamp((-y - 6 - 0.28 * a + 0.8 * wave) * 0.14))
  return c
}

// The same rig is shared, but ear placement, face, iris size, body build, points,
// mittens and the profile of the tail are specific to each coat.
const orange = {
  name: 'orange',
  torso: 0xffab58,
  bib: 0xfff4db,
  muzzle: 0xfff4db,
  paw: 0xfff4db,
  ear: 0xffab58,
  inner: 0xff9d89,
  rim: 0xfff4db,
  nose: 0xc95f59,
  iris: 0x54c9aa,
  irisDeep: 0x103e45,
  brow: 0x6f2e1c,
  faceScale: [1, 1, 1],
  bodyWidth: 1,
  earSize: [13, 29],
  earAngle: 0.12,
  eyeSize: [1, 1],
  tilt: 0,
  tailSize: 7.7,
}
const coats = {
  orange,
  siamese: {
    ...orange,
    name: 'siamese',
    pattern: sealPoint,
    torso: 0xf6d7b1,
    bib: 0xffefd9,
    muzzle: 0x8d6256,
    paw: 0x492d30,
    ear: 0x482932,
    inner: 0xb46e76,
    rim: 0x784b4c,
    nose: 0x301923,
    iris: 0x57dbff,
    irisDeep: 0x1359c9,
    brow: 0x311922,
    faceScale: [0.942, 0.936, 1],
    bodyWidth: 0.82,
    earSize: [12.5, 33.5],
    earAngle: 0.045,
    eyeSize: [1.1, 0.966],
    tilt: 0.145,
    tailSize: 5.33,
  },
  ragdoll: {
    ...orange,
    name: 'ragdoll',
    pattern: bicolor,
    torso: 0xdad9dd,
    bib: 0xfff9ef,
    paw: 0xfffaf1,
    muzzle: 0xfffbf2,
    ear: 0x6b6476,
    rim: 0xe0d9db,
    inner: 0xe69b9f,
    iris: 0x78d8ff,
    irisDeep: 0x173fab,
    brow: 0x47343d,
    faceScale: [1.055, 1, 1],
    bodyWidth: 1.13,
    earSize: [14, 28],
    earAngle: 0.092,
    eyeSize: [1.03, 1.04],
    tilt: 0.07,
    tailSize: 10.4,
  },
  devon: {
    ...orange,
    name: 'devon',
    pattern: curls,
    torso: 0xafa8be,
    bib: 0xe5dfdc,
    muzzle: 0xeee2dc,
    paw: 0xe4dbda,
    ear: 0x8d829b,
    rim: 0xd8c8d2,
    inner: 0xe99894,
    iris: 0xe8f565,
    irisDeep: 0x2f8452,
    brow: 0x4c3943,
    faceScale: [0.917, 0.92, 1],
    bodyWidth: 0.8,
    earSize: [17.6, 39],
    earAngle: 0.365,
    eyeSize: [1.16, 1.1],
    tilt: 0.14,
    tailSize: 4.65,
  },
}

export function catCoat(name) {
  return coats[name] || orange
}
