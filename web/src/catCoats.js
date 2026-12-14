import { Color } from 'three'

const { abs, cos, exp } = Math
const clamp = (x) => Math.min(1, Math.max(0, x))
const gaussian = (x, w) => exp(-(x * x) / (w * w))
const cream = new Color(0xffe2bb)
const milk = new Color(0xfff9ee)
const cocoa = new Color(0x824934)
const muzzle = new Color(0x56302a)
const smoke = new Color(0x5c6884)
const lilac = new Color(0xa5b2cc)

// Coordinates here are local to the skull, before scaling to a breed's proportions.
function sealPoint(x, y, z) {
  const a = abs(x)
  const front = clamp((z - 1) * 0.17)
  // A broad seal point, scalloped between the eyes at the brow.
  const lobe = ((a - 12) / 17.5) ** 2 + ((y + 1.1) / 16.7) ** 2
  const chin = (x / 19) ** 2 + ((y + 10.5) / 14.5) ** 2
  const mask = front * clamp((1.19 - Math.min(lobe, chin)) * 3.6)
  const c = cream.clone().lerp(cocoa, mask)
  const mouth = (x / 11.6) ** 2 + ((y + 9) / 8.7) ** 2
  return c.lerp(muzzle, clamp((1.16 - mouth) * 2.5) * mask)
}

function bicolor(x, y, z) {
  const a = abs(x)
  const near = clamp((z + 9) * 0.13)
  const blaze = 17 - 1.62 * a + 0.014 * a * a - 1.1 * gaussian(a - 7, 4)
  const white = clamp((Math.max(blaze, -10.3 + 0.075 * a) - y) * 0.9)
  const c = smoke.clone().lerp(lilac, 0.48 * gaussian(y - 21, 14))
  return c.lerp(milk, white * near)
}

function curls(x, y, z) {
  const a = abs(x)
  const c = lilac.clone().lerp(smoke, 0.35)
  const forehead = clamp((y - 14 - 0.2 * a - 1.3 * cos(0.56 * x)) * 0.74)
  const side = clamp((a - 23) * 0.18) * gaussian(y - 3 - 0.03 * (a - 29) ** 2, 2.4)
  c.lerp(smoke, 0.55 * Math.max(forehead, side))
  const chin = -10 + 7 * gaussian(x, 10) + 0.084 * a
  c.lerp(milk, clamp((z - 2) * 0.17) * clamp((chin - y) * 0.75))
  return c
}

// The same rig is shared, but ear placement, face, iris size, body build, points,
// mittens and the profile of the tail are specific to each coat.
const orange = {
  name: 'orange',
  torso: 0xffaa4e,
  bib: 0xfff4db,
  paw: 0xfff4db,
  ear: 0xffaa4e,
  inner: 0xff9d89,
  rim: 0xfff4db,
  nose: 0xdc665e,
  iris: 0x54c9aa,
  irisDeep: 0x103e45,
  faceScale: [1, 1, 1],
  bodyWidth: 1,
  earSize: [12.8, 29],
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
    torso: 0xffe2bb,
    bib: 0xffefd9,
    paw: 0x5e3833,
    ear: 0x5c3532,
    inner: 0xb46e76,
    rim: 0x784b4c,
    nose: 0xbb6863,
    iris: 0x56dfff,
    irisDeep: 0x1172d5,
    faceScale: [0.97, 0.99, 1],
    bodyWidth: 0.94,
    earSize: [12.4, 30.5],
    earAngle: 0.045,
    eyeSize: [1.075, 1.055],
    tilt: 0.05,
    tailSize: 6.8,
  },
  ragdoll: {
    ...orange,
    name: 'ragdoll',
    pattern: bicolor,
    torso: 0xb4bfd6,
    bib: 0xfff9ef,
    paw: 0xfffaf1,
    ear: 0x59627d,
    rim: 0xe0d9db,
    inner: 0xe69b9f,
    iris: 0x78d8ff,
    irisDeep: 0x173fab,
    faceScale: [1.04, 1.01, 1],
    bodyWidth: 1.065,
    earSize: [13.1, 28],
    earAngle: 0.092,
    eyeSize: [1.03, 1.04],
    tilt: 0.035,
    tailSize: 10.4,
  },
  devon: {
    ...orange,
    name: 'devon',
    pattern: curls,
    torso: 0x8f99b2,
    bib: 0xf5f1e8,
    paw: 0xf0ece3,
    ear: 0x74809d,
    rim: 0xd8c8d2,
    inner: 0xe99894,
    iris: 0xc1e879,
    irisDeep: 0x2f8452,
    faceScale: [0.967, 0.953, 1],
    bodyWidth: 0.93,
    earSize: [16, 38],
    earAngle: 0.29,
    eyeSize: [1.09, 1.06],
    tilt: 0.06,
    tailSize: 5.65,
  },
}

export function catCoat(name) {
  return coats[name] || orange
}
