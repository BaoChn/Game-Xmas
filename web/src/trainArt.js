// The camera looks due north. Both renderers use the same projection so the
// playable square, direction controls and HUD stay aligned on narrow screens.
export const tilt = 0.532
export const depth = Math.cos(tilt)
export const altitude = Math.sin(tilt)
export const viewHeight = (n, aspect) => Math.max((n + 0.9) / aspect, ((n + 0.85) * depth) / 0.765)
export const colors = ['#eb2945', '#108bb0', '#ff9223', '#913dc5', '#06a582', '#f05086']
export const snow = '#f4fbff',
  honey = '#ffc349',
  cherry = '#ec2037',
  navy = '#162745'
// Two gift wagons follow the engine. Passenger zero boards the next coach.
export const parcels = [
  { paper: cherry, ribbon: '#ffe257' },
  { paper: '#1576cf', ribbon: snow },
]
export function coachSlot(i) {
  return i <= parcels.length ? i - 1 : parcels.length + ((i - 1 - parcels.length) % colors.length)
}
export const townColors = ['#ac394b', '#3d7194', '#e79a50', '#327475', '#c25748']
export function random(seed = 2525) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647
}

export function district(size) {
  const rng = random()
  const out = []
  const edge = size / 2
  for (const side of [-1, 1]) {
    for (let i = -3; i <= 3; i++) {
      const x = i * 2.43 + 0.54 * (rng() - 0.5)
      out.push({
        kind: i === 0 ? 'fir' : 'house',
        x,
        z: side * (edge + 2.15 + 0.38 * rng()),
        scale: (i === 0 ? 1.62 : 0.92) + 0.39 * rng(),
        color: Math.floor(rng() * townColors.length),
        yaw: 0.32 * (rng() - 0.5),
      })
      out.push({
        kind: 'fir',
        x: x + 1.24,
        z: side * (edge + 1.16 + 0.44 * rng()),
        scale: 0.62 + 0.62 * rng(),
      })
    }
    for (let i = -2; i <= 2; i++) {
      const z = i * 2.78 + 0.57 * (rng() - 0.5)
      const x = side * (edge + 2.05 + rng() * 0.83)
      out.push({
        kind: i === 0 ? 'fir' : 'house',
        x,
        z,
        scale: (i === 0 ? 1.81 : 1.07) + 0.44 * rng(),
        color: (i + 2 + (side + 1)) % townColors.length,
        yaw: -0.52 * side + 0.38 * (rng() - 0.5),
      })
      out.push({
        kind: 'fir',
        x: side * (edge + 1.13 + 0.62 * rng()),
        z: z + 0.96,
        scale: 0.83 + rng() * 0.61,
      })
      out.push({ kind: 'fir', x: side * (edge + 2.01 + rng()), z: z + 1.39, scale: 0.63 + rng() * 0.63 })
    }
  }
  for (let i = 0; i < 180; i++) {
    const x = (rng() - 0.5) * 39,
      z = (rng() - 0.5) * 39
    if (Math.max(Math.abs(x), Math.abs(z)) < edge + 3.86) continue
    out.push({ kind: 'fir', x, z, scale: 0.63 + rng() * 1.42, far: true })
  }
  return out.sort((a, b) => a.z - b.z)
}

export function paint(size, draw) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const c = canvas.getContext('2d')
  c.lineCap = 'round'
  c.lineJoin = 'round'
  draw(c, size)
  return canvas
}

export function rounded(c, x, y, w, h, r, color) {
  c.fillStyle = color
  c.beginPath()
  c.roundRect(x - w / 2, y - h / 2, w, h, r)
  c.fill()
}

export function light(c, x, y, r, color) {
  const g = c.createRadialGradient(x, y, 0.01, x, y, r)
  g.addColorStop(0, color)
  g.addColorStop(1, color.slice(0, 7) + '00')
  c.fillStyle = g
  c.fillRect(x - r, y - r, 2 * r, 2 * r)
}

// Glazed ice tiles with bevels and a little moonlight. Paint once per board.
export function rink(n) {
  return paint(1024, (c, w) => {
    c.scale(w / n, w / n)
    c.fillStyle = '#6697c3'
    c.fillRect(0, 0, n, n)
    const rng = random()
    for (let i = 0; i < n; i++)
      for (let j = 0; j < n; j++) {
        const x = i + 0.5,
          y = j + 0.5
        rounded(c, x, y, 0.985, 0.985, 0.086, '#91bddd')
        rounded(c, x, y - 0.023, 0.976, 0.937, 0.076, '#ecfbff')
        const g = c.createLinearGradient(i, j, i + 0.44, j + 0.997)
        const pale = (i + j) % 2
        g.addColorStop(0, pale ? '#d5f2ff' : '#badff5')
        g.addColorStop(1, pale ? '#b3daf6' : '#9bcbea')
        rounded(c, x + 0.012, y - 0.004, 0.94, 0.907, 0.069, g)
        if (rng() < 0.27) {
          c.fillStyle = '#ffffff60'
          for (let k = 0; k < 3; k++)
            c.fillRect(x + rng() * 0.62 - 0.31, y + rng() * 0.62 - 0.31, 0.031, 0.031)
        }
      }
    const shine = c.createLinearGradient(0.12 * n, 0, n, n * 0.67)
    for (const [f, a] of [
      [0, 0],
      [0.21, 0],
      [0.211, 0.1],
      [0.294, 0.1],
      [0.295, 0],
      [0.669, 0],
      [0.67, 0.13],
      [0.69, 0.13],
      [0.691, 0],
      [1, 0],
    ])
      shine.addColorStop(f, 'rgba(255,255,255,' + a + ')')
    c.fillStyle = shine
    c.fillRect(0, 0, n, n)
    const edge = c.createRadialGradient(n / 2, n / 2, n * 0.27, n / 2, n / 2, n * 0.733)
    edge.addColorStop(0, '#3572af00')
    edge.addColorStop(1, '#24538f55')
    c.fillStyle = edge
    c.fillRect(0, 0, n, n)
  })
}

export function landscape(list, drawFir) {
  return paint(1024, (c, w) => {
    c.scale(w / 42, w / 42)
    c.translate(21, 21)
    c.fillStyle = '#081638'
    c.fillRect(-21, -21, 42, 42)
    light(c, 0, 0, 20.9, '#5187ba')
    for (const { x, z, kind, scale: s, far } of list) {
      light(c, x + 0.2 * s, z + 0.35 * s, s * 1.21, '#071938db')
      if (far && drawFir) {
        c.save()
        c.translate(x, z)
        c.scale(s, s)
        drawFir(c, true)
        c.restore()
      }
      if (kind === 'house') light(c, x, z + s * 0.816, s * 1.26, '#ffac5397')
    }
    const rng = random()
    c.fillStyle = '#d6e9ff61'
    for (let i = 0; i < 420; i++) c.fillRect(rng() * 38 - 19, rng() * 38 - 19, 0.039, 0.039)
  })
}
