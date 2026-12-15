// Run both views in sequence or set GAME_STYLE=iso or GAME_STYLE=three.
// Use GAME_URL for a dev server and DISABLE_WEBGL=0 for the 3D renderer.
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'
import { preview } from 'vite'

const root = fileURLToPath(new URL('../', import.meta.url))
const fallback = process.env.DISABLE_WEBGL !== '0'
const views = { iso: '2.5D', three: '3D' }
const styles = process.env.GAME_STYLE ? [process.env.GAME_STYLE] : Object.keys(views)
assert(
  styles.every((style) => Object.hasOwn(views, style)),
  'GAME_STYLE must be iso or three',
)

async function exercise(page, url) {
  page.setDefaultTimeout(90000)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('response', (response) => {
    if (response.status() >= 400) errors.push(response.status() + ' ' + response.url())
  })
  await page.route('https://raw.githubusercontent.com/**', (route) => route.abort())
  await page.route('https://v4.gh-proxy.org/**', (route) => route.abort())

  const button = (name, scope = page) => scope.getByRole('button', { name, exact: true })
  const dialog = (name) => page.getByRole('dialog', { name, exact: true })
  const click = (name, scope) => button(name, scope).click()
  const saved = (key) => page.evaluate((key) => JSON.parse(localStorage.getItem('xmas.' + key)), key)
  const style = () => page.evaluate(() => localStorage.getItem('xmas.style'))
  const press = (key) => page.keyboard.press(key)
  const scene = (id) => page.locator('main.ready .world.' + id).waitFor()
  const giftCount = async () => (await saved('bag'))?.gift ?? 0
  async function enter(view) {
    await page
      .locator('main.ready[data-style="' + view + '"] .iso-hero[data-x]')
      .waitFor({ state: 'attached' })
    await scene('snow')
    assert.equal(await style(), view)
    assert.equal(await page.locator('canvas.volume').evaluate((c) => !!c.getContext('webgl2')), !fallback)
  }

  // DOM activation follows the keyboard interaction path. The marker can be
  // offscreen on phones; only the interaction that arrives afterwards is used.
  async function visit(name) {
    await button(name, page.locator('.world')).evaluate((b) => b.click())
  }
  async function jump(key, id) {
    await press(key)
    await scene(id)
  }
  async function close(name) {
    await press('Escape')
    await dialog(name).waitFor({ state: 'hidden' })
  }

  async function deliver() {
    const before = await giftCount()
    await visit('雪松邮局')
    await scene('post')
    await visit('邮局柜台')
    await click('接下信件')
    assert.equal(await saved('letter'), 'out')
    await scene('snow')
    // The trip from the desk back to the town and onward to the bakery
    // must not require a second click on the destination.
    await scene('bakery')
    await visit('圣诞商店')
    await click('交付信件')
    await dialog('开启礼盒').waitFor()
    assert.equal(await saved('letter'), 'done')
    assert.equal(await giftCount(), before + 1)
    await click('跳过开箱动画')
    await dialog('开启礼盒').waitFor({ state: 'hidden' })
    console.log('Letter pickup, automatic travel, delivery and reward OK')
  }

  async function bakery(first) {
    await jump('4', 'bakery')
    await visit('圣诞商店')
    await dialog('圣诞商店').waitFor()
    assert.equal(await button('交付信件').count(), 0)
    let bag = await saved('bag')
    if (first) {
      assert.equal(await button('兑换小鱼饼').isDisabled(), true)
      await click('兑换圣诞礼盒')
      assert.deepEqual(await saved('bag'), { ...bag, gift: bag.gift + 1, coins: bag.coins - 2 })
      assert.equal(await button('兑换圣诞礼盒').isDisabled(), false)
    }
    await close('圣诞商店')

    await visit('糖果罐')
    await dialog('糖果屋').waitFor()
    const before = await giftCount()
    if (first) await click('领取糖果')
    assert.equal(await button('今日已领取').isDisabled(), true)
    assert.equal(await giftCount(), before + Number(first))
    await close('糖果屋')

    await visit('烤姜饼')
    const oven = dialog('烤姜饼')
    await oven.waitFor()
    bag = await saved('bag')
    await click('开始烘烤', oven)
    await click('出炉', oven)
    await button('再烤一盘', oven).waitFor()
    assert.deepEqual(await saved('bag'), bag)
    // Press on a painted frame inside the target. Waiting in the page
    // avoids an extra automation round trip during the short gold zone.
    await click('再烤一盘', oven)
    await button('出炉', oven).evaluate(async (b) => {
      const gauge = b.parentElement.querySelector('.oven-gauge')
      while (b.textContent === '出炉' && parseFloat(gauge.style.getPropertyValue('--heat')) < 62)
        await new Promise(requestAnimationFrame)
      if (b.textContent === '出炉') b.click()
    })
    await button('再烤一盘', oven).waitFor()
    assert.deepEqual(await saved('bag'), { ...bag, gift: bag.gift + 1, coins: bag.coins + 2 })
    await close('烤姜饼')
    await visit('圣诞商店')
    await page.getByRole('button', { name: /服饰商店/ }).click()
    const outfits = dialog('服饰商店')
    await outfits.waitFor()
    const purse = await saved('bag')
    if (first) {
      assert.equal(purse.coins, 10)
      await click('购买并穿戴 · 10', outfits)
      assert.equal((await saved('bag')).coins, 0)
      assert.equal((await saved('bag')).owned, 64)
      assert.equal((await saved('avatar')).outfit, 6)
    } else {
      await click('换上这套', outfits)
      assert.deepEqual(await saved('bag'), purse)
    }
    await button('已穿戴', outfits).waitFor()
    await close('服饰商店')
    console.log('Shop exchange, daily candy and baking OK')
  }

  async function post(view) {
    await jump('5', 'post')
    await visit('寄送明信片')
    const mail = dialog('寄明信片')
    await click('暖炉客厅', mail)
    const note = views[view] + ' · 来自雪松邮局的问候'
    const input = mail.getByRole('textbox', { name: '祝福语' })
    await input.fill('   ')
    assert.equal(await button('寄给自己', mail).isDisabled(), true)
    await input.fill(note)
    await click('寄给自己', mail)
    await button('再写一张', mail).waitFor()
    const [card] = await saved('postcards')
    assert.equal(card.scene, 1)
    assert.equal(card.note, note)
    assert.equal(card.stamp, undefined)
    await close('寄明信片')

    await visit('盖纪念邮戳')
    const stamps = dialog('纪念邮戳')
    await stamps.getByText(note, { exact: true }).waitFor()
    await click('盖纪念邮戳', stamps)
    const [marked] = await saved('postcards')
    assert.match(marked.stamp, /^\d{4}\.\d{2}\.\d{2}$/)
    await click('下一张', stamps)
    await button('上一张', stamps).click()
    await stamps.getByText(note, { exact: true }).waitFor()
    assert.equal(await button('已盖邮戳', stamps).isDisabled(), true)
    await close('纪念邮戳')
    console.log('Local postcard, mailbox and commemorative stamp OK')
  }

  async function hall() {
    await jump('6', 'arch')
    await visit('试穿礼服')
    await click('冬日礼服', dialog('圣诞背包'))
    assert.equal((await saved('avatar')).outfit, 4)
    await close('圣诞背包')
    const coins = (await saved('bag')).coins
    await visit('坐上右侧后排1号座椅')
    await button('起身').waitFor()
    await visit('观看演出')
    await click('结束观看')
    await button('起身').waitFor()
    assert.equal((await saved('bag')).coins, coins)
    if (!(await saved('curtain'))) {
      await visit('观看演出')
      await button('结束观看').waitFor()
      await button('结束观看').waitFor({ state: 'hidden' })
      assert.equal((await saved('bag')).coins, coins + 6)
    }
    await visit('演奏风琴')
    await page.locator('.toast').filter({ hasText: '正在演奏' }).waitFor()
    console.log('Dressing room, stage show and organ OK')
  }

  await page.goto(url)
  await click('选择 ' + views[styles[0]] + ' 风格')
  await enter(styles[0])
  await deliver()
  for (const [i, view] of styles.entries()) {
    if (i > 0) {
      await page.setViewportSize({ width: 390, height: 844 })
      await click('切换风格')
      await click('确认切换')
      await enter(view)
    }
    console.log('Testing', views[view])
    await bakery(i === 0)
    await post(view)
    await hall()
    const keys = ['letter', 'bag', 'sweets', 'postcards', 'avatar']
    const snapshot = () => Promise.all(keys.map(saved))
    const before = await snapshot()
    await page.reload()
    await enter(view)
    assert.deepEqual(await snapshot(), before)
    await jump('4', 'bakery')
    await visit('糖果罐')
    assert.equal(await button('今日已领取', dialog('糖果屋')).isDisabled(), true)
    await close('糖果屋')
    assert.deepEqual(await snapshot(), before)
    assert.deepEqual(errors, [])
    console.log('Save recovery and daily limit OK')
  }
}

let browser, server
try {
  if (!process.env.GAME_URL) server = await preview({ root, preview: { host: '127.0.0.1', port: 0 } })
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium',
    headless: true,
    args: fallback ? ['--disable-webgl'] : ['--enable-unsafe-swiftshader'],
  })
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, hasTouch: true })
  await exercise(page, process.env.GAME_URL || server.resolvedUrls.local[0])
  console.log('Shops passed:', fallback ? 'Canvas 2D' : 'WebGL2', styles.join(', '))
} finally {
  await Promise.all([browser?.close(), server?.close()])
}
