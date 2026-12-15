import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Walker } from '../src/iso/walk.js'

const tree = [-2.25, -2.25, 2.25, 2.25]
const town = [
  tree,
  [-11.6, -11.6, -6.3, -6.3],
  [-11.7, -4.3, -7.1, 0.05],
  [-11.7, 1.68, -6.96, 6.63],
  [-4.3, -11.7, 0.05, -7.1],
  [1.62, -11.7, 6.58, -6.96],
]
function advance(p, seconds, dx = 0, dz = 0) {
  for (let i = 0; i < seconds * 120; i++) p.step(1 / 120, dx, dz)
}
function travel(p, target, dt = 1 / 60) {
  assert(p.walkTo(...target))
  const goal = p.goal
  for (let seconds = 0; seconds < 15; seconds += dt) {
    const arrived = p.step(dt)
    if (!arrived) continue
    assert.deepEqual([p.x, p.z], goal)
    assert.equal(p.goal, null)
    assert.equal(p.step(dt), false)
    return seconds + dt
  }
  assert.fail('Walk did not finish')
}

test('Both staircases reach all five entrances from the square without crossing railings', () => {
  for (const target of [
    [-5.95, -2.1],
    [-5.95, 4.15],
    [-5.9, -5.9],
    [-2.1, -5.95],
    [4.1, -5.95],
  ]) {
    const p = new Walker(false, town, [4, 4])
    assert(p.walkTo(...target))
    let climbing = false
    for (let i = 0; i < 600 && p.goal; i++) {
      const y = p.y
      p.step(1 / 60)
      assert(p.y >= y && p.y - y < 0.05)
      if (p.y > 0 && p.y < 1.5) {
        climbing = true
        const lane = Math.max(p.x, p.z)
        assert(lane > 2.28 && lane < 4.92)
      }
    }
    assert(climbing)
    assert.deepEqual([p.x, p.y, p.z], [target[0], 1.5, target[1]])
    travel(p, [4, 4])
    assert.equal(p.y, 0)
  }
})

test('Routes avoid solid corners and take comparable time at low and high frame rates', () => {
  const times = [1 / 120, 1 / 30, 0.16].map((dt) => {
    const p = new Walker(true, [tree], [-6, 0])
    const time = travel(p, [6, 0], dt)
    assert(p.stride > 12 && p.stride < 14)
    travel(p, [0, 0], dt)
    assert(Math.abs(p.x - 2.58) < 0.01)
    assert.equal(p.z, 0)
    return time
  })
  assert(Math.max(...times) - Math.min(...times) < 0.18)
  const p = new Walker(true, [tree], [-4, -4])
  for (let i = 0; i < 160; i++) {
    p.step(0.016, 1, 1)
    assert(Math.abs(p.x) > 2.58 || Math.abs(p.z) > 2.58)
  }
})

test('Manual steering cancels the route, respects analog input and slides along obstacles', () => {
  const p = new Walker(true, [[0, -8, 1, 8]], [-1, 1])
  p.walkTo(-4, -4)
  advance(p, 0.5, 0.5, 0)
  assert.equal(p.goal, null)
  assert(p.x < -0.33)
  advance(p, 1, 0.7, 0.7)
  assert(p.x < -0.33 && p.z > 2)
  advance(p, 0.5, -0.3, 0.4)
  assert(Math.abs(p.speed - 2.5) < 0.001)
  advance(p, 0.4)
  assert.equal(p.speed, 0)
  advance(p, 5, -1, 0)
  assert.equal(p.x, -8.6)
  assert.equal(p.speed, 0)
})

test('Jump follows gravity, cannot double jump, and cannot bypass stair rails', () => {
  const p = new Walker(false, [], [-4.1, 0])
  assert(p.jump())
  advance(p, 0.25, -1, 0)
  assert(p.air && p.vy > 0 && p.y > 0.75)
  assert(!p.jump())
  advance(p, 0.25, -1, 0)
  assert(p.vy < 0)
  advance(p, 0.5, -1, 0)
  assert(!p.air)
  assert.equal(p.y, 0)
  assert(p.x > -4.67)
  const side = new Walker(false, [], [-3.5, 1])
  advance(side, 1, 0, 1)
  assert(side.z < 1.62)
  assert.equal(side.y, 0)
})

test('An interaction in jumping range activates exactly once after landing', () => {
  const p = new Walker(false, [], [4, 4])
  p.jump()
  p.walkTo(4.1, 4)
  assert(!p.step(0.4))
  assert(p.step(0.3))
  assert(!p.step(0.1))
  assert(!p.air)
  assert.deepEqual([p.x, p.z], [4.1, 4])
  p.walkTo(p.x, p.z)
  assert(p.step(0.016))
  p.walkTo(4, 7)
  p.stop()
  assert(!p.step(0.1))
  assert.equal(p.goal, null)
})

test('A sealed room cannot be reached through the wall', () => {
  const p = new Walker(true, [[-0.3, -10, 0.3, 10]], [-5, 0])
  assert(!p.walkTo(4, 1))
  assert(!p.step(0.16))
  assert.equal(p.goal, null)
})

test('A click inside a solid finds its reachable edge, even if the other side is closer', () => {
  const p = new Walker(true, [[-0.3, -10, 0.3, 10]], [-5, 0])
  travel(p, [0.25, 1])
  assert(Math.abs(p.x + 0.63) < 0.01)
  assert.equal(p.z, 1)
})

test('World heading changes smoothly while grounded speed stays bounded', () => {
  const p = new Walker(true, [], [0, 0])
  p.face(0, 2)
  p.step(0.25)
  assert(Math.abs(p.yaw) < 0.0001)
  advance(p, 0.4, 1, 0)
  assert(Math.abs(p.yaw - Math.PI / 2) < 0.0001)
  let previous = p.yaw
  for (let i = 0; i < 150; i++) {
    p.step(0.016, Math.sin(i / 12), Math.cos(i / 12))
    assert(p.speed <= 5.000001)
    assert(Math.abs(p.yaw - previous) <= 0.016 * 11 + 0.00001)
    previous = p.yaw
  }
  assert(p.stride > 1)
})
