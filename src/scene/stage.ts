import * as THREE from 'three'
import { MeshSurfaceSampler } from 'three/addons/math/MeshSurfaceSampler.js'
import { makeRelics } from './relics.ts'
import { ahead, viewAt, type V3, type View } from './world.ts'

const FAR = 2.9 // how far in front of each stop its object floats
const GRAINS = 2400
const ease = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }

/** Loose stardust that gathers into the object's surface, and comes apart again as we fly through it. */
function sparks(group: THREE.Group) {
  const meshes: [THREE.Mesh, number][] = [], at = new Float32Array(GRAINS * 3), luck = new Float32Array(GRAINS * 4), p = new THREE.Vector3(), m = new THREE.Matrix4()
  group.updateWorldMatrix(true, true); const home = group.matrixWorld.clone().invert()
  group.traverse(o => { if (o instanceof THREE.Mesh) { o.geometry.computeBoundingSphere(); meshes.push([o, o.geometry.boundingSphere!.radius ** 2 * (o instanceof THREE.InstancedMesh ? o.count : 1)]) } })
  const all = meshes.reduce((n, [, a]) => n + a, 0); let i = 0
  meshes.forEach(([o, a], k) => {
    const s = new MeshSurfaceSampler(o).build(), end = k === meshes.length - 1 ? GRAINS : Math.min(GRAINS, i + Math.round(GRAINS * a / all))
    for (; i < end; i++) {
      s.sample(p); if (o instanceof THREE.InstancedMesh) { o.getMatrixAt(i % o.count, m); p.applyMatrix4(m) }
      p.applyMatrix4(o.matrixWorld).applyMatrix4(home).toArray(at, i * 3); for (let j = 0; j < 4; j++) luck[i * 4 + j] = Math.random()
    }
  })
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(at, 3)); g.setAttribute('luck', new THREE.BufferAttribute(luck, 4))
  const dots = new THREE.Points(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { k: { value: 0 }, px: { value: 1 } },
    vertexShader: /* glsl */ `attribute vec4 luck; uniform float k, px; varying vec4 c;
      void main(){
        float t = smoothstep(luck.z * .4, luck.z * .4 + .5, k), a = luck.x * 6.2832 + (1. - t) * 2.5, h = luck.y * 2. - 1., r = 1.2 + 5. * luck.w * luck.w;
        vec3 to = (modelMatrix * vec4(position, 1.)).xyz, from = to + r * vec3(vec2(cos(a), sin(a)) * sqrt(1. - h * h), h);
        vec3 q = mix(from, to, t * t);
        vec4 e = viewMatrix * vec4(q, 1.); gl_Position = projectionMatrix * e; gl_PointSize = clamp(px * (.006 + .012 * luck.w) / -e.z, 1., 14.);
        c = vec4(mix(vec3(1., .62, .25), vec3(1., .93, .8), luck.w), smoothstep(.3, 1.5, -e.z) * (1. - smoothstep(.8, 1., k)) * .8);
      }`,
    fragmentShader: `varying vec4 c; void main(){ gl_FragColor = vec4(c.rgb, c.a * smoothstep(.5, .1, length(gl_PointCoord - .5))); }`,
  }))
  dots.frustumCulled = false; dots.matrixAutoUpdate = false
  return dots
}

/** The six project objects. Each waits as stardust at its own place in the galaxy, springs together when you arrive, opens up as you read, and scatters as you fly on through it. */
export class Relics {
  readonly scene = new THREE.Scene()
  readonly camera = new THREE.PerspectiveCamera()
  /** The lamps, which travel with us. */
  readonly rig = new THREE.Group()
  /** Turned by hand. */
  spin = 0
  /** Where the pointer is, -1 to 1: the object leans toward it. */
  lean = { x: 0, y: 0 }
  private nod = { x: 0, y: 0 }
  private flash = new THREE.PointLight(0xffb860, 0, 6)
  private items = makeRelics().map(r => {
    const hang = new THREE.Group(), turn = new THREE.Group(); hang.add(turn); turn.rotation.x = Math.PI / 2; turn.add(r.group); this.scene.add(hang)
    r.update(0, 0, 0); const dots = sparks(r.group); this.scene.add(dots)
    // every part gets a holder that can push it away from the middle
    const parts = [...r.group.children].map(c => {
      const mid = new THREE.Box3().setFromObject(c).getCenter(new THREE.Vector3()); r.group.worldToLocal(mid)
      const holder = new THREE.Group(); holder.add(c); r.group.add(holder); return { holder, away: mid.lengthSq() > 0.002 ? mid.normalize() : new THREE.Vector3() }
    })
    return { ...r, hang, dots, parts, home: [0, 0, 0] as V3, yaw: 0, size: 1, tilt: r.group.rotation.x, come: 0, pop: 0, v: 0 }
  })

  constructor() { this.camera.matrixAutoUpdate = false; this.scene.add(this.flash, this.rig) }

  place(w: number, h: number) {
    const tall = w <= h
    this.items.forEach((o, i) => { const v = viewAt(i + 1, w, h); o.yaw = -Math.atan2(v.fwd[0], v.fwd[1]); o.home = ahead(v, tall ? 0 : 0.045, (tall ? 0.06 : 0.05) * h / w, FAR); o.size = tall ? 0.6 : 0.68 })
  }

  /** `s` is the place on the way down, `read` how far through that stop's text. `dt` 0 means motion is off. */
  update(s: number, read: number, clock: number, dt: number, v: View) {
    const c = this.camera, now = Math.round(s), still = !dt
    c.fov = 2 * Math.atan(v.fov * v.h / v.w / 2) * 180 / Math.PI; c.aspect = v.w / v.h; c.near = 0.1; c.far = 2400; c.updateProjectionMatrix()
    c.matrix.makeBasis(new THREE.Vector3(...v.right), new THREE.Vector3(...v.up), new THREE.Vector3(...v.fwd).negate()).setPosition(...v.at); c.updateMatrixWorld(true)
    for (const k of ['x', 'y'] as const) this.nod[k] += (this.lean[k] - this.nod[k]) * (1 - Math.exp(-dt * 5))
    this.flash.intensity = 0; this.rig.rotation.z = this.items[Math.min(this.items.length, Math.max(1, now)) - 1].yaw
    this.items.forEach((o, i) => {
      const d = s - (i + 1), gone = ease(0.022, 0.07, d), due = d > -0.13
      // the dust gathers first; the solid object springs out of it toward us and settles back
      o.come = still ? +due : Math.min(1, Math.max(0, o.come + (due ? dt / 1.5 : -dt / 0.35)))
      const goal = o.come > 0.42 ? 1 : 0
      if (still) { o.pop = goal; o.v = 0 } else { o.v += ((goal - o.pop) * 110 - o.v * 9.5) * dt; o.pop = Math.max(0, o.pop + o.v * dt) }
      o.hang.visible = o.pop > 0.01 && gone < 0.6; o.dots.visible = !still && Math.abs(d) < 0.6 && (o.come < 1 || gone > 0)
      if (!o.hang.visible && !o.dots.visible) return
      const near = now === i + 1, apart = Math.max(1 - ease(0.42, 0.95, o.come), gone), shrink = 1 - ease(0.1, 0.6, gone); o.hang.rotation.z = o.yaw
      o.group.rotation.y = (i % 2 ? 0.45 : -0.45) + (near ? this.spin : 0) + this.nod.x * 0.35 + Math.sin(clock * 0.35 + i) * 0.1 - apart * 1.6
      o.group.rotation.x = o.tilt + this.nod.y * 0.22
      const set = (pop: number) => {
        const back = (pop - 1) * 1.1, size = o.size * Math.min(1.25, pop)
        o.hang.position.set(o.home[0] + Math.sin(o.yaw) * back, o.home[1] - Math.cos(o.yaw) * back, o.home[2] + Math.sin(clock * 0.9 + i * 2) * 0.02); o.hang.scale.setScalar(size)
      }
      if (o.dots.visible) { // they aim for where the object will be, not where it is
        set(1); o.hang.updateMatrixWorld(true); o.dots.matrix.copy(o.group.matrixWorld); o.dots.matrixWorldNeedsUpdate = true
        const u = (o.dots.material as THREE.ShaderMaterial).uniforms; u.k.value = Math.min(o.come, 1 - gone); u.px.value = v.h * Math.min(devicePixelRatio, 2) / (v.fov * v.h / v.w)
      }
      set(Math.max(0.001, o.pop * shrink))
      for (const p of o.parts) p.holder.position.copy(p.away).multiplyScalar(apart * 0.45)
      o.update(near ? read : d < 0 ? 0 : 1, clock, apart)
      if (apart > 0 && o.pop > 0.01) { this.flash.position.copy(o.hang.position); this.flash.intensity = apart * 9 }
    })
  }
}
