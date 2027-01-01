import * as THREE from 'three'
import { viewAt, type View } from './world.ts'
import { DOWN, FINAL, SHADE, TRACE, UPSAMPLE, VERT } from './shaders.ts'

const THICK = [0.115, 0.1, 0.085, 0.07, 0.055, 0.045]
const GLOW = [0, 0.05, 0.08, 0.05, 0.06, 0.06] // share of each blur size, small to large; FINAL holds the last one

type Level = { trace: THREE.WebGLRenderTarget; lit: THREE.WebGLRenderTarget; blur: THREE.WebGLRenderTarget[]; rise: THREE.WebGLRenderTarget[] }

export class Gravity {
  readonly renderer: THREE.WebGLRenderer
  view: View = viewAt(0, 1, 1)
  /** Disc tilt, pulled around by dragging. */
  tilt = { x: 0, y: 0 }
  foot = new THREE.Vector4(0, 0, 1, 0)
  dim = 1
  quality = 1
  private base = 1
  private strings = THICK.map(w => ({ swing: 0, phase: 0, w, lit: 0, litTo: 0 }))
  private quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2))
  private stage = new THREE.Scene().add(this.quad)
  private flat = new THREE.Camera()
  private full!: Level
  private rough!: Level
  private seen = ''
  private settled = false
  private mats
  private maxPixels: number

  constructor(canvas: HTMLCanvasElement, tex: { sky: THREE.Texture; soft: THREE.Texture; disc: THREE.Texture; wood: THREE.Texture }, maxPixels: number) {
    this.maxPixels = maxPixels
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
    if (!this.renderer.extensions.has('EXT_color_buffer_float') && !this.renderer.extensions.has('EXT_color_buffer_half_float')) throw new Error('no float render targets')
    this.renderer.autoClear = false
    this.quad.frustumCulled = false
    const make = (fragmentShader: string, uniforms: Record<string, unknown>) => new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader, glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false,
      uniforms: Object.fromEntries(Object.entries(uniforms).map(([k, value]) => [k, { value }])),
    })
    const v3 = () => new THREE.Vector3(), cam = { uCam: v3(), uRes: new THREE.Vector2(), uFov: 1 }
    this.mats = {
      trace: make(TRACE, { ...cam, uRight: v3(), uUp: v3(), uFwd: v3(), uN: v3(), uE1: v3(), uE2: v3(), uSteps: 170 }),
      shade: make(SHADE, { ...cam, uCam: v3(), uRes: new THREE.Vector2(), g0: null, g1: null, g2: null, g3: null, tSky: tex.sky, tSoft: tex.soft, tDisc: tex.disc, tWood: tex.wood, uTime: 0, uFoot: this.foot, uString: THICK.map(() => new THREE.Vector4()) }),
      down: make(DOWN, { t: null, px: new THREE.Vector2(), uRes: new THREE.Vector2() }),
      up: make(UPSAMPLE, { t: null, own: null, px: new THREE.Vector2(), uRes: new THREE.Vector2(), k: 0 }),
      final: make(FINAL, { t: null, tGlow: null, uRes: new THREE.Vector2(), uDim: 1 }),
    }
  }

  private level(w: number, h: number): Level {
    const rt = (w: number, h: number, o: object = {}) => new THREE.WebGLRenderTarget(Math.max(1, Math.round(w)), Math.max(1, Math.round(h)), { type: THREE.HalfFloatType, depthBuffer: false, ...o })
    const sizes = GLOW.map((_, i) => 2 ** (i + 1))
    return {
      trace: rt(w, h, { count: 4, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }),
      lit: rt(w, h), blur: sizes.map(s => rt(w / s, h / s)), rise: sizes.map(s => rt(w / s, h / s)),
    }
  }

  resize(w: number, h: number) {
    this.base = Math.min(devicePixelRatio, 2, Math.sqrt(this.maxPixels / (w * h))) * this.quality
    this.renderer.setPixelRatio(this.base)
    this.renderer.setSize(w, h, false)
    for (const l of [this.full, this.rough]) if (l) for (const t of [l.trace, l.lit, ...l.blur, ...l.rise]) t.dispose()
    this.full = this.level(w * this.base, h * this.base)
    this.rough = this.level(w * this.base * 0.6, h * this.base * 0.6)
    this.seen = ''
  }

  /** Pull string `i` aside and let go. */
  pluck(i: number, force = 0.62) { const s = this.strings[i]; s.swing = Math.max(s.swing, force); s.phase = 0 }
  light(i: number) { this.strings.forEach((s, k) => { s.litTo = k === i ? 1 : 0 }) }
  get ringing() { return this.strings.some(s => s.swing > 0.004 || Math.abs(s.lit - s.litTo) > 0.01) }

  private pass(m: THREE.ShaderMaterial, target: THREE.WebGLRenderTarget | null) {
    this.quad.material = m
    if (target) m.uniforms.uRes?.value.set(target.width, target.height)
    else this.renderer.getDrawingBufferSize(m.uniforms.uRes.value)
    this.renderer.setRenderTarget(target)
    this.renderer.render(this.stage, this.flat)
  }

  render(time: number, dt: number) {
    const { trace, shade, down, up, final } = this.mats, v = this.view
    this.strings.forEach((s, i) => {
      s.phase += dt * (17 + i * 2.5); s.swing *= Math.exp(-dt * (0.75 + i * 0.08)); s.lit += (s.litTo - s.lit) * Math.min(1, dt * 9)
      shade.uniforms.uString.value[i].set(s.swing, s.phase, s.w, s.lit)
    })
    // follow the light again only when something moved, coarsely while it is still moving
    const n = new THREE.Vector3(0.27 + this.tilt.x, -0.13 + this.tilt.y, 1).normalize()
    const now = [...v.at, ...v.fwd, v.fov, n.x, n.y].map(k => k.toFixed(4)).join()
    const moved = now !== this.seen, l = moved && this.seen ? this.rough : this.full
    if (moved || !this.settled) {
      const e1 = new THREE.Vector3(0, 1, 0).cross(n).normalize()
      const u = trace.uniforms
      u.uN.value.copy(n); u.uE1.value.copy(e1); u.uE2.value.crossVectors(n, e1); u.uCam.value.set(...v.at); shade.uniforms.uCam.value.set(...v.at); u.uRight.value.set(...v.right); u.uUp.value.set(...v.up); u.uFwd.value.set(...v.fwd)
      u.uSteps.value = l === this.full ? 170 : 130; u.uFov.value = shade.uniforms.uFov.value = v.fov
      this.pass(trace, l.trace)
      this.settled = l === this.full
      this.seen = now
    }
    shade.uniforms.uTime.value = time
    l.trace.textures.forEach((t, i) => { shade.uniforms['g' + i].value = t })
    this.pass(shade, l.lit)

    l.blur.forEach((to, i) => {
      const from = i ? l.blur[i - 1] : l.lit
      down.uniforms.t.value = from.texture; down.uniforms.px.value.set(1 / from.width, 1 / from.height); this.pass(down, to)
    })
    for (let i = GLOW.length - 2; i >= 0; i--) {
      const from = i === GLOW.length - 2 ? l.blur[i + 1] : l.rise[i + 1]
      up.uniforms.t.value = from.texture; up.uniforms.own.value = l.blur[i].texture; up.uniforms.k.value = GLOW[i] / GLOW.at(-1)!
      up.uniforms.px.value.set(1 / from.width, 1 / from.height); this.pass(up, l.rise[i])
    }
    final.uniforms.t.value = l.lit.texture; final.uniforms.tGlow.value = l.rise[0].texture; final.uniforms.uDim.value = this.dim
    this.pass(final, null)
  }

  /** Solid things, drawn in front of the bent light. */
  objects(scene: THREE.Scene, camera: THREE.Camera) {
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping; this.renderer.render(scene, camera); this.renderer.toneMapping = THREE.NoToneMapping
  }
}
