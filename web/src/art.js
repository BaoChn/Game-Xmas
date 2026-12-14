import cats from './art/cats.webp'
import cat from './art/cat.webp'
import snow from './art/snow.webp'
import lamps from './art/lamps.webp'
import room from './art/room.webp'
import globe from './art/globe.webp'
import miniature from './art/miniature.webp'
import hud from './art/hud.webp'
import items from './art/items.webp'

export const previews = { snow, room, globe: miniature }
export const art = { cats, cat, snow, lamps, room, globe, hud, items }

// Both builds share the same assets. The standalone HTML embeds each image once.
for (const [name, url] of Object.entries(art)) {
  document.documentElement.style.setProperty('--art-' + name, 'url("' + url + '")')
}
