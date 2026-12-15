import * as T from 'three'

// Repeatable, scale-independent miniature patterns. All geometry details are modelled.
function texture(n, draw) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = n
  const c = canvas.getContext('2d')
  let seed = 1224
  draw(c, n, () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  return map
}
const { PI, cos, sin } = Math
function dot(c, x, y, r, color) {
  c.fillStyle = color
  c.beginPath()
  c.arc(x, y, r, 0, 2 * PI)
  c.fill()
}

export const haloTexture = () =>
  texture(128, (c, n) => {
    const g = c.createRadialGradient(64, 64, 1, 64, 64, 64)
    g.addColorStop(0, '#ffffff')
    g.addColorStop(0.21, '#ffffff88')
    g.addColorStop(0.47, '#ffffff33')
    g.addColorStop(1, '#ffffff00')
    c.fillStyle = g
    c.fillRect(0, 0, n, n)
  })

export const parquet = () =>
  texture(1536, (c, n, rnd) => {
    c.fillStyle = '#703121'
    c.fillRect(0, 0, n, n)
    c.translate(n * 0.5, n * 0.5)
    c.rotate(PI / 4)
    for (let j = -23; j <= 23; j++)
      for (let i = -23; i <= 23; i++) {
        if ((i + j) % 8 !== 0) continue
        for (let side = 0; side <= 1; side++) {
          c.save()
          c.translate((i + 5 * side) * 51, j * 51)
          c.rotate((side * PI) / 2)
          c.fillStyle = ['#c8834f', '#ce8950', '#bd7342', '#b56437', '#b56940'][Math.floor(rnd() * 5)]
          c.fillRect(0.5, 0.5, 203, 50)
          c.strokeStyle = '#ffe29d52'
          c.lineWidth = 1.4
          c.strokeRect(1.7, 1.7, 201, 48)
          for (let k = 0; k < 8; k++) {
            c.beginPath()
            const y = 5 + rnd() * 40
            c.moveTo(1, y)
            c.bezierCurveTo(54, y + 10 * rnd() - 4, 111, y + 13 * rnd() - 5, 203, y - 2 + rnd() * 4)
            c.strokeStyle = k % 2 ? '#ffe0aa2a' : '#4a1e1421'
            c.lineWidth = 0.4 + 2 * rnd()
            c.stroke()
          }
          c.restore()
        }
      }
    c.rotate(-PI / 4)
    for (const s of [0, 1]) {
      c.save()
      c.rotate((-s * PI) / 2)
      const g = c.createLinearGradient(0, -n / 2, 0, -n * 0.285)
      g.addColorStop(0, '#301029c8')
      g.addColorStop(0.42, '#30102944')
      g.addColorStop(1, '#30102900')
      c.fillStyle = g
      c.fillRect(-n / 2, -n / 2, n, n * 0.25)
      c.restore()
    }
    // Contact shadows at the hearth, marquetry, sofa, bookcase and tree.
    for (const [x, z, w, h] of [
      [-6.9, -6.9, 5, 4.4],
      [0.46, -5.46, 5.1, 2.37],
      [6.25, -7.83, 4.4, 1.63],
      [-5.5, 0.52, 3.3, 3.7],
      [-4.18, 3.42, 2.1, 1.4],
      [6.5, -4.6, 2, 2],
    ]) {
      c.save()
      c.scale(n / 18, n / 18)
      c.translate(x, z)
      c.scale(w, h)
      const ao = c.createRadialGradient(0, 0, 0.2, 0, 0, 1)
      ao.addColorStop(0, '#3a0c14cf')
      ao.addColorStop(0.55, '#3a0c1466')
      ao.addColorStop(1, '#3a0c1400')
      c.fillStyle = ao
      c.fillRect(-1, -1, 2, 2)
      c.restore()
    }
    for (const [r, w, col] of [
      [15, 21, '#753026'],
      [30, 4, '#f4ba6e'],
      [43, 10, '#a85c2e'],
    ]) {
      c.strokeStyle = col
      c.lineWidth = w
      c.strokeRect(r - n / 2, r - n / 2, n - 2 * r, n - 2 * r)
    }
  })

export const wallSilk = () =>
  texture(1024, (c, n) => {
    c.fillStyle = '#27605a'
    c.fillRect(0, 0, n, n)
    for (let k = 0; k < 40; k++) {
      c.fillStyle = '#315e52'
      c.fillRect(k * 26, 0, 13, n)
      c.fillStyle = '#ccab6944'
      c.fillRect(k * 26, 0, 1, n)
      for (let i = 0; i < 8; i++) {
        const x = k * 26 + 13,
          y = i * 170 + (k % 2 ? 85 : 0)
        c.beginPath()
        c.moveTo(x, y + 18)
        c.quadraticCurveTo(x + 7, y + 42, x, y + 57)
        c.quadraticCurveTo(x - 7, y + 42, x, y + 18)
        c.fill()
      }
    }
  })

function forest(c, n, rnd) {
  const sky = c.createLinearGradient(0, 0, 0, n)
  sky.addColorStop(0, '#132764')
  sky.addColorStop(0.6, '#6389da')
  sky.addColorStop(1, '#a2b9de')
  c.fillStyle = sky
  c.fillRect(0, 0, n, n)
  dot(c, n * 0.38, n * 0.23, n * 0.106, '#dceafe')
  for (let layer = 0; layer < 3; layer++) {
    const crest = (0.48 + layer * 0.15) * n
    c.fillStyle = ['#637eca', '#394f9d', '#96b5e7'][layer]
    c.beginPath()
    c.moveTo(0, n)
    for (let i = 0; i < 12; i++) c.lineTo(i * 0.1 * n, crest - rnd() * 0.17 * n)
    c.lineTo(n, n)
    c.fill()
    for (let i = 0; i < 16; i++) {
      const x = rnd() * n,
        y = crest + n * 0.08,
        h = (0.14 + rnd() * 0.21) * n
      for (let j = 0; j < 3; j++) {
        const tip = y - h * (1 - 0.22 * j),
          w = h * (0.12 + 0.04 * j)
        c.fillStyle = ['#526bad', '#213770', '#133566'][layer]
        c.beginPath()
        c.moveTo(x - w, tip + h * 0.44)
        c.lineTo(x, tip)
        c.lineTo(x + w, tip + h * 0.44)
        c.fill()
        c.fillStyle = '#cbcdef'
        c.beginPath()
        c.moveTo(x - w * 0.86, tip + h * 0.37)
        c.lineTo(x, tip)
        c.lineTo(x + w * 0.7, tip + h * 0.31)
        c.quadraticCurveTo(x, tip + h * 0.267, x - w * 0.86, tip + h * 0.37)
        c.fill()
      }
    }
  }
  for (let i = 0; i < 125; i++) dot(c, rnd() * n, rnd() * n, (0.001 + 0.006 * rnd()) * n, '#fffefeaa')
}

export const winterPane = () => texture(256, forest)
export const print = () =>
  texture(256, (c, n, rnd) => {
    forest(c, n, rnd)
    c.fillStyle = '#dc6a46'
    c.fillRect(60, 150, 99, 66)
    c.fillStyle = '#fff1b8'
    c.beginPath()
    c.moveTo(40, 156)
    c.lineTo(111, 112)
    c.lineTo(176, 156)
    c.fill()
    for (const x of [74, 125]) c.fillRect(x, 166, 19, 25)
    c.fillStyle = '#e1dbe2'
    c.fillRect(0, 212, n, 44)
  })

function snowflake(c, x, y, r) {
  c.save()
  c.translate(x, y)
  c.scale(r, r)
  c.beginPath()
  for (let k = 0; k < 6; k++) {
    c.rotate(PI / 3)
    c.moveTo(0, 0.05)
    c.lineTo(0, 1)
    for (const dir of [-1, 1])
      for (const t of [0.3, 0.59]) {
        c.moveTo(0, t)
        c.lineTo(dir * 0.193, t + 0.197)
      }
  }
  c.lineWidth = 0.071
  c.stroke()
  c.restore()
}

export const tapestry = () =>
  texture(1024, (c, n) => {
    c.translate(n / 2, n / 2)
    c.fillStyle = '#922235'
    c.fillRect(-512, -512, n, n)
    for (const [r, color] of [
      [508, '#fcdc93'],
      [499, '#791c30'],
      [489, '#dfa956'],
      [482, '#143e37'],
      [428, '#fdd99a'],
      [422, '#a62136'],
      [302, '#631329'],
      [296, '#f2b969'],
      [291, '#84202a'],
    ])
      dot(c, 0, 0, r, color)
    for (let k = 0; k < 48; k++) {
      c.rotate(PI / 24)
      c.beginPath()
      c.moveTo(437, 0)
      c.lineTo(456, 20)
      c.lineTo(475, 0)
      c.lineTo(456, -20)
      c.closePath()
      c.strokeStyle = '#f9cf95'
      c.lineWidth = 4.7
      c.stroke()
      if (k % 3 === 0) {
        snowflake(c, 362, 0, 45)
      }
    }
    c.strokeStyle = '#e2ad6688'
    snowflake(c, 0, 0, 266)
    for (let j = 0; j < 1024; j += 4) {
      c.fillStyle = '#47152329'
      c.fillRect(-512, j - 512, 1024, 1)
    }
  })
