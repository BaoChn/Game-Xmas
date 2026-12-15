import { mountGame } from './main'
import { Tour } from './iso/tour'
import transit from './art/transit.webp'
import town from './art/town.webp'
import lodge from './art/lodge.webp'

export function mount(request) {
  return mountGame('iso', request, Tour, { town, lodge, transit })
}
