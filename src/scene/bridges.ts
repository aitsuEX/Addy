// What leaves one film and becomes part of the next. Everything here flies ahead of the visitor, so it is placed in the
// camera's own space: x right, y up, z behind. `w` runs from 0 (still part of the old film) to 1 (part of the new one).
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import type { Relic } from './relics.ts'

/** One small piece: where it sits in its film, how big it is and what colour. */
export type Grain = { at: THREE.Vector3; size: [number, number, number]; color: THREE.Color }

const ease = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
const luck = (i: number, k: number) => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s) }
const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion()
/** Away from `from`, through `mid`, home to `to`. */
export const hop = (out: THREE.Vector3, from: THREE.Vector3, mid: THREE.Vector3, to: THREE.Vector3, w: number) => out.copy(from).lerp(mid, ease(0, 0.24, w)).lerp(to, ease(0.62, 1, w))

const p0 = V(), p1 = V(), mid = V(), s0 = V(), s1 = V(), q0 = Q(), q1 = Q(), q = Q(), e = new THREE.Euler(), m = new THREE.Matrix4(), c = new THREE.Color()

/** A crowd of little blocks. */
class Swarm {
  readonly mesh: THREE.InstancedMesh
  private out: Grain[]; private into: Grain[]; private n: number; private grow: number; private spin: number
  constructor(out: Grain[], into: Grain[], n: number, mat: THREE.Material, grow: number, spin: number) { this.out = out; this.into = into; this.n = n; this.grow = grow; this.spin = spin; this.mesh = new THREE.InstancedMesh(new RoundedBoxGeometry(1, 1, 1, 2, 0.12), mat, n); this.mesh.frustumCulled = false }
  fly(w: number, a: THREE.Matrix4, b: THREE.Matrix4, clock: number, half: number) {
    a.decompose(p0, q0, s0); b.decompose(p1, q1, s1); const k0 = s0.x, k1 = s1.x
    for (let i = 0; i < this.n; i++) {
      const f = this.out[i % this.out.length], t = this.into[i % this.into.length], k = Math.min(1, Math.max(0, (w - 0.16 * luck(i, 1)) / 0.84)), g = ease(0.05, 0.6, k), big = 1 + (this.grow - 1) * Math.sin(Math.PI * k)
      const turn = clock * 0.25 + luck(i, 2) * 6.28, r = (0.25 + luck(i, 3) * 0.75) * half
      mid.set(Math.cos(turn) * r, Math.sin(turn) * r * 0.55 - 0.05, -2.9 - luck(i, 4) * 3.5)
      p0.copy(f.at).applyMatrix4(a); p1.copy(t.at).applyMatrix4(b); hop(p0, p0.clone(), mid, p1, k)
      q.setFromEuler(e.set(k * this.spin * (1 + luck(i, 5)), k * this.spin * luck(i, 6), 0)); q.premultiply(q0).slerp(q1, ease(0.55, 1, k))
      const size = (j: 0 | 1 | 2) => Math.max(1e-4, (f.size[j] * k0 * (1 - g) + t.size[j] * k1 * g) * big)
      this.mesh.setMatrixAt(i, m.compose(p0, q, s0.set(size(0), size(1), size(2)))); this.mesh.setColorAt(i, c.copy(f.color).lerp(t.color, g))
    }
    this.mesh.instanceMatrix.needsUpdate = true; this.mesh.instanceColor!.needsUpdate = true
  }
}

const SEGMENTS = 70
/** The gold road, unrolling from the last film and reeled in by the next. */
class Road {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>
  private pts = [V(), V(), V(), V(), V()]
  private curve = new THREE.CatmullRomCurve3(this.pts)
  constructor() {
    const g = new THREE.BufferGeometry(), uv = new Float32Array((SEGMENTS + 1) * 4), index: number[] = []
    for (let i = 0; i <= SEGMENTS; i++) { uv.set([0, i / SEGMENTS, 1, i / SEGMENTS], i * 4); if (i < SEGMENTS) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2) }
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array((SEGMENTS + 1) * 6), 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(index)
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, side: THREE.DoubleSide, depthWrite: false, uniforms: { run: { value: 0 }, flat_: { value: 0 } },
      vertexShader: 'varying vec2 at; void main(){ at = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `uniform float run, flat_; varying vec2 at; void main(){ float e = abs(at.x - .5) * 2., dash = smoothstep(.12, .07, e) * step(.5, fract(at.y * 26. - run));
        vec3 gold = vec3(1., .6, .2), c = mix(gold, mix(vec3(.11, .06, .07) + gold * .1, gold, max(smoothstep(.78, .86, e), dash)), flat_);
        gl_FragColor = vec4(c, smoothstep(0., .08, at.y) * smoothstep(1., .55, at.y * flat_)); }` }))
    this.mesh.frustumCulled = false
  }
  fly(w: number, from: THREE.Vector3, truck: THREE.Vector3, to: THREE.Vector3, clock: number, half: number) {
    const sway = Math.sin(clock * 0.4) * half * 0.4, a = (d: number) => ease(0, 0.24, w - d), b = (d: number) => ease(0.62 + d, 1, w)
    const set = (i: number, x: number, y: number, z: number, late: number, last: number) => this.pts[i].copy(from).lerp(mid.set(x, y, z), a(late)).lerp(to, b(last)).addScaledVector(mid.set(0, 0, -1), i * 0.004)
    set(0, -0.15, -1.1, 0.6, 0.05, 0.1); this.pts[1].copy(truck).y -= 0.02; set(2, sway, -0.5, -7, 0, 0.03); set(3, -sway * 1.5, -0.1, -13, 0, 0); set(4, sway, 0.5, -24, 0, 0)
    const pos = this.mesh.geometry.attributes.position as THREE.BufferAttribute, open = a(0) * (1 - b(0)), wide = 0.012 + 0.2 * open, side = V(), at = V()
    for (let i = 0; i <= SEGMENTS; i++) { const t = i / SEGMENTS; this.curve.getPoint(t, at); this.curve.getTangent(t, side).cross(mid.set(0, 1, 0)).normalize().multiplyScalar(wide); pos.setXYZ(i * 2, at.x - side.x, at.y - side.y, at.z - side.z); pos.setXYZ(i * 2 + 1, at.x + side.x, at.y + side.y, at.z + side.z) }
    pos.needsUpdate = true; this.mesh.material.uniforms.run.value = clock * -1.6 - w * 30; this.mesh.material.uniforms.flat_.value = open
  }
}

/** A double of something in a film, with its own materials so the film's dust does not touch it. */
function double(o: THREE.Object3D) {
  const d = o.clone(true), own = new Map<THREE.Material, THREE.Material>(); d.scale.setScalar(1); d.position.set(0, 0, 0); d.rotation.set(0, 0, 0)
  d.traverse(c => { c.visible = true; if (c instanceof THREE.Mesh) { const a = c.material as THREE.Material; c.material = own.get(a) ?? own.set(a, a.clone()).get(a)! } })
  const g = new THREE.Group(); g.add(d); return g
}

/** The six flights between the films. The last one leads into the black hole. */
export class Bridges {
  readonly group = new THREE.Group()
  /** Where the leading thing is, for a lamp. */
  readonly lead = new THREE.Vector3()
  private crowd: (Swarm | null)[]
  private road = new Road()
  private truck: THREE.Group; private bug: THREE.Group; private light: THREE.Group
  private wings: THREE.Mesh[] = []
  private all: THREE.Object3D[]
  private films: Relic[]

  constructor(films: Relic[]) {
    this.films = films
    const [setu, sre, pen, lens, cube, dune] = films, std = (roughness: number) => new THREE.MeshStandardMaterial({ roughness, metalness: 0.15 }), none: Grain[] = [{ at: V(), size: [0, 0, 0], color: new THREE.Color(0xffc15c) }]
    this.crowd = [null, new Swarm(sre.out!, pen.into!, 84, new THREE.MeshBasicMaterial(), 2.6, 5), null, new Swarm(lens.out!, cube.into!, 64, std(0.35), 1.15, 7), new Swarm(cube.out!, dune.into!, 384, std(0.8), 1.1, 9), new Swarm(none, none, 70, new THREE.MeshBasicMaterial(), 1, 0)]
    this.truck = double(setu.hero!); this.light = double(dune.hero!); this.bug = double(lens.hero!); this.bug.children[0].rotation.x = 0
    this.bug.traverse(o => { const s = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined; if (s?.emissive) { s.emissiveIntensity = 0.34; s.color.set(0xb04a1c) } })
    const wing = new THREE.MeshBasicMaterial({ color: 0xffe2b0, transparent: true, opacity: 0.4, side: THREE.DoubleSide, depthWrite: false })
    for (const x of [-1, 1]) { const o = new THREE.Mesh(new THREE.CircleGeometry(0.2, 24).scale(1.5, 0.62, 1).translate(0.3, 0, 0).rotateX(-Math.PI / 2).rotateY(-0.35), wing); o.scale.x = x; o.position.set(x * 0.03, 0.12, -0.12); this.wings.push(o); this.bug.add(o) }
    this.all = [this.road.mesh, this.truck, this.bug, this.light, ...this.crowd.flatMap(s => s ? [s.mesh] : [])]
    this.group.add(...this.all); this.group.matrixAutoUpdate = false; this.hide()
  }
  hide() { for (const o of this.all) o.visible = false }

  /** Flight `i`, from film `i` to the next. `a` and `b` place the two films in the camera's space, `here` and `there` turn the world into it at either end. */
  fly(i: number, w: number, a: THREE.Matrix4, b: THREE.Matrix4, here: THREE.Matrix4, there: THREE.Matrix4, clock: number, half: number) {
    this.hide(); if (w <= 0.001 || w >= 0.999) return
    const on = ease(0, 0.24, w), off = ease(0.62, 1, w), from = new THREE.Matrix4().multiplyMatrices(here, this.films[i].hero?.matrixWorld ?? a) // where the hero stands in the old film
    if (i === 0) { // the truck takes its road to the servers, where it becomes a wire
      from.decompose(p0, q0, s0); const start = p0.clone(), k0 = s0.x, end = this.films[1].into![0].at.clone().applyMatrix4(b), x = Math.sin(clock * 0.5) * half * 0.16
      hop(this.lead, start, mid.set(x, -0.5, -2.9), end, w)
      q.setFromEuler(e.set(0.12, Math.PI + Math.cos(clock * 0.5) * 0.22, Math.sin(clock * 7) * 0.012)); this.truck.quaternion.copy(q0).slerp(q, on); this.truck.position.copy(this.lead); this.truck.position.y += Math.abs(Math.sin(clock * 9)) * 0.008
      this.truck.scale.setScalar(Math.max(1e-3, (k0 * (1 - on) + 3.6 * on) * (1 - off))); this.truck.visible = true
      this.road.fly(w, start, this.lead, end, clock, half); this.road.mesh.visible = true
    } else if (i === 2) { // a bug takes off from the tallest plant and lands on the page
      const start = this.films[2].out![0].at.clone().applyMatrix4(a), t = V(); m.multiplyMatrices(there, this.films[3].hero!.matrixWorld).multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2)).decompose(t, q1, s1)
      hop(this.lead, start, mid.set(Math.sin(clock * 0.9) * half * 0.4, 0.12 + Math.sin(clock * 1.7) * 0.16, -2.7), t, w)
      q.setFromEuler(e.set(0.65, -Math.cos(clock * 0.9) * 0.4, -Math.cos(clock * 0.9) * 0.3)); this.bug.quaternion.copy(q).slerp(q1, off); this.bug.position.copy(this.lead)
      this.bug.scale.setScalar(Math.max(1e-3, 0.85 * on * (1 - off) + s1.x * off)); this.wings.forEach((o, k) => { o.rotation.z = (k ? 1 : -1) * (0.25 + Math.sin(clock * 34) * 0.6) * (1 - ease(0.9, 1, w)); o.scale.y = o.scale.z = Math.max(0.01, 1 - ease(0.9, 1, w)) }); this.bug.visible = true
    } else if (i === 5) { // the little light goes on ahead, circles the hole once and is gone
      from.decompose(p0, q0, s0); const start = p0.clone(), k0 = s0.x, hole = V().setFromMatrixPosition(b), at = (k: number, out: THREE.Vector3) => { const r = Math.sin(Math.PI * ease(0.6, 1, k)) * 2.1, t = k * 15; hop(out, start, mid.set(Math.sin(k * 9) * half * 0.35, 0.1 + Math.sin(k * 13) * 0.2, -3), hole, k); return out.add(mid.set(Math.cos(t) * r, Math.sin(t) * r * 0.3, Math.sin(t) * r)) }
      at(w, this.lead); this.light.position.copy(this.lead); this.light.scale.setScalar(Math.max(1e-3, (k0 * (1 - on) + 1.3 * on) * (1 - ease(0.85, 1, w)))); this.light.visible = true
      const s = this.crowd[5]!.mesh; for (let k = 0; k < s.count; k++) { const t = Math.max(0, w - 0.004 - k * 0.0022); at(t, p0); const r = 0.03 * on * (1 - k / s.count) * (1 - ease(0.9, 1, w)) * (0.4 + luck(k, 7)); p0.x += (luck(k, 8) - 0.5) * 0.06; p0.y += (luck(k, 9) - 0.5) * 0.06; s.setMatrixAt(k, m.compose(p0, q.identity(), s0.setScalar(Math.max(1e-4, r)))); s.setColorAt(k, c.set(0xffb050)) }
      s.instanceMatrix.needsUpdate = true; s.instanceColor!.needsUpdate = true; s.visible = true
    } else { const s = this.crowd[i]!; s.fly(w, a, b, clock, half); s.mesh.visible = true; this.lead.set(0, 0, -3) }
  }
}
