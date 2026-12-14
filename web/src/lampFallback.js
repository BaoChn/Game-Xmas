import { art } from './art'
import { W, H } from './data'

let sheet

// The bright snow scene stays untouched when all lamps are on. Overlay the
// unlit glass and its surroundings, using the masks baked in test/render.mjs.
export function drawLamps(ctx, lamps = {}) {
  const { leftLamp = true, rightLamp = true, leftWall = true, rightWall = true } = lamps
  if (leftLamp && rightLamp && leftWall && rightWall) return
  if (!sheet) {
    sheet = new Image()
    sheet.src = art.lamps
  }
  if (!sheet.naturalWidth) return
  const scale = sheet.naturalWidth / W
  const height = sheet.naturalHeight / 4
  function paint(row, x, width) {
    ctx.drawImage(sheet, x * scale, row * height, width * scale, height, x, H / 3, width, (2 * H) / 3)
  }
  ctx.save()
  ctx.globalAlpha = 1
  ctx.globalCompositeOperation = 'source-over'
  // Rows 1–3 include the overlapping wall reflections on the central steps.
  const walls = (leftWall ? 0 : 1) + (rightWall ? 0 : 2)
  if (walls) paint(walls, 0, W)
  // Row zero contains both posts. Their pools end well before one another.
  const split = 972
  if (!leftLamp) paint(0, 0, split)
  if (!rightLamp) paint(0, split, W - split)
  ctx.restore()
}
