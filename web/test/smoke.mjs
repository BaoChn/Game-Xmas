import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'
import { preview } from 'vite'

const root = fileURLToPath(new URL('../', import.meta.url))
const photo = fileURLToPath(new URL('../src/art/snow.webp', import.meta.url))
const fallback = process.env.DISABLE_WEBGL === '1'
const errors = []

async function exercise(page, url) {
  page.setDefaultTimeout(90000)
  const button = (name) => page.getByRole('button', { name, exact: true })
  const count = (n) =>
    page.waitForFunction((n) => JSON.parse(localStorage.getItem('xmas.collection') || '[]').length === n, n)
  const saved = (key) => page.evaluate((k) => JSON.parse(localStorage.getItem('xmas.' + k)), key)
  const press = (key) => page.keyboard.press(key)
  const position = () =>
    page
      .locator('.iso-hero[data-x][data-y][data-z]')
      .evaluate(({ dataset }) => [+dataset.x, +dataset.y, +dataset.z])
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.status() + ' ' + r.url())
  })

  // Exercise local packs under ./assets/ without contacting the production proxy.
  await page.route('https://raw.githubusercontent.com/**', (route) => route.abort())
  await page.route('https://v4.gh-proxy.org/**', (route) => route.abort())
  await page.goto(url)
  // xmas.style is deliberately a bare string: the launcher reads it before
  // importing the game, which handles the other JSON-encoded save data.
  const savedStyle = () => page.evaluate(() => localStorage.getItem('xmas.style'))
  const town = button('选择 2.5D 风格')
  const three = button('选择 3D 风格')
  await town.waitFor()
  assert.equal(await savedStyle(), null)
  await three.waitFor()
  await town.click()
  await page.locator('main.ready').waitFor()
  assert.equal(await savedStyle(), 'iso')
  await count(0)
  assert.equal(await page.locator('canvas.volume').evaluate((c) => !!c.getContext('webgl2')), !fallback)

  await button('互动引导').click()
  await button('下一页').click()
  await page.getByText('装扮圣诞树', { exact: true }).waitFor()
  await press('ArrowLeft')
  await page.getByText('在夜空作画', { exact: true }).waitFor()
  await press('Escape')
  await button('设置').click()
  await button('流畅').click()
  await button('声音').click()
  assert.equal(await page.getByRole('slider', { name: '背景音乐', exact: true }).inputValue(), '30')
  assert.equal(await page.getByRole('slider', { name: '互动音效', exact: true }).inputValue(), '30')
  await page.getByRole('switch', { name: '全部静音' }).click()
  await button('关闭').click()
  await button('放大').click()
  assert.equal(await page.getByLabel('缩放').inputValue(), '10')
  await button('缩小').click()

  // Confirm that screen-right input moves diagonally in the orthographic world.
  const start = await position()
  await page.keyboard.down('d')
  try {
    await page.waitForFunction(([x, , z]) => {
      const p = document.querySelector('.iso-hero').dataset
      return +p.x > x + 0.13 && +p.z < z - 0.13
    }, start)
  } finally {
    await page.keyboard.up('d')
  }

  await button('打开背包').click()
  await button('角色').click()
  assert.equal(await button('女').getAttribute('aria-pressed'), 'true')
  assert.equal(await button('圣诞老人').getAttribute('aria-pressed'), 'true')
  for (const choice of ['女', '栗色短发', '小镇邮差']) await button(choice).click()
  const appearance = { gender: 1, hair: 1, outfit: 2 }
  assert.deepEqual(await saved('avatar'), appearance)
  await page.getByRole('img', { name: '角色预览，女，栗色短发，小镇邮差' }).waitFor()
  await button('关闭').click()

  // An NPC can keep walking while Playwright waits for a stable element.
  // Tap its projected center and verify that the conversation waits for arrival.
  const [x0, , z0] = await position()
  const elf = await button('精灵米娅').boundingBox()
  await page.mouse.click(elf.x + elf.width / 2, elf.y + elf.height / 2)
  assert.equal(await button('去找阿松').isVisible(), false)
  await button('去找阿松').waitFor()
  assert.equal((await saved('bag')).owned & 2, 2)
  const [x1, , z1] = await position()
  assert(Math.hypot(x1 - x0, z1 - z0) > 3)
  await press('Escape')
  await button('去找阿松').waitFor({ state: 'hidden' })
  console.log('Isometric walking, wardrobe and NPC interaction OK')

  const viewport = page.viewportSize()
  await page.mouse.click(viewport.width * 0.15, viewport.height * 0.3)
  await count(1)
  await button('问候雪人').click()
  await count(2)
  const chat = page.getByRole('dialog', { name: '雪人的对话', exact: true })
  await chat.waitFor()
  const greeting = await chat.locator('p').textContent()
  await button('再聊一句').click()
  assert.notEqual(await chat.locator('p').textContent(), greeting)
  await button('一起堆雪人').click()
  for (let i = 0; i < 3; i++) {
    await page.getByLabel(`雪球进度 ${i}/3`, { exact: true }).waitFor()
    await button('滚雪球').click()
    await button('放上去').click()
  }
  const outfit = { hat: 1, scarf: 1, face: 1 }
  for (const part of ['帽子', '围巾', '表情']) await button('下一款' + part).click()
  await button('放到庭院').click()
  assert.deepEqual(await saved('snowy'), outfit)
  await button('和小雪说话').click()
  await page.getByRole('dialog', { name: '小雪的对话', exact: true }).waitFor()
  await button('给小雪换装').click()
  for (const choice of ['帽子，小熊帽', '围巾，莓红', '表情，眨眼']) await button(choice).waitFor()
  await button('下一款帽子').click()
  await button('帽子，礼帽').waitFor()
  await button('返回庭院').click()
  assert.deepEqual(await saved('snowy'), outfit)

  // Verify each toggle independently, then leave a mixed state to check after reload.
  const lamps = { leftLamp: true, rightLamp: true, leftWall: true, rightWall: true }
  const labels = { leftLamp: '左路灯', rightLamp: '右路灯', leftWall: '左壁灯', rightWall: '右壁灯' }
  // Test both directions while nearby, so the walk only climbs the stairs once.
  for (const key of ['leftLamp', 'leftLamp', 'rightLamp', 'leftWall', 'rightWall', 'rightWall']) {
    await button((lamps[key] ? '熄灭' : '点亮') + labels[key]).click()
    lamps[key] = !lamps[key]
    await button((lamps[key] ? '熄灭' : '点亮') + labels[key]).waitFor()
    assert.deepEqual(await saved('lamps'), lamps)
  }
  console.log('Snowman building, outfit editing and four independent lights OK')
  await press('f')
  await button('登上雪橇').click()
  const buttonBox = await button('开始飞行').boundingBox()
  assert(
    Math.abs(buttonBox.x + buttonBox.width / 2 - 640) < 1 &&
      Math.abs(buttonBox.y + buttonBox.height / 2 - 360) < 1,
  )
  await button('开始飞行').click()
  await button('飞跃').click()
  await press('p')
  await page.getByText('飞行暂停').waitFor()
  await button('继续飞行').click()
  await page.getByLabel('送达 1/3').waitFor()
  const second = await page.locator('.flight-loot').getAttribute('aria-label')
  assert.match(second, /在[左右]道/)
  const left = second.includes('左')
  await press(left ? 'a' : 'd')
  await page.getByLabel('送达 2/3').waitFor()
  await button(left ? '向右换道' : '向左换道').click()
  await page.getByText('礼物已送达', { exact: true }).waitFor()
  // This route crosses the last ice crystal without jumping and loses one life.
  await page.getByRole('img', { name: '飞行评价 2/3 星', exact: true }).waitFor()
  await button('跳过结算动画').waitFor({ state: 'hidden' })
  assert.equal(await page.locator('.flight-stars .earned').count(), 2)
  await button('返回庭院').click()
  await count(3)
  const loot = await saved('bag')
  assert(loot.gift >= 9 && loot.stocking >= 3 && loot.fish > 3 && loot.best >= 300)
  await press('b')
  await button('打开圣诞礼盒').click()
  await page.getByRole('dialog', { name: '开启礼盒' }).waitFor()
  await press('Escape')
  await page.getByRole('dialog', { name: '圣诞背包' }).waitFor()
  await button('兑换').click()
  assert.deepEqual(await saved('bag'), {
    ...loot,
    gift: loot.gift - 1,
    stocking: loot.stocking - 3,
    fish: loot.fish + 7,
  })
  await button('收藏 3/8').click()
  await button('关闭').click()
  console.log('Flight, three rings, backpack and exchanges OK')

  await button('进入小屋').click()
  await page.locator('.world.room').waitFor()
  await button('坐上沙发').evaluate((el) => el.click())
  await button('起身').click()
  await button('起身').waitFor({ state: 'hidden' })
  // A gift may already have arrived on the fireplace timer.
  if (await button('壁炉礼物').isVisible()) await button('壁炉礼物').click()
  await button('拾取礼物').click()
  await button('跳过开箱动画').click()
  assert.equal((await saved('bag')).gift, loot.gift)
  await count(4)
  await button('装扮圣诞树').click()
  await button('姜饼人').click()
  await press('e')
  await button('完成').click()
  await count(5)
  assert.equal((await saved('tree'))[0].i, 3)

  await button('陪猫咪玩').click()
  assert.equal(await button('暹罗').getAttribute('aria-pressed'), 'true')
  for (const name of ['德文', '橘白', '布偶']) {
    await button(name).click()
    assert.equal(await button(name).getAttribute('aria-pressed'), 'true')
  }
  assert.equal(await saved('breed'), 'ragdoll')
  await button('摸摸它').click()
  await page.getByLabel('亲密度1/5').waitFor()
  const treats = (await saved('bag')).fish
  await page.mouse.move(279, 510)
  await page.mouse.down()
  await page.mouse.move(149, 629, { steps: 3 })
  await page.mouse.up()
  await page.getByText('已喂 1').waitFor()
  assert.equal((await saved('bag')).fish, treats - 1)
  await press('Escape')
  console.log('Hearth, dressing, cat interaction and throw OK')
  await button('查看水晶球').click()
  await page.locator('.world.globe').waitFor()
  const key = await button('拧动发条').boundingBox()
  await page.mouse.move(key.x + key.width / 2, key.y + key.height / 2)
  await page.mouse.down()
  await page.mouse.move(key.x + key.width / 2, key.y + 100, { steps: 3 })
  await page.mouse.up()
  await count(6)
  await button('点燃蜡烛').click()
  await count(7)
  await button('更换照片').click()
  await page.locator('input[type=file]').setInputFiles(photo)
  await count(8)
  await page.locator('.portrait').evaluate((img) => img.decode())
  // Only the compatibility renderer should place a flat photo over the scene.
  assert.equal(await page.locator('.portrait').isVisible(), fallback)
  assert.match(await saved('photo'), /^data:image\/jpeg;base64,/)

  await button('截图分享').click()
  const png = page.locator('.share-preview')
  await png.evaluate((img) => img.decode())
  assert((await png.evaluate((img) => img.naturalWidth)) >= 800)
  const download = page.waitForEvent('download')
  await button('保存 PNG').click()
  const shot = await download
  assert.match(shot.suggestedFilename(), /globe-.*\.png$/)
  assert.equal(await shot.failure(), null)
  await button('关闭').click()
  console.log('Photo upload and PNG export OK')
  await page.reload()
  await page.locator('main.ready').waitFor()
  assert.equal(await savedStyle(), 'iso')
  assert.equal(await town.isVisible(), false)
  assert.equal(await three.isVisible(), false)
  await count(8)
  await button('取消静音').waitFor()
  await button('和小雪说话').waitFor()
  assert.deepEqual(await saved('snowy'), outfit)
  for (const [key, label] of Object.entries(labels)) {
    await button((lamps[key] ? '熄灭' : '点亮') + label).waitFor()
  }
  assert.equal((await saved('bag')).fed, 1)
  assert.equal(await saved('breed'), 'ragdoll')
  await button('打开背包').click()
  await button('收藏 8/8').waitFor()
  await button('角色').click()
  for (const choice of ['女', '栗色短发', '小镇邮差']) {
    assert.equal(await button(choice).getAttribute('aria-pressed'), 'true')
  }
  assert.deepEqual(await saved('avatar'), appearance)
  await press('Escape')
  assert.equal((await saved('settings')).quality, 0)
  // Use a touch-enabled portrait layout and sample the height before, during
  // and after the jump. This catches a button wired only to a cosmetic pose.
  await page.setViewportSize({ width: 390, height: 844 })
  await button('控制栏').tap()
  const [, ground] = await position()
  await button('跳跃').tap()
  await page.waitForFunction((y) => Number(document.querySelector('.iso-hero').dataset.y) > y + 0.1, ground)
  await page.waitForFunction((y) => Number(document.querySelector('.iso-hero').dataset.y) === y, ground)
  // Drag the virtual stick on a real touch stream, including release.
  const stick = await page.getByRole('group', { name: '虚拟摇杆' }).boundingBox()
  const [x2, , z2] = await position()
  const cdp = await page.context().newCDPSession(page)
  const touch = (type, offset) =>
    cdp.send('Input.dispatchTouchEvent', {
      type,
      touchPoints:
        type === 'touchEnd' ? [] : [{ x: stick.x + stick.width * offset, y: stick.y + stick.height / 2 }],
    })
  await touch('touchStart', 0.5)
  try {
    await touch('touchMove', 0.13)
    await page.waitForFunction(
      ([x, z]) => {
        const p = document.querySelector('.iso-hero').dataset
        return +p.x < x - 0.13 && +p.z > z + 0.13
      },
      [x2, z2],
    )
  } finally {
    await touch('touchEnd')
    await cdp.detach()
  }
  await button('控制栏').tap()
  await button('跳跃').waitFor({ state: 'hidden' })
  await page.setViewportSize(viewport)
  console.log('Mobile controls and jump landing OK')
  await press('3')
  await button('吹灭蜡烛').waitFor()
  await page.locator('.portrait').evaluate((img) => img.decode())
  // Only the compatibility renderer should place a flat photo over the scene.
  assert.equal(await page.locator('.portrait').isVisible(), fallback)

  // Narrow-screen focus may move the in-game camera, never the DOM scroll origin.
  await page.setViewportSize({ width: 390, height: 844 })
  await button('吹灭蜡烛').focus()
  assert.equal(await page.locator('.stage').evaluate((el) => el.scrollLeft), 0)
  await button('吹灭蜡烛').tap()
  await button('点燃蜡烛').waitFor()
  // Switch in the middle of a visit and continue the same saved game.
  await button('切换风格').tap()
  await button('确认切换').tap()
  await page.locator('main.ready[data-style="three"] .iso-hero[data-x]').waitFor()
  assert.equal(await savedStyle(), 'three')
  await button('打开背包').tap()
  await button('收藏 8/8').waitFor()
  await button('角色').tap()
  for (const choice of ['女', '栗色短发', '小镇邮差']) {
    assert.equal(await button(choice).getAttribute('aria-pressed'), 'true')
  }
  await button('关闭').tap()
  await page.setViewportSize(viewport)
  const [beforeX, , beforeZ] = await position()
  await button('进入小屋').click()
  await page.waitForFunction(
    ([x, z]) => {
      const hero = document.querySelector('.world.snow .iso-hero')
      if (!hero) return false
      return Math.hypot(+hero.dataset.x - x, +hero.dataset.z - z) > 1
    },
    [beforeX, beforeZ],
  )
  await button('装扮圣诞树').waitFor()
  await button('查看水晶球').click()
  await page.locator('.world.globe').waitFor()
  await button('点燃蜡烛').waitFor()
  assert.equal((await saved('bag')).fed, 1)
  console.log('Perspective town walking, interaction and shared inventory OK')
  assert.deepEqual(errors, [])
}

let server, browser
try {
  if (!process.env.GAME_URL) {
    server = await preview({ root, preview: { host: '127.0.0.1', port: 0 } })
  }
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium',
    headless: true,
    args: fallback ? ['--disable-webgl'] : ['--enable-unsafe-swiftshader'],
  })
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, hasTouch: true })
  await exercise(page, process.env.GAME_URL || server.resolvedUrls.local[0])
  console.log(
    'Smoke passed:',
    fallback ? 'Canvas 2D' : 'WebGL2',
    '· style selection, town, wardrobe, controls, all 8 gifts, settings, guide, reload, touch',
  )
} finally {
  await Promise.all([browser?.close(), server?.close()])
}
