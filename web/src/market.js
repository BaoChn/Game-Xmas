// Coin rewards and paid outfits share one saved bag. A purchase is one
// transaction so re-selecting a style or double-clicking cannot charge twice.
export const prices = { 6: 10, 7: 16, 8: 22 }
export const owns = (bag, id) => id < 6 || Boolean(bag.owned & (1 << id))

export function buy(game, id) {
  const price = prices[id]
  if (!price || owns(game.bag, id) || game.bag.coins < price) return false
  return game.changeBag({ coins: -price, owned: 1 << id })
}

export function day() {
  const now = new Date()
  return [now.getFullYear(), now.getMonth() + 1, now.getDate()]
    .map((n) => String(n).padStart(2, '0'))
    .join('.')
}
