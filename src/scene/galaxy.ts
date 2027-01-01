import * as THREE from 'three'
import { STRINGS, ahead, viewAt, type V3, type View } from './world.ts'

const COOL = [0x5f8dff, 0x86b4ff, 0xa9c4ff], MID = [0x7a4dff, 0xc05ae0, 0xff7ac0], WARM = [0xffb257, 0xffd596, 0xfff0d2]
/** Light adds up like a photograph: bright places fill in with colour instead of burning out to white. */
const SCREEN = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneMinusDstColorFactor, blendDst: THREE.OneFactor } as const
const gauss = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(6.2832 * Math.random())
const pick = (a: number[]) => a[Math.floor(Math.random() * a.length)]

/** What surrounds each stop, as offsets from its centre: a young cluster, a supernova shell, a long ribbon, a ring, a ball of old stars, a broken wave. */
const PLACES: [(u: number) => V3, number[], number][] = [
  [() => [gauss() * 9, gauss() * 9, gauss() * 6], COOL, 0.9],
  [u => { const z = Math.random() * 2 - 1, r = Math.sqrt(1 - z * z), k = 19 + gauss() * 0.5 + 2 * Math.sin(u * 40) * r; return [Math.cos(u * 6.2832) * r * k, Math.sin(u * 6.2832) * r * k, z * k] }, MID, 0.5],
  [u => { const x = (u - 0.5) * 90, w = 1 + 5 * Math.random() ** 3; return [x, 9 * Math.sin(x * 0.09) + gauss() * w, 8 * Math.cos(x * 0.13) + gauss() * w] }, [...COOL, ...MID], 0.6],
  [u => { const a = u * 6.2832, k = 20 + gauss() * (0.6 + 2 * Math.sin(a) ** 2); return [Math.cos(a) * k, Math.sin(a) * k * 0.5, Math.sin(a) * k * 0.9 + gauss() * 0.5] }, [...MID, ...WARM], 0.6],
  [() => { const k = 1.2 / (Math.random() ** 0.8 + 0.07), z = Math.random() * 2 - 1, a = Math.random() * 6.2832, r = Math.sqrt(1 - z * z); return [Math.cos(a) * r * k, Math.sin(a) * r * k, z * k] }, WARM, 0.8],
  [u => { const x = (u - 0.5) * 80, c = Math.random() ** 2 * 14; return [x, c + gauss(), Math.sin(x * 0.11 + c * 0.16) * 8 - c * 0.5] }, WARM, 0.55],
]

const vert = /* glsl */ `attribute vec3 color; attribute vec2 size; uniform float px, fade, spin, most; uniform vec2 near; varying vec4 c;
  void main(){
    vec3 p = position; float a = spin * step(0., size.y); p.xy = mat2(cos(a), sin(a), -sin(a), cos(a)) * p.xy;
    vec4 e = viewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * e;
    float d = max(-e.z, .01), want = px * size.x / d; gl_PointSize = clamp(want, 1., most);
    // nothing behind the hole shows through it
    vec3 v = p - cameraPosition; float l = length(v), t = -dot(cameraPosition, v) / l; float miss = length(cameraPosition + v / l * t);
    c = vec4(color, fade * abs(size.y) * min(1., max(want, .55)) * smoothstep(near.x, near.y, d) * (t > 0. && t < l ? smoothstep(2.4, 3.6, miss) : 1.));
  }`

function cloud(n: number, frag: string, make: (i: number) => { at: V3; color: number; size: number; bright: number; still?: boolean }, near: [number, number]) {
  const at = new Float32Array(n * 3), col = new Float32Array(n * 3), size = new Float32Array(n * 2), c = new THREE.Color()
  for (let i = 0; i < n; i++) { const o = make(i); at.set(o.at, i * 3); c.setHex(o.color, THREE.NoColorSpace).toArray(col, i * 3); size[i * 2] = o.size; size[i * 2 + 1] = o.still ? -o.bright : o.bright }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(at, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('size', new THREE.BufferAttribute(size, 2))
  const m = new THREE.ShaderMaterial({ ...SCREEN, vertexShader: vert, fragmentShader: `varying vec4 c; void main(){ float r = length(gl_PointCoord - .5) * 2.; ${frag} }`,
    uniforms: { px: { value: 1 }, fade: { value: 1 }, spin: { value: 0 }, most: { value: 8 }, near: { value: new THREE.Vector2(...near) } } })
  const p = new THREE.Points(g, m); p.frustumCulled = false; return p
}

/** The galaxy itself: blue and young at the rim, violet further in, old and gold at the core, where the black hole is. */
export class Galaxy {
  /** Turned by hand, and very slowly by itself. */
  spin = 0
  private stars: THREE.Points
  private gas: THREE.Points
  private rush: THREE.LineSegments
  private was: V3 | null = null
  private vel = new THREE.Vector3()

  constructor(scene: THREE.Scene, rich: number) {
    const centre = PLACES.slice(0, STRINGS).map((_, i) => ahead(viewAt(i + 1, 16, 9), 0.16, 0.06, 46))
    const disc = (wide: number): [V3, number] => {
      if (Math.random() < 0.2) { const k = 7 + Math.abs(gauss()) * 26, z = Math.random() * 2 - 1, a = Math.random() * 6.2832, q = Math.sqrt(1 - z * z); return [[Math.cos(a) * q * k, Math.sin(a) * q * k, z * k * 0.6], k] }
      const r = 22 + 400 * Math.random() ** 0.75, arm = Math.random() < 0.78, a = arm ? Math.floor(Math.random() * 2) * Math.PI + (Math.random() < 0.25 ? 1.4 : 0) - Math.log(r / 22) * 1.75 + gauss() * wide * (0.35 + 40 / r) : Math.random() * 6.2832
      return [[Math.cos(a) * r, Math.sin(a) * r, gauss() * (4 + 500 / (r + 40))], r]
    }
    const tint = (r: number) => { const k = r / 420 + gauss() * 0.11; return pick(k < 0.24 ? WARM : k < 0.5 ? MID : COOL) }
    const n = Math.round(140000 * rich), own = Math.round(2600 * rich), g = Math.round(1500 * rich)
    this.stars = cloud(n + own * STRINGS, 'gl_FragColor = vec4(c.rgb * c.a * smoothstep(1., .2, r), 0.);', i => {
      const big = Math.random() ** 14
      if (i >= n) { const k = (i - n) % STRINGS, [f, colors, bright] = PLACES[k], o = f(Math.random()), m = centre[k]; return { at: [m[0] + o[0], m[1] + o[1], m[2] + o[2]], color: pick(colors), size: 0.07 + 0.3 * big, bright, still: true } }
      const [at, r] = disc(0.42); return { at, color: Math.random() < 0.25 ? 0xffffff : tint(r), size: 0.16 + 1.1 * big, bright: 0.5 + 0.5 * Math.random() ** 2 }
    }, [0.5, 3])
    this.gas = cloud(g + 14 * STRINGS, 'r = 1. - min(r, 1.); gl_FragColor = vec4(c.rgb * c.a * r * r * (3. - 2. * r), 0.);', i => {
      if (i >= g) { const k = (i - g) % STRINGS, [f, colors] = PLACES[k], o = f(Math.random()), m = centre[k]; return { at: [m[0] + o[0], m[1] + o[1], m[2] + o[2]], color: pick(colors), size: 16 + 14 * Math.random(), bright: 0.07, still: true } }
      const [at, r] = disc(0.25); return { at, color: tint(r), size: 18 + 62 * Math.random() ** 2, bright: r < 60 ? 0.016 : 0.05 }
    }, [14, 60])
    // loose stars all around us that stretch as we speed up
    const k = Math.round(1100 * rich), seed = new Float32Array(k * 6), tail = new Float32Array(k * 2)
    for (let i = 0; i < k; i++) { for (let j = 0; j < 3; j++) seed[i * 6 + j] = seed[i * 6 + 3 + j] = Math.random(); tail[i * 2 + 1] = 1 }
    const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.BufferAttribute(seed, 3)); lg.setAttribute('tail', new THREE.BufferAttribute(tail, 1))
    this.rush = new THREE.LineSegments(lg, new THREE.ShaderMaterial({ ...SCREEN, uniforms: { vel: { value: this.vel }, fade: { value: 1 } },
      vertexShader: /* glsl */ `attribute float tail; uniform vec3 vel; uniform float fade; varying float a;
        void main(){ vec3 q = mod(position * 70. - cameraPosition, 70.) - 35.; float l = length(vel); a = fade * (1. - tail) * smoothstep(.15, 2.5, l) * smoothstep(35., 18., length(q)) * smoothstep(1.5, 6., length(q)) * .8;
          gl_Position = projectionMatrix * viewMatrix * vec4(cameraPosition + q + vel * tail, 1.); }`,
      fragmentShader: 'varying float a; void main(){ gl_FragColor = vec4(vec3(.86, .88, 1.) * a, 0.); }' }))
    this.rush.frustumCulled = false; scene.add(this.gas, this.stars, this.rush)
  }

  /** `fade` hides it where the words need quiet, and once we are inside the hole. */
  update(v: View, clock: number, dt: number, fade: number) {
    const px = v.h * Math.min(devicePixelRatio, 2) / (v.fov * v.h / v.w), on = fade > 0.01
    for (const [o, most] of [[this.stars, 6], [this.gas, v.h * 0.45]] as const) { const u = (o.material as THREE.ShaderMaterial).uniforms; u.px.value = px; u.fade.value = fade; u.spin.value = this.spin + clock * 0.005; u.most.value = most; o.visible = on }
    // how far we move in a twentieth of a second, smoothed
    if (dt && this.was) { const k = 1 - Math.exp(-dt * 10); this.vel.multiplyScalar(1 - k); [0, 1, 2].forEach(j => this.vel.setComponent(j, this.vel.getComponent(j) + k * (v.at[j] - this.was![j]) / dt / 20)); this.vel.clampLength(0, 16) } else this.vel.set(0, 0, 0)
    this.was = v.at; (this.rush.material as THREE.ShaderMaterial).uniforms.fade.value = fade; this.rush.visible = on && this.vel.length() > 0.15
  }
}
