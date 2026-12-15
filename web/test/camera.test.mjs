import test from 'node:test'
import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import { MapView } from '../src/iso/view.js'
import { Orbit } from '../src/iso/orbit.js'
import { Walker } from '../src/iso/walk.js'

function setup(View, room = false, w = 1280, h = 720, gl = true) {
  const game = {
    root: { clientWidth: w, clientHeight: h },
    visibleWidth: w,
    visibleHeight: h,
    keys: new Set(),
    objects: { renderer: gl },
  }
  const walker = new Walker(room, [], [4.2, 4.2])
  const view = new View({ map: { room }, walker, game })
  game.zoom = view.reset()
  view.update(0)
  return { view, game, walker }
}

test('Both lenses frame the walker on desktop and mobile, including a raised pavement', () => {
  for (const View of [MapView, Orbit]) {
    for (const [w, h] of [
      [1280, 720],
      [390, 844],
    ]) {
      for (const room of [true, false]) {
        const { view, game, walker } = setup(View, room, w, h)
        for (const z of [game.zoom, 100, 0]) {
          view.zoom(z)
          game.zoom = z
          if (z === 100) {
            walker.x = -5.94
            walker.z = -2.1
            walker.y = walker.groundAt(walker.x, walker.z)
          }
          view.update(0)
          for (const offset of [0, 2.35]) {
            const p = new Vector3(walker.x, walker.y + offset, walker.z).project(view.camera)
            assert(Math.max(Math.abs(p.x), Math.abs(p.y), Math.abs(p.z)) < 1)
          }
        }
      }
    }
  }
})

test('Turning, dragging, indoor walls and overview reset constrain the 3D camera', () => {
  const { view, game } = setup(Orbit)
  const initial = view.start()
  game.keys.add('KeyR')
  view.update(0.15)
  assert(view.heading > initial[0])
  game.keys.clear()
  view.pan(view.start(), game.visibleWidth, game.visibleHeight)
  assert(view.heading < 0 && view.elevation > 0)
  view.zoom(0)
  assert.deepEqual(view.start(), initial)
  const inside = setup(Orbit, true).view
  for (const x of [-12, 12]) {
    inside.rotate(x, 0)
    assert(inside.heading > 0 && inside.heading < Math.PI / 2)
  }
})

test('Without WebGL the projected map pans along both axes and recentres at zero', () => {
  const { view, game } = setup(Orbit, false, 1280, 720, false)
  const start = view.start()
  view.pan(start, 120, -80)
  view.update(0.1)
  assert(view.center[0] < start[0] && view.center[1] > start[1])
  view.zoom(0)
  game.zoom = 0
  view.update(0)
  assert.deepEqual(view.center, start)
})
