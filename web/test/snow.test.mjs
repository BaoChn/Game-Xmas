import assert from 'node:assert/strict'
import { test } from 'node:test'
import { SnowBuild, validSnowy } from '../src/snowPlay.js'

function host(lastW = 1280, lastH = 720, snowy = null) {
  return {
    lastW,
    lastH,
    snowy,
    audio: { play() {} },
    sync() {},
    placeSnowy(style) {
      assert(validSnowy(style))
      this.snowy = style
    },
  }
}

function advance(build, seconds, dt = 1 / 60) {
  for (let t = 0; t < seconds; t += dt) build.step(Math.min(dt, seconds - t))
}

// Use device coordinates converted exactly as pointer events are in Adventure.
function point(build, { x, y }) {
  const { lastW: w, lastH: h } = build.game
  return [x / w, y / h, w, h]
}

test('Drag and stack three balls in order on desktop, portrait and compact landscape displays', () => {
  for (const [w, h] of [
    [1280, 720],
    [390, 844],
    [844, 390],
  ]) {
    const build = new SnowBuild(host(w, h))
    let lastY = h
    for (let i = 0; i < 3; i++) {
      assert.equal(build.stage, 'roll')
      const { x, y, r } = build.ball
      const target = build.target
      assert(target.y < lastY && target.y > target.ry)
      lastY = target.y
      build.down(...point(build, { x, y }))
      build.move(...point(build, { x: target.x, y }))
      assert.equal(build.stage, 'place')
      assert(build.ball.r > r)
      build.up(...point(build, target))
      assert.equal(build.stage, 'stack')
      advance(build, 0.16)
      assert.equal(build.count, i)
      build.command('throw')
      for (let frame = 0; frame < 30 && build.stage === 'stack'; frame++) build.step(1 / 60)
      assert.equal(build.count, i + 1)
      assert.equal(build.heights[i], 0.7)
      advance(build, 0.25)
      assert(build.heights[i] > 0.7 && build.heights[i] < 1)
      advance(build, 0.3)
      assert.deepEqual(
        build.heights,
        [0, 1, 2].map((n) => Number(n <= i)),
      )
      assert.equal(build.progress, 0)
    }
    assert.equal(build.stage, 'dress')
    assert.equal(build.ball, null)
    assert.equal(build.game.snowy, null)
  }
})

test('Rapid successive drops still let every layer settle completely', () => {
  const build = new SnowBuild(host())
  for (let i = 0; i < 3; i++) {
    build.down(...point(build, build.ball))
    build.up(...point(build, build.target))
    for (let frame = 0; frame < 28; frame++) build.step(1 / 60)
    assert.equal(build.count, i + 1)
  }
  advance(build, 2)
  assert.deepEqual(build.heights, [1, 1, 1])
})

test('Cancelled drag preserves growth, a miss never stacks and a resized outline is tappable', () => {
  const game = host()
  const build = new SnowBuild(game)
  const { x, y } = build.ball
  build.down(...point(build, build.ball))
  build.move(...point(build, { x: x - build.layout.scale / 2, y }))
  const partial = build.progress
  assert(partial > 0 && partial < 1)
  build.cancel()
  build.up(...point(build, build.target))
  assert.equal(build.progress, partial)
  build.down(...point(build, build.ball))
  build.up(...point(build, build.ball))
  advance(build, 1)
  assert.equal(build.stage, 'place')
  build.down(...point(build, build.ball))
  build.up(...point(build, { x: build.target.x, y: 40 }))
  advance(build, 1)
  assert.equal(build.count, 0)
  assert.equal(build.stage, 'place')
  game.lastW = 390
  game.lastH = 844
  const tap = point(build, build.target)
  build.down(...tap)
  build.up(...tap)
  advance(build, 1)
  assert.equal(build.count, 1)
})

test('The placement button updates even when growth rounds to 100% a frame early', () => {
  const game = host()
  const build = new SnowBuild(game)
  let displayed
  game.sync = () => {
    displayed = { stage: build.stage, disabled: !!build.rolling }
  }
  build.command('throw')
  for (let i = 0; i < 7; i++) build.step(0.143)
  assert.equal(build.stage, 'place')
  assert.deepEqual(displayed, { stage: 'place', disabled: false })
})

test('Keyboard builds at different frame rates, wraps costume choices and confirms a snapshot', () => {
  for (const dt of [1 / 120, 0.16]) {
    const game = host()
    const build = new SnowBuild(game)
    for (let i = 0; i < 3; i++) {
      build.command('throw')
      advance(build, 1, dt)
      assert.equal(build.stage, 'place')
      build.command('throw')
      advance(build, 1, dt)
    }
    assert.equal(build.stage, 'dress')
    for (const key of ['left', 'up', 'right', 'up', 'left', 'down', 'right']) build.command(key)
    assert.deepEqual(build.style, { hat: 2, scarf: 2, face: 2 })
    build.command('down')
    build.command('right')
    assert.equal(game.snowy, null)
    build.command('throw')
    assert.deepEqual(game.snowy, { hat: 0, scarf: 2, face: 2 })
    assert.notEqual(game.snowy, build.style)
  }
})

test('Editing previews a saved costume without changing it, restarting rebuilds from scratch', () => {
  const saved = { hat: 1, scarf: 0, face: 2 }
  const game = host(390, 844, saved)
  const edit = new SnowBuild(game, true)
  assert.equal(edit.stage, 'dress')
  assert.deepEqual(edit.heights, [1, 1, 1])
  edit.change('scarf', -1)
  assert.equal(edit.style.scarf, 2)
  assert.equal(game.snowy.scarf, 0)
  edit.down(0.5, 0.5, 390, 844)
  edit.up(0.7, 0.5, 390, 844)
  assert(edit.yaw > 0)
  advance(edit, 2)
  assert(Math.abs(edit.yaw) < 0.01)
  const restart = new SnowBuild(game)
  assert.equal(restart.stage, 'roll')
  assert.deepEqual(restart.heights, [0, 0, 0])
  assert.deepEqual(restart.style, saved)
  assert.equal(new SnowBuild(host(), true).stage, 'roll')
})

test('Saved costumes require all three integer choices in range', () => {
  const style = { hat: 0, scarf: 1, face: 2 }
  assert(validSnowy(JSON.parse(JSON.stringify(style))))
  for (const value of [null, false, {}, [], 'hat']) assert(!validSnowy(value))
  for (const key of Object.keys(style)) {
    for (const value of [undefined, null, '1', true, -1, 0.5, 3, NaN, Infinity]) {
      assert(!validSnowy({ ...style, [key]: value }))
    }
  }
})
