// The guide is above both renderers and shares its exact hit area with SnowBuild.
export function drawSnowTarget(c, build) {
  const { time, stage, count, landing } = build
  const { scale } = build.layout
  const u = Math.max(0.64, scale / 155)
  const tau = 2 * Math.PI
  const ready = stage === 'place'
  c.save()
  c.lineCap = 'round'
  for (let i = 2; i >= count; i--) {
    const { x, y, rx, ry } = build.outline(i)
    const next = i === count
    c.beginPath()
    c.ellipse(x, y, rx, ry, 0, 0, tau)
    c.fillStyle = next && ready ? '#fff2aa52' : '#eaf6ff26'
    c.fill()
    c.setLineDash(next ? [7 * u, 7 * u] : [2 * u, 7 * u])
    c.lineDashOffset = next ? -time * 13 * u : 0
    c.lineWidth = (next ? 3 : 2) * u
    c.shadowBlur = next ? 8 : 0
    c.shadowColor = ready ? '#ffb12f' : '#244d94'
    c.strokeStyle = !next ? '#fff9' : ready ? '#ffe887' : '#fff'
    c.stroke()
    c.shadowBlur = 0
    if (next) {
      c.fillStyle = ready ? '#ffedba' : '#f5fcff'
      c.shadowColor = '#19335b'
      c.shadowBlur = 4
      c.font = 'bold ' + Math.round(29 * u) + 'px Georgia,serif'
      c.textBaseline = 'middle'
      c.textAlign = 'center'
      c.fillText(i + 1, x, y)
      c.shadowBlur = 0
    }
  }
  if (ready && !build.drag) {
    const { x, y, rx } = build.target
    const b = build.ball
    c.setLineDash([1.5 * u, 10 * u])
    c.lineDashOffset = time * 26 * u
    c.lineWidth = 3 * u
    c.strokeStyle = '#ffe8a6'
    c.beginPath()
    c.moveTo(b.x - b.r * 0.85, b.y - b.r * 0.8)
    c.quadraticCurveTo(b.x - b.r * 1.5, y - scale * 0.37, x + 1.12 * rx, y)
    c.stroke()
  }
  if (landing) {
    const { x, y, rx, ry } = build.burst
    c.fillStyle = '#fff'
    for (let i = 0; i < 28; i++) {
      const a = (i * tau) / 28
      const d = 1 + (1 - landing) * (0.27 + (i % 4) * 0.17)
      c.beginPath()
      c.arc(
        x + rx * d * Math.cos(a),
        y + ry * (d * Math.sin(a) + (1 - landing) ** 2),
        u * landing * (1.7 + (i % 3)),
        0,
        tau,
      )
      c.fill()
    }
  }
  c.restore()
}
