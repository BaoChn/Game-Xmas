// Screen-space sky keeps distant stars steady while the camera tracks the toy.
export function nightSky(room, aspect) {
  const c = document.createElement('canvas')
  c.width = Math.min(2560, Math.round(1450 * aspect))
  c.height = Math.min(2000, Math.round(c.width / aspect))
  const w = c.width,
    h = c.height
  const a = c.getContext('2d')
  let seed = 22
  const rand = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
  function glow(x, y, rx, ry, color) {
    a.save()
    a.translate(x, y)
    a.scale(rx, ry)
    const fill = a.createRadialGradient(0, 0, 0, 0, 0, 1)
    fill.addColorStop(0, color)
    fill.addColorStop(1, 'transparent')
    a.fillStyle = fill
    a.fillRect(-1, -1, 2, 2)
    a.restore()
  }
  const sky = a.createLinearGradient(0, 0, 0, h)
  sky.addColorStop(0, room ? '#1b1634' : '#061331')
  sky.addColorStop(0.57, room ? '#563049' : '#153971')
  sky.addColorStop(1, room ? '#171329' : '#081739')
  a.fillStyle = sky
  a.fillRect(0, 0, w, h)
  glow(w * 0.52, 0.41 * h, 0.65 * w, 0.65 * h, room ? '#ca714a96' : '#3475bdb0')
  glow(w * 0.7, 0.28 * h, 0.44 * w, 0.36 * h, room ? '#f8924119' : '#158cba48')
  glow(w * 0.27, 0.4 * h, 0.35 * w, 0.48 * h, room ? '#ff8f4222' : '#7765ff3b')
  for (let i = 0; i < (w * h) / 2900; i++) {
    const x = w * rand(),
      y = h * rand(),
      s = ((0.22 + rand() ** 5 * 1.64) * h) / 1140
    a.globalAlpha = (0.32 + 0.64 * rand()) * (room ? 0.46 : 1)
    a.fillStyle = i % 7 === 0 ? '#ffe2a0' : '#c8e0ff'
    a.beginPath()
    a.arc(x, y, s, 0, Math.PI * 2)
    a.fill()
    if (i % 23 === 0) {
      glow(x, y, 8 * s, 8 * s, '#fff9d669')
      for (const angle of [0, Math.PI / 2]) {
        a.beginPath()
        a.ellipse(x, y, 0.62 * s, 4.5 * s, angle, 0, Math.PI * 2)
        a.fill()
      }
    }
  }
  a.globalAlpha = 1
  return c
}
