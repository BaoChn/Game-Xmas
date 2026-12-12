// Canvas 2D versions of the two interactive actors for devices without WebGL 2.
// All coordinates are in thousandths of a model unit, with positive Y down.
const { sin, cos, PI } = Math
const red = '#cf1630',
  gold = '#ffd16c',
  milk = '#fff9e9',
  ink = '#241d26'

// Reuse soft particle textures so the spiral also runs on software-only browsers.
const motes = []
function spiral(ctx, t, energy, angle) {
  if (!motes.length) {
    for (const color of ['#51ffaf', '#ffcc52', '#ff4b35']) {
      const sprite = document.createElement('canvas')
      sprite.width = sprite.height = 32
      const c = sprite.getContext('2d')
      const g = c.createRadialGradient(16, 16, 0, 16, 16, 16)
      g.addColorStop(0, '#fffde7')
      g.addColorStop(0.22, color)
      g.addColorStop(0.4, color + '61')
      g.addColorStop(1, color + '00')
      c.fillStyle = g
      c.fillRect(0, 0, 32, 32)
      motes.push(sprite)
    }
  }
  const bloom = 0.5 - 0.5 * cos(t * 1.28)
  ctx.globalCompositeOperation = 'lighter'
  for (let i = 0; i < 520; i++) {
    const k = i / 520
    const theta = angle + t * 0.85 + 29 * k + 0.42 * sin(i * 19) + bloom * sin(i * 13)
    const r = (9 + 171 * k) * (0.95 + 0.26 * bloom + 0.15 * sin(i * 47)) + bloom * 43 * cos(i * 31)
    const size = 24 + 7 * cos(theta) + 5 * sin(3 * t + i)
    const x = r * sin(theta)
    const y = -313 + 491 * k + 0.19 * r * cos(theta) + (10 + 39 * bloom) * sin(i * 11 + t)
    ctx.globalAlpha = energy * (0.74 + 0.24 * cos(theta))
    ctx.drawImage(motes[i % 7 === 0 ? 2 : i % 3 === 0 ? 1 : 0], x - size / 2, y - size / 2, size, size)
  }
  ctx.globalCompositeOperation = 'source-over'
  ctx.globalAlpha = 1
}

export function drawFallback(canvas, scene, t, energy = 0, angle = 0) {
  const ctx = canvas.getContext('2d')
  const { width, height } = canvas
  ctx.clearRect(0, 0, width, height)
  ctx.save()
  ctx.translate(width / 2, height / 2)
  const flying = scene === 'snow'
  ctx.scale(width / (flying ? 1160 : 1200), height / (flying ? 460 : 1200))
  ctx.lineJoin = ctx.lineCap = 'round'

  function fillPath(shape, color, edge, weight) {
    const path = typeof shape === 'string' ? new Path2D(shape) : shape
    if (color) {
      ctx.fillStyle = color
      ctx.fill(path)
    }
    if (edge) {
      ctx.strokeStyle = edge
      ctx.lineWidth = weight
      ctx.stroke(path)
    }
  }
  function oval(color, x, y, w, h = w, a = 0, edge, weight) {
    const p = new Path2D()
    p.ellipse(x, y, w, h, a, 0, PI * 2)
    fillPath(p, color, edge, weight)
  }
  function gradient(g, ...colors) {
    colors.forEach((c, i) => g.addColorStop(i / (colors.length - 1), c))
    return g
  }
  function star(x, y, r) {
    const p = new Path2D()
    for (let j = 0; j < 10; j++) {
      const l = j % 2 ? r * 0.46 : r
      p.lineTo(x + sin((j * PI) / 5) * l, y - cos((j * PI) / 5) * l)
    }
    fillPath(p, gold)
  }
  function parcel(x, y, r, color) {
    ctx.fillStyle = color
    ctx.fillRect(x - r, y - r, r * 2, r * 2)
    ctx.fillStyle = gold
    ctx.fillRect(x - r, y - r * 0.54, r * 2, r * 0.32)
    ctx.fillRect(x - r * 0.16, y - r, r * 0.32, r * 2)
    for (const s of [-1, 1])
      oval(null, x + s * r * 0.35, y - r * 1.16, r * 0.4, r * 0.21, -s * 0.46, gold, r * 0.12)
  }
  function sleigh() {
    fillPath(
      'M-454 125 Q-469 143 -429 143 H-189 C-74 143 -96 55 -118 93 M-187 94 L-216 143 M-375 94 L-409 143',
      null,
      gold,
      10,
    )
    oval('#8e1320', -398, -12, 61, 72, -0.36)
    parcel(-405, -14, 25, '#167756')
    parcel(-351, -37, 23, red)
    oval(red, -279, 1, 61, 65)
    ctx.save()
    ctx.translate(-313, -10)
    ctx.rotate(-0.3 + 0.45 * sin(t * 5))
    oval(red, 0, -18, 16, 32)
    oval(milk, 0, -40, 17, 9)
    oval('#096245', 0, -56, 14, 17)
    ctx.restore()
    oval(milk, -264, -51, 45, 48)
    oval('#ffc493', -255, -76, 36, 28)
    oval(ink, -255, -76, 4)
    oval(ink, -228, -76, 4)
    oval('#fa8f71', -239, -64, 10, 7)
    fillPath('M-304 -90 Q-263 -165 -222 -90 Q-280 -118 -333 -93Z', red)
    oval(milk, -265, -93, 46, 11)
    oval(milk, -331, -94, 14)
    const enamel = gradient(ctx.createLinearGradient(0, -23, 0, 103), '#fd3443', red, '#710a11')
    fillPath(
      'M-496 -23 C-394 -18 -287 107 -135 -1 Q-134 108 -222 102 H-394 Q-454 101 -496 -23Z',
      enamel,
      gold,
      8,
    )
    star(-311, 66, 24)
    for (const [x, y] of [
      [36, 42],
      [338, 22],
    ]) {
      ctx.save()
      ctx.translate(x, y + 6 * sin(t * 7 + x))
      for (const d of [-1, 1])
        for (const s of [-1, 1]) {
          ctx.save()
          ctx.translate(d * 40, 0)
          ctx.rotate(-d * (0.84 + 0.47 * sin(t * 7 + x + s)))
          fillPath('M0 0 L0 47 L8 89', null, '#b76731', 16)
          oval(ink, 8, 89, 12, 9)
          ctx.restore()
        }
      oval(milk, -78, -17, 17, 8, 0.53)
      oval('#ac5729', 0, 0, 76, 36)
      oval('#d3803a', 53, -36, 29, 73, 0.54)
      oval(red, 57, -40, 34, 10, 0.54)
      oval(gold, 69, -23, 10)
      fillPath(
        'M82 -98 Q27 -122 20 -166 M44 -124 L5 -143 M58 -114 L56 -149 M70 -108 L81 -138',
        null,
        '#e1a46c',
        8,
      )
      oval('#bb6734', 89, -85, 42, 36)
      oval('#c27d4b', 47, -108, 24, 10, 0.45)
      oval(milk, 118, -74, 26, 16)
      oval(ink, 98, -90, 7)
      oval(milk, 100, -92, 2)
      oval(x === 338 ? '#ff3618' : ink, 143, -82, 13)
      ctx.restore()
    }
    fillPath('M-219 -13 Q-73 92 90 3 Q253 73 397 -17', null, gold, 5)
  }

  function globe() {
    const brass = gradient(
      ctx.createLinearGradient(-338, 0, 338, 0),
      '#813509',
      '#fff2b1',
      '#e6993b',
      '#9e4814',
      '#ffd983',
    )
    const crystal = gradient(
      ctx.createRadialGradient(-85, -130, 60, 0, -70, 430),
      '#4566848f',
      '#214062c9',
      '#142a4ae6',
    )
    const walnut = gradient(
      ctx.createLinearGradient(-320, 0, 320, 0),
      '#32110b',
      '#9c4e25',
      '#5d2112',
      '#320f07',
      '#853614',
    )
    oval(walnut, 0, 433, 337, 58, 0, brass, 8)
    oval(walnut, 0, 410, 331, 49, 0, brass, 9)
    fillPath('M-310 248 H310 V408 Q0 490 -310 408Z', walnut)
    oval(walnut, 0, 277, 337, 58, 0, brass, 8)
    oval('#d5e9fa', 0, 254, 331, 49, 0, brass, 9)
    const shell = new Path2D('M-319 218 A430 430 0 1 1 319 218 Q319 314 0 297 Q-319 314 -319 218Z')
    fillPath(shell, crystal)
    ctx.save()
    ctx.clip(shell)
    oval('#c2d8ea', 0, 257, 338, 91)
    oval(milk, 0, 213, 254, 45)
    // Rotate the miniature figures around the center of the music box.
    const tick = t + angle
    function pine() {
      ctx.save()
      ctx.translate(-97 * cos(angle), -22 * sin(angle))
      const light = Math.min(1, energy * 3)
      ctx.globalAlpha = 1 - light
      for (let j = 3; j >= 0 && light < 1; j--) {
        const y = -332 + j * 109,
          r = 98 + j * 31
        const green = gradient(ctx.createLinearGradient(-r, 0, r, 0), '#0c4a3e', '#288454', '#003833')
        fillPath(
          `M0 ${y} Q${r * 0.52} ${y + 130} ${r} ${y + 179} Q0 ${y + 231} ${-r} ${y + 179} Q${-r * 0.52} ${y + 130} 0 ${y}`,
          green,
        )
        ctx.shadowColor = '#ffbe4f'
        ctx.shadowBlur = width * 0.019
        for (let k = 0; k < 17; k++) {
          const u = k / 8 - 1,
            x = u * r * 0.72,
            h = y + 151 + 28 * sin(3 * u + j)
          oval(k % 5 ? gold : red, x, h, k % 5 ? 4 + 3 * cos(k - j - tick * 4) : 12)
        }
        ctx.shadowBlur = 0
      }
      if (light > 0) spiral(ctx, t, light, angle)
      star(0, -318, 47)
      ctx.restore()
    }
    function snowman() {
      ctx.save()
      ctx.translate(126 * cos(angle) + 74 * sin(angle), 50 * cos(angle) - 44 * sin(angle))
      ctx.rotate((0.04 + 0.13 * energy) * sin(3 * tick))
      const snow = gradient(ctx.createLinearGradient(-40, -40, 82, 32), '#fff', '#d2e6ff', '#7798c3')
      fillPath(`M-32 68 L-135 ${-26 + 42 * sin(4 * tick)} M32 68 L125 14`, null, '#643324', 12)
      oval(snow, 0, 91, 85, 93)
      oval(snow, 0, -30, 69, 65)
      oval(ink, 0, -117, 57, 55)
      oval(red, 0, -93, 56, 17)
      oval(ink, 0, -81, 86, 16)
      oval(red, 0, 22, 78, 23)
      oval(red, 35, 60, 17, 52, -0.33)
      oval(ink, -28, -40, 8)
      oval(ink, 20, -40, 8)
      fillPath('M-8 -32 L-59 -13 L-3 -11Z', '#ec6d14')
      fillPath('M-29 -3 Q-7 14 23 -8', null, ink, 5)
      for (let i = 0; i < 3; i++) oval(ink, -8, 65 + 36 * i, 9)
      ctx.restore()
    }
    if (cos(angle) > 0) {
      pine()
      snowman()
    } else {
      snowman()
      pine()
    }
    parcel(-178, 190, 56, red)
    parcel(-67, 213, 42, '#176068')
    for (let i = 0; i < 114 + energy * 205; i++) {
      const y = ((i * 157.3 + t * 34 + angle * 89) % 860) - 500
      oval('#fffefaab', 395 * sin(i * 67 + angle * 0.27) + 16 * sin(t + i), y, 1.5 + (i % 4))
    }
    const rim = gradient(
      ctx.createRadialGradient(0, -70, 380, 0, -70, 430),
      '#fff0',
      '#daedff44',
      '#ffefd3ca',
    )
    oval(rim, 0, -70, 430)
    oval('#f1fbffd1', -267, -341, 91, 13, -0.78)
    oval('#f1fbff99', -294, -266, 28, 8, -0.78)
    oval('#ffe5c691', 376, -140, 12, 93, -0.17)
    ctx.restore()

    for (let i = -5; i <= 5; i++) star(i * 51, 387 - i * i * 1.14, i % 2 ? 11 : 20)
    fillPath('M313 350 H451', null, gold, 22)
    const turn = Math.max(0.12, Math.abs(cos(angle * 3)))
    for (const s of [-1, 1]) oval(null, 451, 350 + s * 34 * turn, 43, 33 * turn, 0, gold, 15)
    oval(red, 451, 350, 13, 13, 0, gold, 7)
  }

  if (flying) sleigh()
  if (scene === 'globe') globe()
  ctx.restore()
}
