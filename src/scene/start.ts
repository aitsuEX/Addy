import * as THREE from 'three'
import { Gravity } from './gravity.ts'
import { Relics } from './stage.ts'

/** The galaxy lights the objects a little, as a reflection; a warm key lamp does most of the work and violet only touches the edges. */
export function light(scene: THREE.Scene, renderer: THREE.WebGLRenderer, sky: THREE.Texture, zUp = true) {
  const at = (x: number, y: number, z: number) => zUp ? new THREE.Vector3(x, y, z) : new THREE.Vector3(x, z, -y)
  const gen = new THREE.PMREMGenerator(renderer), env = sky.clone(); env.mapping = THREE.EquirectangularReflectionMapping; env.needsUpdate = true
  scene.environment = gen.fromEquirectangular(env).texture; scene.environmentIntensity = 0.55; gen.dispose(); env.dispose()
  if (zUp) scene.environmentRotation.x = Math.PI / 2
  for (const [c, k, p] of [[0xfff1e0, 2.6, at(-3, -5, 5)], [0xffb070, 3.2, at(3, 7, 3)], [0xa05cff, 0.7, at(7, -1, 1)], [0x6a84ff, 0.7, at(-7, 1, 1)]] as const) { const l = new THREE.DirectionalLight(c, k); l.position.copy(p); scene.add(l) }
}

export async function start(canvas: HTMLCanvasElement, maxPixels: number) {
  const loader = new THREE.TextureLoader()
  const load = async (name: string) => {
    const t = await loader.loadAsync(`scene/${name}.webp`)
    t.wrapS = THREE.RepeatWrapping; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter
    return t
  }
  const [sky, disc] = await Promise.all([load('sky'), load('disc')])
  const gravity = new Gravity(canvas, { sky, disc }, maxPixels), relics = new Relics()
  light(relics.scene, gravity.renderer, sky)
  return { gravity, relics }
}
