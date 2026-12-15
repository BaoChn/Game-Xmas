import { mountGame } from './main'
import { ClassicTour } from './classic'
import lamps from './art/lamps.webp'

export function mount(request) {
  return mountGame('classic', request, ClassicTour, { lamps })
}
