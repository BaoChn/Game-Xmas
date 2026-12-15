import cats from './art/cats.webp'
import cat from './art/cat.webp'
import snow from './art/snow.webp'
import room from './art/room.webp'
import globe from './art/globe.webp'
import miniature from './art/miniature.webp'
import hud from './art/hud.webp'
import items from './art/items.webp'

export const previews = { snow, room, globe: miniature }
export const art = {
  town: null,
  lodge: null,
  transit: null,
  cats,
  cat,
  snow,
  lamps: null,
  room,
  globe,
  hud,
  items,
}

export function applyArt(assets) {
  Object.assign(art, { town: null, lodge: null, transit: null, lamps: null }, assets)
  previews.snow = art.town || snow
  previews.room = art.lodge || room
  for (const [name, url] of Object.entries(art)) {
    document.documentElement.style.setProperty('--art-' + name, url ? 'url("' + url + '")' : 'none')
  }
}
