import assert from 'node:assert/strict'
import test from 'node:test'
import { TrainRun } from '../src/train.js'

function setup() {
  const rewards = []
  const game = { audio: { play() {} }, sync() {}, changeBag: (items) => rewards.push(items) }
  const run = new TrainRun(game, () => 0.42)
  return { run, rewards }
}

function drive(run, direction, tiles = 1) {
  run.command(direction)
  for (let i = 0; i < tiles; i++) run.step(run.interval)
}

test('ready, interpolated motion, pause, resume and swipes in screen pixels', () => {
  const { run } = setup()
  run.step(5)
  assert.equal(run.phase, 'ready')
  assert.equal(run.cars[0].x, 6)
  run.command('start')
  run.step(run.interval / 2)
  assert.deepEqual(
    run.cars.map((car) => car.x),
    [6.5, 5.5, 4.5],
  )
  run.down(0.5, 0.5)
  run.command('pause')
  const time = run.time
  run.step(10)
  run.command('left')
  assert.equal(run.time, time)
  assert.equal(run.phase, 'paused')
  run.command('pause')
  run.up(0.5, 0, 390, 844)
  assert.deepEqual(run.queue, [])
  run.down(0.5, 0.5)
  run.move(0.51, 0.49, 390, 844)
  assert.deepEqual(run.queue, [])
  run.up(0.54, 0.46, 390, 844)
  run.step(run.interval * 1.5)
  assert.deepEqual(run.cars[0], { x: 7, z: 5, heading: Math.PI })
})

test('buffered turns reject reversal and cannot skip a corner', () => {
  const { run } = setup()
  run.command('start')
  run.command('left')
  run.command('up')
  run.command('down')
  run.command('left')
  run.step(2 * run.interval)
  assert.deepEqual(run.cars[0], { x: 5, z: 5, heading: -Math.PI / 2 })
  assert.equal(run.phase, 'running')
})

test('acceleration, passenger placement and turns agree across frame rates', () => {
  const a = setup().run
  const b = setup().run
  const initial = a.interval
  a.command('start')
  b.command('start')
  a.step(1.12)
  for (let i = 0; i < 112; i++) b.step(0.01)
  assert.equal(a.count, 1)
  assert.equal(a.cars.length, 4)
  assert.ok(a.interval < initial)
  assert.ok(a.cars[0].x > 9.5)
  assert.ok(Math.abs(a.cars[0].x - b.cars[0].x) < 1e-8)
  assert.deepEqual(a.passenger, b.passenger)
  assert.ok(!a.body.some(({ x, z }) => x === a.passenger.x && z === a.passenger.z))
})

test('the tail can vacate a square, but running into a carriage ends the trip', () => {
  for (const grow of [false, true]) {
    const { run, rewards } = setup()
    drive(run, 'right', 3)
    if (grow) run.passenger = { x: 9, z: 5 }
    drive(run, 'up')
    drive(run, 'left')
    drive(run, 'down')
    assert.equal(run.phase, grow ? 'lost' : 'running')
    if (grow) assert.equal(run.collision, '车厢')
    assert.deepEqual(rewards, [])
  }
})

test('wall collision grants nothing, restart clears all passenger and crash state', () => {
  const { run, rewards } = setup()
  run.command('start')
  run.step(10)
  assert.equal(run.phase, 'lost')
  assert.equal(run.collision, '边界')
  assert.equal(run.cars[0].x, 12)
  run.command('restart')
  assert.equal(run.phase, 'running')
  assert.equal(run.count, 0)
  assert.equal(run.crash, 0)
  assert.equal(run.cars.length, 3)
  assert.deepEqual(rewards, [])
})

test('twenty pickups grow twenty carriages and pay exactly once per win', () => {
  const { run, rewards } = setup()
  for (let round = 1; round <= 2; round++) {
    run.command(round === 1 ? 'start' : 'restart')
    // Stage the passengers in a winding route, three squares apart.
    const route = [
      ['right', 2],
      ['up', 2],
      ['left', 4],
      ['down', 4],
      ['right', 4],
      ['up', 4],
    ]
    for (const [dir, stops] of route) {
      for (let n = 0; n < stops; n++) {
        const { x, z } = run.body[0]
        run.passenger = {
          x: x + (dir === 'left' ? -3 : dir === 'right' ? 3 : 0),
          z: z + (dir === 'up' ? -3 : dir === 'down' ? 3 : 0),
        }
        drive(run, dir, 3)
        assert.equal(run.cars.length, 3 + run.count)
      }
    }
    assert.equal(run.phase, 'won')
    assert.equal(run.count, 20)
    assert.equal(run.passenger, null)
    run.step(20)
    run.command('pause')
    assert.equal(rewards.length, round)
    assert.deepEqual(rewards.at(-1), { coins: 20 })
  }
})
