import assert from 'node:assert/strict'
import { test } from 'node:test'
import { HouseCat } from '../src/houseCat.js'
import { FlightRun, CatVisit, initialBag } from '../src/play.js'

function host(width = 1280, height = 720) {
  return {
    lastW: width,
    lastH: height,
    bag: { ...initialBag },
    rewards: [],
    audio: { play() {} },
    sync() {},
    ui({ reward }) {
      this.rewards.push(reward)
    },
    changeBag(change) {
      for (const [key, delta] of Object.entries(change)) {
        this.bag[key] += delta
        assert(this.bag[key] >= 0)
      }
    },
  }
}
function advance(mode, seconds, dt = 1 / 60) {
  while (seconds > 0) {
    mode.step(Math.min(seconds, dt))
    seconds -= dt
  }
}

test('Three deliveries at both fast and slow frame rates award the same loot', () => {
  for (const dt of [1 / 120, 0.16]) {
    const game = host()
    const run = new FlightRun(game)
    run.command('start')
    for (let t = 0; t < 28 && run.phase === 'running'; t += dt) {
      const lane = run.nextLane
      if (run.distance >= 240 && run.distance < 253 && !run.jumpTime) run.command('jump')
      if (lane !== run.target) run.command(lane < run.target ? 'left' : 'right')
      run.step(dt)
    }
    assert.equal(run.phase, 'won')
    assert.deepEqual(game.rewards, [2])
    assert.deepEqual(run.stock, { gift: 15, stocking: 6, fish: 3 })
    assert.equal(game.bag.best, 585)
    assert.equal(run.stars, 3)
    assert.equal(run.lives, 3)
    advance(run, 5)
    assert.equal(run.score, 585)
    assert.equal(game.bag.fish, 6)
  }
})

test('Pausing stops the run and a swipe changes exactly one lane', () => {
  const run = new FlightRun(host())
  run.command('start')
  run.down(0.6, 0.5)
  run.move(0.4, 0.5, 390, 844)
  run.up(0.2, 0.5, 390, 844)
  advance(run, 0.35)
  assert.equal(run.lane, -1)
  run.command('pause')
  const { distance } = run
  advance(run, 4)
  assert.equal(run.distance, distance)
  run.command('start')
  advance(run, 0.8)
  assert.equal(run.stock.stocking, 1)
})

test('Jump clears a crystal, three spaced collisions end flight, collected items survive', () => {
  const game = host()
  const run = new FlightRun(game)
  run.items = [
    { lane: 0, kind: 'gift', at: 1 },
    ...[7, 24, 52, 85].map((at) => ({ lane: 0, kind: 'ice', at })),
  ]
  run.command('jump')
  advance(run, 1)
  assert.equal(run.lives, 3)
  advance(run, 6)
  assert.equal(run.phase, 'lost')
  assert.equal(run.lives, 0)
  assert.equal(game.bag.gift, 1)
  assert.deepEqual(game.rewards, [])
})

test('A miss costs nothing. Accurate drag hits once at desktop and portrait sizes', () => {
  for (const [w, h] of [
    [1280, 720],
    [390, 844],
  ]) {
    const game = host(w, h)
    const visit = new CatVisit(game)
    const unit = Math.min(w, h)
    for (const [dx, dy] of [
      [0.04, 0.06],
      [0.18, 0.165],
    ]) {
      visit.down(0.218, 0.709, w, h)
      visit.up(0.218 - (dx * unit) / w, 0.709 + (dy * unit) / h, w, h)
      advance(visit, 2, 0.16)
      if (dx === 0.04) assert.deepEqual(game.bag, initialBag)
    }
    assert.equal(game.bag.fed, 1)
    assert.equal(game.bag.fish, 2)
  }
})

test('Petting is rate limited, and a player who runs out can always feed the cat again', () => {
  const game = host()
  game.bag.fish = 0
  const visit = new CatVisit(game)
  visit.command('throw')
  assert(!visit.shot)
  visit.stroke()
  assert.equal(game.bag.fish, 1)
  for (let n = 0; n < 18; n++) visit.stroke()
  assert.equal(visit.hearts, 0)
  visit.command('throw')
  advance(visit, 1.5)
  assert.equal(game.bag.fish, 0)
  assert.equal(game.bag.fed, 1)
})

test('The ready flyover is animated but time spent there never increases race speed or score', () => {
  const fresh = new FlightRun(host())
  const waiting = new FlightRun(host())
  advance(waiting, 75)
  assert.equal(waiting.time, waiting.readyTime)
  assert(waiting.time >= 74.99)
  assert.equal(waiting.distance, 0)
  assert.equal(waiting.score, 0)
  assert.equal(waiting.lives, 3)
  const before = waiting.readyTime
  for (const run of [fresh, waiting]) {
    run.command('start')
    advance(run, 2)
  }
  assert.equal(waiting.readyTime, before)
  assert(Math.abs(fresh.distance - waiting.distance) < 0.0001)
  assert(fresh.distance > 44)
})

test('The cat leaves the sofa, bats a ball and falls asleep on the rug, then returns', () => {
  const cat = new HouseCat()
  assert.equal(cat.breed, 'siamese')
  cat.select('devon')
  assert.equal(cat.breed, 'devon')
  cat.select('unknown')
  assert.equal(cat.breed, 'devon')
  const [x, y] = cat.projected
  const states = new Set()
  for (let i = 0; i < 60 * 70; i++) {
    cat.step(1 / 60)
    assert(cat.projected.every(Number.isFinite))
    if (cat.pose.play === 1 || cat.pose.sleep === 1) {
      const [floorX, floorY] = cat.projected
      assert(floorX < x - 500 && floorY > y + 120)
      states.add(cat.activity)
    }
    if (states.size === 2 && cat.activity === 'sit') break
  }
  assert.deepEqual([...states], ['play', 'sleep'])
  assert.deepEqual(cat.projected.slice(0, 2), [x, y])
})

test('Sleigh speed keeps rising through ring protection, independently of frame rate', () => {
  const results = []
  for (const dt of [1 / 120, 0.16]) {
    const run = new FlightRun(host())
    run.command('start')
    let previousSpeed = run.speed
    let previousDistance = 0
    let previousRate = 0
    let protectedOnce = false
    assert.equal(previousSpeed, 22)
    // The middle lane reaches the first ring, then the shield expires.
    for (let i = 0; i < Math.round(5.6 / dt); i++) {
      run.step(dt)
      const rate = (run.distance - previousDistance) / dt
      assert(rate > previousRate)
      assert(run.speed > previousSpeed)
      if (run.dash > 0) protectedOnce = true
      previousSpeed = run.speed
      previousDistance = run.distance
      previousRate = rate
    }
    assert(protectedOnce)
    assert.equal(run.dash, 0)
    assert(run.speed > 35)
    results.push(run.distance)
  }
  assert(Math.abs(results[0] - results[1]) < 0.001)
})

test('Flight rating rewards deliveries first, then an unhurt 500-point finish', () => {
  const run = new FlightRun(host())
  for (const [rings, lives, score, stars] of [
    [0, 0, 110, 0],
    [1, 0, 300, 1],
    [2, 0, 575, 1],
    [3, 1, 585, 2],
    [3, 3, 495, 2],
    [3, 3, 500, 3],
  ]) {
    Object.assign(run, { rings, lives, score })
    assert.equal(run.stars, stars)
  }
})

test('A long frame cannot make a just-started jump clear an immediate collision', () => {
  const run = new FlightRun(host())
  run.items = [{ lane: 0, kind: 'ice', at: 0.4 }]
  run.command('jump')
  run.step(0.16)
  assert(run.jump > 0.27)
  assert.equal(run.lives, 2)
})
