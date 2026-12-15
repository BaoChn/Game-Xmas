import * as T from 'three'
import { makeVillage } from './village'
import { makeSquare } from './square'
import { makeIsland } from './island'
import { makeInterior } from './interior'

// x,z in model units. A building's interaction point is on the pavement,
// separate from its projected marker and its solid footprint.
function spot(id, name, at, stand, height) {
  return { id, name, at, stand, height }
}
export const townSpots = [
  spot('door', '进入小屋', [-9.25, -2.1], [-5.94, -2.1], 2.75),
  spot('clock', '敲响钟楼', [-8.9, -8.9], [-5.96, -5.96], 6.15),
  spot('arch', '蓝拱礼堂', [-9.25, 4.15], [-5.95, 4.15], 2.6),
  spot('post', '雪松邮局', [-2.1, -9.25], [-2.1, -5.95], 2.75),
  spot('bakery', '姜饼面包房', [4.1, -9.25], [4.1, -5.94], 2.5),
  spot('pine', '点亮树灯', [0, 0], [2.9, 2.4], 4.35),
  spot('stall', '圣诞市集', [8.64, 1.72], [8.64, 2.82], 1.62),
  spot('man', '问候雪人', [-0.7, 8.3], [0.3, 6.76], 1.85),
  spot('little', '和小雪说话', [1.5, 8.3], [1.7, 6.76], 1.2),
  spot('leftLamp', '左路灯', [2.9, 7.4], [3.95, 7.4], 2),
  spot('rightLamp', '右路灯', [7.4, 2.9], [7.4, 3.95], 2),
  spot('leftWall', '左壁灯', [-6.72, -4.1], [-5.91, -4.1], 2),
  spot('rightWall', '右壁灯', [-6.72, 0], [-5.91, 0], 2),
  spot('sleigh', '雪橇派送', [-6, -6], [5.35, 5.35], 12),
  spot('train', '环镇列车', [10, 13.6], [7.8, 11.35], 0.9),
]
export const townBlocks = [
  [7.32, 0.1, 9.96, 1.96],
  [-11.43, 9.03, -6.26, 11.4],
  [9.55, -10.4, 11.43, -8.6],
  [-11.6, -11.6, -6.3, -6.3],
  [-11.7, -4.3, -7.1, 0.05],
  [-11.7, 1.68, -6.96, 6.63],
  [-4.3, -11.7, 0.05, -7.1],
  [1.62, -11.7, 6.58, -6.96],
  [-2.25, -2.25, 2.25, 2.25],
  [-1.55, 7.5, 0.16, 9.1],
  [1.02, 7.85, 2, 8.75],
  ...[
    [-3.6, 10],
    [10, -3.6],
    [10, 10],
  ].map(([x, z]) => [x - 1.4, z - 1.4, x + 1.4, z + 1.4]),
  ...townSpots
    .filter((s) => /Wall|Lamp/.test(s.id))
    .map(({ at: [x, z] }) => [x - 0.18, z - 0.18, x + 0.18, z + 0.18]),
]

// Short walks leave each shopkeeper in their own part of the town.
export const residents = [
  ['elf', '精灵米娅', [-3.4, 6.5], [-3.4, 8.05], 1, 3, 1],
  ['courier', '邮差小松', [0.36, -5.89], [1.79, -5.89], 0, 1, 2],
  ['baker', '面包师安娜', [8.6, -6.4], [8.6, -8.2], 1, 1, 3],
  ['skier', '滑雪少年诺尔', [7.8, 6.2], [10.55, 6.2], 0, 2, 5],
  ['violet', '钟表匠薇拉', [-10, 8.1], [-7.3, 8.1], 1, 2, 4],
  ['guard', '列车长奥利', [3.6, 10.6], [6.9, 10.6], 0, 0, 2],
  ['junior', '精灵皮普', [5.2, 1.35], [5.2, -1.72], 0, 1, 1],
]

export function makeMap(room) {
  const scene = new T.Scene()
  if (room) return { scene, ...makeInterior(scene) }
  const sky = new T.HemisphereLight(0xb9d4ff, 0x9593cf, 1.03)
  const sun = new T.DirectionalLight(0xffebdd, 1.39)
  const rim = new T.DirectionalLight(0x86c0ff, 0.78)
  sun.position.set(14, 24, 7)
  rim.position.set(-6, 7, -8)
  sun.castShadow = true
  Object.assign(sun.shadow.camera, { left: -22, right: 22, bottom: -24, top: 24, near: 1, far: 69 })
  sun.shadow.mapSize.set(2048, 2048)
  sun.shadow.bias = -0.00035
  sun.shadow.normalBias = 0.026
  sun.shadow.radius = 2.1
  scene.add(sky, sun, rim)
  const village = makeVillage(scene)
  const island = makeIsland(scene)
  const square = makeSquare(scene)
  return {
    scene,
    spots: townSpots,
    blocks: townBlocks,
    train: island.train,
    sleigh: square.sleigh,
    update(game) {
      island(game.t)
      village(game.t)
      square(game)
    },
  }
}

export const frameFor = (room) =>
  room ? { width: 29.4, height: 28.7, mid: -0.9 } : { width: 44.8, height: 40.3, mid: -0.84 }
export const isoPoint = (x, y, z) => [(x - z) * Math.SQRT1_2, (x + z) / 2 - y * Math.SQRT1_2]
export function placeCamera(camera, cx, cy, width, height) {
  camera.left = -width / 2
  camera.right = width / 2
  camera.top = height / 2
  camera.bottom = -height / 2
  camera.updateProjectionMatrix()
  const x = cx * Math.SQRT1_2 + cy,
    z = cy - cx * Math.SQRT1_2
  camera.position.set(x + 40, Math.SQRT2 * 40, z + 40)
  camera.lookAt(x, 0, z)
  camera.updateMatrixWorld()
}
