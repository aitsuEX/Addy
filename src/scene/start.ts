import * as THREE from 'three'
import { Gravity } from './gravity.ts'
import { Character } from './character.ts'

export async function start(canvas: HTMLCanvasElement, maxPixels: number) {
  const loader = new THREE.TextureLoader()
  const load = async (name: string, mips = false) => {
    const t = await loader.loadAsync(`scene/${name}.webp`)
    t.wrapS = THREE.RepeatWrapping; t.wrapT = mips ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping
    if (!mips) { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter }
    return t
  }
  const [sky, soft, disc, wood, fret] = await Promise.all([load('sky'), load('sky-soft'), load('disc'), load('wood', true), Character.load('scene/fret.glb').catch(e => { console.warn('The character did not load.', e) })])
  return { gravity: new Gravity(canvas, { sky, soft, disc, wood }, maxPixels), fret }
}
