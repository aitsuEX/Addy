import * as THREE from 'three'
import { Gravity } from './gravity.ts'
import { Relics } from './stage.ts'

/** The galaxy lights the objects: as a reflection everywhere, and as three lamps where its brightest parts are. */
export function light(scene: THREE.Scene, renderer: THREE.WebGLRenderer, sky: THREE.Texture, zUp = true) {
  const at = (x: number, y: number, z: number) => zUp ? new THREE.Vector3(x, y, z) : new THREE.Vector3(x, z, -y)
  const gen = new THREE.PMREMGenerator(renderer), env = sky.clone(); env.mapping = THREE.EquirectangularReflectionMapping; env.needsUpdate = true
  scene.environment = gen.fromEquirectangular(env).texture; scene.environmentIntensity = 1.6; gen.dispose(); env.dispose()
  if (zUp) scene.environmentRotation.x = Math.PI / 2
  for (const [c, k, p] of [[0xffdcb0, 2.6, at(-3, -5, 5)], [0xffb070, 3.2, at(3, 7, 3)], [0xa05cff, 3, at(7, -1, 1)], [0x4a74ff, 2.2, at(-7, 1, 1)]] as const) { const l = new THREE.DirectionalLight(c, k); l.position.copy(p); scene.add(l) }
}

export async function start(canvas: HTMLCanvasElement, maxPixels: number) {
  const loader = new THREE.TextureLoader()
  const load = async (name: string, mips = false) => {
    const t = await loader.loadAsync(`scene/${name}.webp`)
    t.wrapS = THREE.RepeatWrapping; t.wrapT = mips ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping
    if (!mips) { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter }
    return t
  }
  const [sky, soft, disc, wood] = await Promise.all([load('sky'), load('sky-soft'), load('disc'), load('wood', true)])
  const gravity = new Gravity(canvas, { sky, soft, disc, wood }, maxPixels), relics = new Relics()
  light(relics.scene, gravity.renderer, sky)
  return { gravity, relics }
}
