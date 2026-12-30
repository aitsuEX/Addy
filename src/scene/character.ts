import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { BOARD_Z, CAMERA, LOOK_AT, onPlane, project, type View } from './world.ts'

const HEIGHT = 2.75, MODEL_HEIGHT = 4.12
const damp = (a: number, b: number, k: number, dt: number) => a + (b - a) * (1 - Math.exp(-k * dt))
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x))

/** The shirt's checks. Each panel carries them at its own offset (see tools/rig.py), so they never quite line up. */
function plaid() {
  const n = 256, c = Object.assign(document.createElement('canvas'), { width: n, height: n }), g = c.getContext('2d')!
  g.fillStyle = '#7d1c33'; g.fillRect(0, 0, n, n)
  g.fillStyle = 'rgb(48 28 84 / .6)'; g.fillRect(0, 0, n / 2, n); g.fillRect(0, 0, n, n / 2)
  for (const [at, w, col] of [[0.75, 0.056, '#dccfbc'], [0.25, 0.07, '#efb45e']] as const) {
    g.fillStyle = col; g.fillRect((at - w / 2) * n, 0, w * n, n); g.fillRect(0, (at - w / 2) * n, n, w * n)
  }
  const t = new THREE.CanvasTexture(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(4 / 0.23, 4 / 0.23); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4
  return t
}

export type Mood = 'idle' | 'wave' | 'hype' | 'whoa' | 'read'

export class Character {
  readonly scene = new THREE.Scene()
  readonly camera = new THREE.PerspectiveCamera()
  foot = new THREE.Vector2()
  private body = new THREE.Group()
  private parts: Record<string, THREE.Object3D> = {}
  private rest: Record<string, THREE.Quaternion> = {}
  private size: Record<string, number> = {} // compressed parts arrive with their own scale
  private lids = 1
  private lips = 1
  private look = { x: 0, y: 0, tx: 0, ty: 0 }
  private mood: Mood = 'wave'
  private since = 0
  private talking = 0
  private blink = 2
  private hop = 0
  private lag = 0

  constructor(gltf: THREE.Object3D) {
    const col: Record<string, [number, number, number?]> = { skin: [0x9c6844, 0.6], hair: [0x0d0b20, 0.42], tank: [0xe9dfca, 0.9], shirt: [0xffffff, 0.92], denim: [0x2c3d63, 0.88], shoe: [0xe6dfd0, 0.6], ink: [0x120a14, 0.35], wh: [0xf8f2e4, 0.4], mo: [0x5a1420, 0.5], pick: [0xf3a93c, 0.25] }
    const lit: Record<string, number> = { star: 0xffc266, fk: 0xffb85c }
    gltf.traverse(o => {
      this.parts[o.name] = o; this.rest[o.name] = o.quaternion.clone(); this.size[o.name] = o.scale.y
      const m = o as THREE.Mesh; if (!m.isMesh) return
      const n = (m.material as THREE.Material).name.split('.')[0]; m.frustumCulled = false
      if (lit[n]) { m.material = new THREE.MeshBasicMaterial({ color: lit[n] }); return }
      const [color, roughness] = col[n] ?? [0xffffff, 0.8]
      m.material = new THREE.MeshStandardMaterial({ color, roughness, side: THREE.DoubleSide, map: n === 'shirt' ? plaid() : null })
      if (n === 'pick') (m.material as THREE.MeshStandardMaterial).emissive.set(0x6b3d08)
    })
    const up = new THREE.Group(); up.rotation.x = Math.PI / 2; up.add(gltf) // glTF is y-up, this world is z-up
    this.body.add(up); this.body.position.z = BOARD_Z; this.body.scale.setScalar(HEIGHT / MODEL_HEIGHT)
    this.scene.add(this.body, new THREE.HemisphereLight(0x6f78ff, 0x3a1e2e, 1.1))
    const sun = (c: number, k: number, x: number, y: number, z: number) => { const l = new THREE.DirectionalLight(c, k); l.position.set(x, y, z); this.scene.add(l) }
    sun(0xffd9a8, 2.5, -2, -5, 4)  // soft key, so the face reads
    sun(0xffb070, 3.4, 5, 7, 2.5)  // the disc, from behind
    sun(0x9b5cff, 2.6, 7, -1, 1.5) // violet side of the sky
    sun(0x3f6bff, 1.8, -7, 3, 2)
    this.camera.up.set(0, 0, 1); this.camera.position.set(...CAMERA); this.camera.lookAt(...LOOK_AT)
  }

  static async load(url: string) {
    const g = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(url)
    return new Character(g.scene)
  }

  /** The board position that shows up `at` (fraction of width from the middle) on screen, `y` along the neck. */
  spot(v: View, at: number, y: number): [number, number] {
    const row = project([0, y, BOARD_Z], v)[1]
    return onPlane((0.5 + at) * v.w, row, BOARD_Z, v) ?? [-3, y]
  }
  stand(x: number, y: number, facing: number) { this.foot.set(x, y); this.body.position.x = x; this.body.position.y = y; this.body.rotation.z = facing }

  frame(v: View) {
    const c = this.camera
    c.fov = 2 * Math.atan(v.fov * v.h / v.w / 2) * 180 / Math.PI; c.aspect = v.w / v.h; c.near = 0.5; c.far = 60
    c.updateProjectionMatrix()
    c.projectionMatrix.elements[8] = -2 * v.cx; c.projectionMatrix.elements[9] = -2 * v.cy * v.w / v.h
    c.projectionMatrixInverse.copy(c.projectionMatrix).invert()
  }

  /** Where the speech bubble's corner goes, in CSS pixels. */
  mouth(v: View, left = false) { return project([this.foot.x + (left ? -0.75 : 0.95), this.foot.y - 0.3, BOARD_Z + HEIGHT * 0.66], v) }
  head(v: View) { return project([this.foot.x, this.foot.y, BOARD_Z + HEIGHT * 0.78], v) }
  contains(x: number, y: number, v: View) {
    const [a, b] = this.head(v), [, f] = project([this.foot.x, this.foot.y, BOARD_Z], v), s = f - b
    return Math.abs(x - a) < s * 0.32 && y > b - s * 0.3 && y < f
  }

  lookAt(x: number, y: number, v: View) {
    const [a, b] = this.head(v); this.look.tx = clamp((x - a) / v.w * 1.8, -1, 1); this.look.ty = clamp((y - b) / v.h * 1.6, -1, 1)
  }
  feel(m: Mood) { this.mood = m; this.since = 0; if (m === 'hype') this.hop = 1 }
  say(seconds: number) { this.talking = seconds }

  update(t: number, dt: number) {
    const P = this.parts, R = this.rest, l = this.look, q = new THREE.Quaternion(), e = new THREE.Euler()
    const turn = (n: string, x: number, y: number, z: number) => { P[n]?.quaternion.copy(R[n]).multiply(q.setFromEuler(e.set(x, y, z))) }
    this.since += dt; this.talking = Math.max(0, this.talking - dt); this.hop = Math.max(0, this.hop - dt * 1.7)
    if (this.since > 3.2 && this.mood !== 'read') this.mood = 'idle'
    const px = l.x; l.x = damp(l.x, l.tx, 5, dt); l.y = damp(l.y, l.ty, 5, dt); this.lag = damp(this.lag, (l.x - px) / Math.max(dt, 0.008), 6, dt)
    const beat = Math.sin(t * 1.7), talk = this.talking > 0 ? 1 : 0, fade = clamp(3.2 - this.since, 0, 1), wave = this.mood === 'wave' ? fade : 0, hype = this.mood === 'hype' ? fade : 0, whoa = this.mood === 'whoa' ? fade : 0
    turn('hips', 0, Math.sin(t * 0.8) * 0.03, Math.sin(t * 0.85) * 0.018)
    turn('chest', beat * 0.012 - whoa * 0.12, l.x * 0.12, Math.sin(t * 0.85 + 1) * 0.02)
    turn('head', l.y * 0.28 - 0.03 - whoa * 0.1 + talk * Math.sin(t * 9) * 0.025, l.x * 0.5 - 0.1, Math.sin(t * 0.6) * 0.035 - l.x * 0.06 + hype * Math.sin(t * 12) * 0.05)
    turn('upperArm', 0, 0, beat * 0.03 + hype * 0.3 + whoa * 0.25)
    turn('foreArm', beat * 0.04, 0, wave * Math.sin(t * 8) * 0.28 + talk * Math.sin(t * 5) * 0.07 + hype * Math.sin(t * 14) * 0.2)
    turn('hair', -this.lag * 0.01, 0, -this.lag * 0.03 + beat * 0.008); turn('stars', -this.lag * 0.01, 0, -this.lag * 0.03 + beat * 0.008)
    this.blink -= dt; if (this.blink < -0.13) this.blink = 1.8 + (Math.sin(t * 91) + 1) * 2
    const lid = this.blink < 0 ? 0.08 : 1 + whoa * 0.25
    this.lids = damp(this.lids, lid, 40, dt)
    for (const n of ['eyeL', 'eyeR']) if (P[n]) P[n].scale.y = this.size[n] * this.lids
    this.lips = talk ? 0.72 + 0.4 * Math.abs(Math.sin(t * 11) * Math.sin(t * 6.3)) : damp(this.lips, 1, 10, dt)
    if (P.mouth) P.mouth.scale.y = this.size.mouth * this.lips
    this.body.position.z = BOARD_Z + Math.abs(Math.sin(this.hop * Math.PI * 2)) * 0.22 * this.hop
  }
}
