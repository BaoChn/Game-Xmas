import { mountGame } from './main'
import { MapView } from './iso/view'
import lodge from './art/lodge.webp'
import town from './art/town.webp'
import bakery from './art/bakery.webp'
import post from './art/post.webp'
import arch from './art/arch.webp'

export function mount(request) {
  return mountGame('iso', request, MapView, { lodge, town, bakery, post, arch })
}
