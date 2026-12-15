import transit from './art/transit.webp'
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
  transit,
  cats,
  cat,
  snow,
  room,
  globe,
  hud,
  items,
}

export function applyArt(assets) {
  Object.assign(art, assets)
  Object.assign(previews, {
    snow: art.town,
    room: art.lodge,
    bakery: art.bakery,
    post: art.post,
    arch: art.arch,
  })
  for (const [name, url] of Object.entries(art)) {
    document.documentElement.style.setProperty('--art-' + name, url ? 'url("' + url + '")' : 'none')
  }
}
