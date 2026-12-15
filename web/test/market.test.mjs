import assert from 'node:assert/strict'
import test from 'node:test'
import { buy, owns, prices } from '../src/market.js'
import { initialBag } from '../src/play.js'

test('Free outfits and purchases survive changing clothes without repeated charges', () => {
  const game = {
    bag: { ...initialBag, coins: 48 },
    changeBag(change) {
      for (const k in change) this.bag[k] += change[k]
      return true
    },
  }
  for (let id = 0; id < 6; id++) {
    assert(owns(game.bag, id))
    assert(!buy(game, id))
  }
  for (const id of [8, 6, 7]) {
    const before = game.bag.coins
    assert(!owns(game.bag, id))
    assert(buy(game, id))
    assert(owns(game.bag, id))
    assert(!buy(game, id))
    assert.equal(game.bag.coins, before - prices[id])
  }
  assert.equal(game.bag.coins, 0)
  assert.deepEqual(
    [6, 7, 8].map((id) => owns(game.bag, id)),
    [true, true, true],
  )
})

test('Unaffordable and unknown outfits do not debit the wallet', () => {
  const game = { bag: { ...initialBag, coins: 9 }, changeBag: () => assert.fail('unexpected debit') }
  assert(!buy(game, 6))
  assert(!buy(game, 42))
})
