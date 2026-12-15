import { mountGame } from './main'
import { Orbit } from './iso/orbit'
import lodge from './art/three-lodge.webp'
import town from './art/three-town.webp'
import bakery from './art/three-bakery.webp'
import post from './art/three-post.webp'
import arch from './art/three-arch.webp'

export function mount(request) {
  return mountGame('three', request, Orbit, { lodge, town, bakery, post, arch })
}
