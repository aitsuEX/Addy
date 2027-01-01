import * as THREE from 'three'
import { makeRelics } from './relics.ts'
import { ahead, project, viewAt, type V3, type View } from './world.ts'

const FAR = 2.9 // how far in front of each stop its object floats
const ease = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }

/** The six project objects, hung along the neck. Each waits, opens up as you read, then falls into the hole. */
export class Relics {
  readonly scene = new THREE.Scene()
  readonly camera = new THREE.PerspectiveCamera()
  /** Where the current object is, for the line that ties it to its text. */
  spot: [number, number] | null = null
  /** Turned by hand. */
  spin = 0
  private items = makeRelics().map(r => { const hang = new THREE.Group(), turn = new THREE.Group(); hang.add(turn); turn.rotation.x = Math.PI / 2; turn.add(r.group); this.scene.add(hang); return { ...r, hang, home: [0, 0, 0] as V3, size: 1, tilt: r.group.rotation.x } })

  constructor() { this.camera.matrixAutoUpdate = false }

  /** Hang every object where its stop will show it: beside the words on wide screens, above them on upright ones. */
  place(w: number, h: number) {
    const tall = w <= h
    this.items.forEach((o, i) => {
      const v = viewAt(i + 1, w, h)
      o.home = ahead(v, tall ? 0 : (i % 2 ? -0.2 : 0.2) * Math.min(1, w / h / 1.6), tall ? 0.16 * h / w : 0.01, FAR); o.size = tall ? 0.56 : 0.72
    })
  }

  /** `s` is the place on the way down, `read` how far through that stop's text. Returns the shadow to cast. */
  update(s: number, read: number, clock: number, v: View): [number, number, number, number] {
    const c = this.camera, now = Math.round(s), shade: [number, number, number, number] = [0, 0, 1, 0]
    c.fov = 2 * Math.atan(v.fov * v.h / v.w / 2) * 180 / Math.PI; c.aspect = v.w / v.h; c.near = 0.1; c.far = 60; c.updateProjectionMatrix()
    c.matrix.makeBasis(new THREE.Vector3(...v.right), new THREE.Vector3(...v.up), new THREE.Vector3(...v.fwd).negate()).setPosition(...v.at); c.updateMatrixWorld(true)
    this.spot = null
    this.items.forEach((o, i) => {
      const d = s - (i + 1), here = ease(-1.25, -0.35, d), gone = ease(0.28, 0.95, d); o.hang.visible = here > 0.01 && gone < 0.99
      if (!o.hang.visible) return
      // falling in: faster and faster, and pulled long on the way, as tidal forces would
      const k = gone * gone, [x, y, z] = o.home, long = 1 + k * 5
      o.hang.position.set(x * (1 - k), y * (1 - k), z * (1 - k) + (1 - here) * -0.9 + Math.sin(clock * 0.9 + i * 2) * 0.03)
      const size = o.size * (0.35 + 0.65 * here) * (1 - k * 0.55); o.hang.scale.set(size / Math.sqrt(long), size * long, size / Math.sqrt(long))
      o.group.rotation.y = (i % 2 ? 0.4 : -0.4) + d * 0.9 + (now === i + 1 ? this.spin : 0) + Math.sin(clock * 0.35 + i) * 0.1
      o.update(now === i + 1 ? read : d < 0 ? 0 : 1, clock)
      if (now === i + 1) { this.spot = gone < 0.3 ? project(o.hang.position.toArray() as V3, v) : null; shade[0] = o.hang.position.x; shade[1] = o.hang.position.y; shade[2] = 0.8 * size; shade[3] = 0.72 * here * (1 - gone) }
    })
    return shade
  }
}
