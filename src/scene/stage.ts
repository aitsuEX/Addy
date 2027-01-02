import * as THREE from 'three'
import { MeshSurfaceSampler } from 'three/addons/math/MeshSurfaceSampler.js'
import { makeRelics, type Mood, type Shot } from './relics.ts'
import { Bridges } from './bridges.ts'
import { ahead, viewAt, type V3, type View } from './world.ts'

const FAR = 2.9 // how far in front of each stop its object floats
const GRAINS = 2400
const ease = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }

/** Loose stardust that gathers into the object's surface, and comes apart again as we fly through it. */
function sparks(group: THREE.Group) {
  const meshes: [THREE.Mesh, number][] = [], at = new Float32Array(GRAINS * 3), luck = new Float32Array(GRAINS * 4), p = new THREE.Vector3(), m = new THREE.Matrix4()
  group.updateWorldMatrix(true, true); const home = group.matrixWorld.clone().invert()
  // roads and wires get almost none, or the dust would give the ending away
  group.traverse(o => { if (o instanceof THREE.Mesh && !o.userData.late) { o.geometry.computeBoundingSphere(); meshes.push([o, o.geometry.boundingSphere!.radius ** 2 * (o instanceof THREE.InstancedMesh ? o.count : o.geometry.type === 'TubeGeometry' ? 0.01 : 1)]) } })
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

/** The shot at beat `b`. It glides to each new one early in the beat, then holds. */
export function shotAt(shots: Shot[], b: number) {
  const k = Math.min(shots.length - 1, Math.floor(b)), t = ease(0, 0.6, b - k), from = shots[Math.max(0, k - 1)], to = shots[k], mix = (a: number, c: number) => a + (c - a) * t
  const p = from.at ?? [0, 0, 0], q = to.at ?? [0, 0, 0]
  return { at: new THREE.Vector3(mix(p[0], q[0]), mix(p[1], q[1]), mix(p[2], q[2])), yaw: mix(from.yaw, to.yaw), pitch: mix(from.pitch, to.pitch), zoom: mix(from.zoom, to.zoom) }
}

const lift = new THREE.Vector3(), A = new THREE.Color(), B = new THREE.Color()
/** The colour and strength of one of the lights at beat `b`, changing along with the shot. */
function shine(moods: Mood[], b: number, what: keyof Mood, color: THREE.Color) {
  const k = Math.min(moods.length - 1, Math.floor(b)), t = ease(0, 0.6, b - k), from = moods[Math.max(0, k - 1)][what], to = moods[k][what]
  color.copy(A.set(from[0])).lerp(B.set(to[0]), t); return from[1] + (to[1] - from[1]) * t
}

/** How much of the current object is solid. One is enough: only one object is ever near. */
const form = { value: 0 }
/** Lets a material come into being grain by grain, glowing where it is still forming. */
function forming(m: THREE.Material) {
  const before = m.onBeforeCompile.bind(m), own = Object.hasOwn(m, 'onBeforeCompile')
  m.customProgramCacheKey = () => own ? 'forming-cut' : 'forming'
  m.onBeforeCompile = (s, r) => {
    before(s, r); s.uniforms.form = form
    s.vertexShader = s.vertexShader.replace('void main() {', 'varying vec3 vGrain; void main() {').replace('#include <begin_vertex>', `#include <begin_vertex>
      vGrain = position;
      #ifdef USE_INSTANCING
        vGrain += instanceMatrix[3].xyz;
      #endif`)
    s.fragmentShader = s.fragmentShader.replace('void main() {', `uniform float form; varying vec3 vGrain;
      float speck(vec3 p){ p = fract(p * .3183 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      float drift(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
        return mix(mix(mix(speck(i), speck(i + vec3(1, 0, 0)), f.x), mix(speck(i + vec3(0, 1, 0)), speck(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(speck(i + vec3(0, 0, 1)), speck(i + vec3(1, 0, 1)), f.x), mix(speck(i + vec3(0, 1, 1)), speck(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
      void main() { float left = form * 1.12 - (.62 * drift(vGrain * 5. + 7.) + .38 * drift(vGrain * 38.)) - .06; if (form < 1. && left < 0.) discard;`)
      .replace('#include <opaque_fragment>', '#include <opaque_fragment>\n gl_FragColor.rgb += vec3(1., .6, .22) * (form < 1. ? smoothstep(.09, 0., left) : 0.);')
  }
}

/** The six project objects. Each waits as stardust at its own place in the galaxy and becomes solid as its film starts. Flying on, we pass through the dust it leaves. */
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
  private ready = new Set<THREE.Material>()
  private films = makeRelics()
  private bridges = new Bridges(this.films)
  private items = this.films.map(r => {
    const hang = new THREE.Group(), turn = new THREE.Group(); hang.add(turn); turn.rotation.x = Math.PI / 2; turn.add(r.group); this.scene.add(hang)
    r.update(0, 0); const dots = sparks(r.group); this.scene.add(dots)
    const mats = new Set<THREE.Material>(); r.group.traverse(o => { const m = (o as THREE.Mesh).material; if (m) mats.add(m as THREE.Material) }); mats.forEach(m => { if (!this.ready.has(m)) { forming(m); this.ready.add(m) } })
    // every part gets a holder that can push it away from the middle
    const parts = [...r.group.children].map(c => {
      const mid = new THREE.Box3().setFromObject(c).getCenter(new THREE.Vector3()); r.group.worldToLocal(mid)
      const holder = new THREE.Group(); holder.add(c); r.group.add(holder); return { holder, away: mid.lengthSq() > 0.002 ? mid.normalize() : new THREE.Vector3() }
    })
    return { ...r, hang, dots, parts, home: [0, 0, 0] as V3, yaw: 0, size: 1, at: 0, look: 0 }
  })

  private lamp = new THREE.PointLight(0xffffff, 0, 3, 1.6)
  /** Coloured air behind the object, a different one for every project. */
  private air = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { tint: { value: new THREE.Color() }, clock: { value: 0 } },
    vertexShader: 'varying vec2 at; void main(){ at = position.xy * 2.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: /* glsl */ `uniform vec3 tint; uniform float clock; varying vec2 at;
      float n(vec2 p){ return sin(p.x + sin(p.y * 1.3 + clock * .07)) * sin(p.y * 1.1 + sin(p.x * .9 - clock * .05)); }
      void main(){ float d = length(at), w = .5 + .22 * n(at * 3.1 + 2.) + .16 * n(at * 6.7) + .09 * n(at * 13.);
        gl_FragColor = vec4(tint * w * pow(max(0., 1. - d), 1.6) * 2.4 + (fract(sin(dot(gl_FragCoord.xy, vec2(12.99, 78.23))) * 43758.5) - .5) / 255., 1.); }`,
  }))
  private ray = new THREE.Raycaster()
  private point = new THREE.Vector3()
  /** The film is holding for the visitor. */
  waiting = false
  /** The beat the camera and lights are at. They finish their move while the film waits. */
  cam = 0
  private arrived = false
  private was = 0
  /** The camera at every stop, inverted: where things are on screen once we get there. */
  private stops: THREE.Matrix4[] = []

  constructor() { this.camera.matrixAutoUpdate = false; this.air.renderOrder = -1; this.scene.add(this.rig, this.lamp, this.air, this.bridges.group) }

  /** The visitor's part in film `i`. */
  play(i: number) { return this.items[i]?.play }
  /** Where the pointer (-1 to 1, y up) is in film `i`. With `grab`, only when it is on the thing to grab. */
  touch(i: number, x: number, y: number, grab: boolean) {
    const o = this.items[i], r = this.ray; r.setFromCamera(new THREE.Vector2(x, y), this.camera)
    if (grab) { o.play.on.updateWorldMatrix(true, false); if (!r.intersectObject(o.play.on).length) return null }
    r.ray.applyMatrix4(new THREE.Matrix4().copy(o.group.matrixWorld).invert()) // straight into the film's own space
    return r.ray.intersectPlane(o.play.plane, this.point)
  }

  place(w: number, h: number) {
    const tall = w <= h
    this.stops = Array.from({ length: this.items.length + 1 }, (_, i) => this.stand(new THREE.Matrix4(), viewAt(i + 1, w, h)).invert())
    this.items.forEach((o, i) => { const v = viewAt(i + 1, w, h); o.yaw = -Math.atan2(v.fwd[0], v.fwd[1]); o.home = ahead(v, 0, (tall ? 0.07 : 0.06) * h / w, FAR); o.size = tall ? 0.66 : 0.84 })
  }

  private stand(m: THREE.Matrix4, v: View) { return m.makeBasis(new THREE.Vector3(...v.right), new THREE.Vector3(...v.up), new THREE.Vector3(...v.fwd).negate()).setPosition(...v.at) }

  /** `s` is the place on the way down, `shown` the stop on screen, `beat` how far its film has got (0 to 6). `dt` 0 means motion is off. */
  update(s: number, shown: number, beat: number, clock: number, dt: number, v: View) {
    const c = this.camera, still = !dt
    c.fov = 2 * Math.atan(v.fov * v.h / v.w / 2) * 180 / Math.PI; c.aspect = v.w / v.h; c.near = 0.1; c.far = 2400; c.updateProjectionMatrix()
    this.stand(c.matrix, v); c.updateMatrixWorld(true)
    for (const k of ['x', 'y'] as const) this.nod[k] += (this.lean[k] - this.nod[k]) * (1 - Math.exp(-dt * 5))
    this.lamp.intensity = 0
    this.items.forEach((o, i) => {
      const d = s - (i + 1), near = shown === i + 1, gone = ease(0.022, 0.07, d), rest = i + 1 < shown ? 6 : 0
      o.at = near ? beat : still ? rest : o.at + Math.min(dt * 3, Math.max(-dt * 3, rest - o.at)) // left behind, a film runs quickly to its end or back to its start
      const told = o.at, solid = Math.abs(d) < 0.5 ? ease(0.05, 0.85, told) * (1 - gone) : 0
      o.hang.visible = solid > 0.001; o.dots.visible = !still && Math.abs(d) < 0.6 && solid < 1
      if (Math.abs(d) > 1.05) return
      o.hang.rotation.z = o.yaw; o.hang.scale.setScalar(o.size); o.hang.position.set(o.home[0], o.home[1], o.home[2] + Math.sin(clock * 0.9 + i * 2) * 0.02)
      o.look = told
      if (near) {
        if (this.was !== shown || still) { this.was = shown; this.cam = told; this.arrived = false }
        const at = Math.floor(told) === o.play.beat; this.arrived = at && (this.arrived || this.waiting)
        const to = this.arrived ? Math.max(told, o.play.beat + 0.6) : told, left = to - this.cam, most = dt * Math.max(0.6, Math.abs(left) * 3); o.look = this.cam += Math.min(most, Math.max(-most, left))
      }
      const shot = shotAt(o.shots, o.look), g = o.group
      g.rotation.set(shot.pitch + this.nod.y * 0.15, shot.yaw + (near ? this.spin : 0) + this.nod.x * 0.25 + Math.sin(clock * 0.35 + i) * 0.05, 0); g.scale.setScalar(shot.zoom)
      g.position.copy(shot.at).multiplyScalar(-shot.zoom).applyEuler(g.rotation)
      for (const p of o.parts) p.holder.position.copy(p.away).multiplyScalar((1 - solid) * 0.3)
      if (o.hang.visible) form.value = solid
      o.update(told, clock, near && this.waiting, dt); o.hang.updateMatrixWorld(true)
      if (near && o.lamp && solid) { this.lamp.intensity = o.lamp.power * solid; this.lamp.color.copy(o.lamp.color); this.lamp.position.copy(o.lamp.at).applyMatrix4(o.group.matrixWorld) }
      if (o.dots.visible) { // on the way in the dust finds the rough shape; the opening beat brings the last of it home
        o.dots.matrix.copy(o.group.matrixWorld); o.dots.matrixWorldNeedsUpdate = true
        const u = (o.dots.material as THREE.ShaderMaterial).uniforms; u.k.value = (0.55 * ease(-0.3, -0.01, d) + 0.45 * ease(0, 0.85, told)) * (1 - gone); u.px.value = v.h * Math.min(devicePixelRatio, 2) / (v.fov * v.h / v.w)
      }
    })

    // light and air belong to the film we are in, and blend into the next one's on the way
    const n = this.items.length, i = Math.floor(s) - 1, f = s - Math.floor(s), t = i < 0 ? 1 : ease(0.05, 0.95, f), a = this.items[Math.max(0, i)], b = this.items[Math.min(n - 1, i + 1)], [key, rim] = this.rig.children as THREE.DirectionalLight[], air = this.air.material.uniforms, one = new THREE.Color(), two = new THREE.Color()
    this.air.visible = s > 0.5 && i < n
    if (!this.air.visible) { this.bridges.hide(); return }
    const both = (what: keyof Mood, out: THREE.Color) => { const x = shine(a.moods, a.look, what, one), y = shine(b.moods, b.look, what, two); out.copy(one).lerp(two, t); return x + (y - x) * t }
    key.intensity = both('key', key.color); rim.intensity = both('rim', rim.color); const g = both('glow', air.tint.value)
    air.tint.value.multiplyScalar(g * (i < 0 ? ease(0.6, 1, s) : i === n - 1 ? 1 - ease(0, 0.6, f) : 1 - 0.35 * Math.sin(Math.PI * f))); air.clock.value = clock
    this.rig.rotation.z = a.yaw + Math.atan2(Math.sin(b.yaw - a.yaw), Math.cos(b.yaw - a.yaw)) * t
    this.air.position.set(...ahead(v, 0, 0, 9)); this.air.quaternion.setFromRotationMatrix(c.matrix); this.air.scale.set(Math.max(16, 9 * v.fov * 1.5), 12, 1)

    // whatever is flying from the last film to the next: it lands while the next one takes shape
    const fly = (k: number, w: number) => {
      const from = this.stops[k], to = this.stops[k + 1], home = new THREE.Matrix4().multiplyMatrices(from, this.items[k].group.matrixWorld), end = k < n - 1 ? new THREE.Matrix4().multiplyMatrices(to, this.items[k + 1].group.matrixWorld) : to
      this.bridges.fly(k, w, home, end, from, to, clock, v.fov * 1.6)
      this.bridges.group.matrix.copy(c.matrix); this.bridges.group.matrixWorldNeedsUpdate = true
      if (!this.lamp.intensity && w > 0 && w < 1) { this.lamp.color.set(0xffc15c); this.lamp.intensity = 2.2 * Math.sin(Math.PI * w); this.lamp.position.copy(this.bridges.lead).add(lift.set(0, 0.5, 0.5)).applyMatrix4(c.matrix) }
    }
    const way = Math.min(1, Math.max(0, (f - 0.022) / 0.95))
    if (still) this.bridges.hide()
    else if (i >= 0 && way > 0) fly(i, i === n - 1 ? way : 0.8 * way + 0.2 * ease(0.1, 0.95, b.at))
    else if (i > 0) fly(i - 1, 0.8 + 0.2 * ease(0.1, 0.95, a.at))
    else this.bridges.hide()
  }
}
