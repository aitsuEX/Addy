// One object per project, built from plain shapes. Each has a single moving idea, driven by `t`:
// how far the visitor has read (0 to 1). `clock` only adds small idle motion.
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

export type Relic = { group: THREE.Group; /** `burst`: how far its parts are still apart, for objects that are a single mesh. */ update(t: number, clock: number, burst: number): void }

const std = (color: number, roughness: number, metalness = 0, extra: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra })
// one family: ivory, warm grey, near black, and gold only for the part that matters
const ink = std(0x1d1b22, 0.6), deep = std(0x8d8796, 0.5), gold = std(0xf0a83c, 0.24, 1), ivory = std(0xf1ebe0, 0.5), soil = std(0xb5aeb0, 0.95, 0, { flatShading: true })
const lamp = (c: number) => new THREE.MeshBasicMaterial({ color: c })
const GOLD = new THREE.Color(0xffc15c), HOT = new THREE.Color(0xff5a2c), DIM = new THREE.Color(0x4a4652)
const box = (w: number, h: number, d: number, m: THREE.Material, r = 0.02) => new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, r), m)
const put = <T extends THREE.Object3D>(o: T, x: number, y: number, z: number) => { o.position.set(x, y, z); return o }
const ease = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
const noise = (x: number, y: number) => { // value noise, smooth and repeatable
  const h = (a: number, b: number) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s) }, i = Math.floor(x), j = Math.floor(y), u = ease(0, 1, x - i), v = ease(0, 1, y - j)
  return (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - v) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * v
}
/** A flat sheet pushed into hills by `f`, with solid sides so it reads as a cut block. */
function block(w: number, d: number, n: number, floor: number, f: (x: number, z: number) => number, tint: (y: number, x: number, z: number) => THREE.Color) {
  const g = new THREE.BoxGeometry(w, 1, d, n, 1, Math.round(n * d / w)), p = g.attributes.position, c = new Float32Array(p.count * 3)
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), top = p.getY(i) > 0, y = top ? f(x, z) : floor
    p.setY(i, y); (g.attributes.normal.getY(i) > 0.5 ? tint(y, x, z) : tint(floor, x, z)).toArray(c, i * 3)
  }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.computeVertexNormals()
  return g
}
const line = (pts: number[][], r: number, m: THREE.Material) => new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), 120, r, 8), m)
const draw = (m: THREE.Mesh, t: number) => m.geometry.setDrawRange(0, Math.floor(t * 120) * 8 * 6)

/** Sanjeevani Setu: a road over the hills closes, and another way round draws itself. */
function setu(): Relic {
  const group = new THREE.Group()
  const hill = (x: number, z: number) => { const a = noise(x * 2.1 + 5, z * 2.1 + 9) * 0.62 + noise(x * 5 + 2, z * 5) * 0.2 + noise(x * 11, z * 11) * 0.06; return Math.round((a * a * 1.15 - 0.06) * (1 - 0.85 * ease(-0.15, 0.6, z)) * 26) / 26 }
  const steps = [0x6e6878, 0x8b8593, 0xa8a2ac, 0xc6c0c4, 0xe0dad8, 0xf6f0e6].map(c => new THREE.Color(c))
  group.add(new THREE.Mesh(block(1.7, 1.25, 110, -0.16, hill, y => y < -0.1 ? steps[0].clone().multiplyScalar(0.4) : steps[Math.min(5, Math.max(0, Math.floor(y * 11)))]), std(0xffffff, 0.75, 0, { vertexColors: true, flatShading: true })))
  const over = (a: number[][]) => a.map(([x, z]) => [x, hill(x, z) + 0.05, z]), fill = (a: number[][]) => a.flatMap(([x, z], i) => i ? [0.25, 0.5, 0.75, 1].map(k => [a[i - 1][0] + (x - a[i - 1][0]) * k, a[i - 1][1] + (z - a[i - 1][1]) * k]) : [[x, z]])
  const main = line(over(fill([[-0.8, 0.45], [-0.45, 0.2], [-0.1, 0.02]])), 0.014, lamp(0x24212c)), lost = line(over(fill([[-0.1, 0.02], [0.3, -0.1], [0.78, -0.42]])), 0.014, lamp(0x24212c))
  const way = line(over(fill([[-0.45, 0.2], [-0.2, 0.42], [0.25, 0.46], [0.55, 0.15], [0.78, -0.42]])), 0.018, lamp(0xffb845))
  const stop = put(new THREE.Mesh(new THREE.OctahedronGeometry(0.075), lamp(0xff5a2c)), -0.02, hill(0, 0) + 0.16, 0)
  const pin = put(new THREE.Group(), 0.78, hill(0.78, -0.42), -0.42); pin.add(put(new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.2, 20).rotateX(Math.PI), gold), 0, 0.13, 0), put(new THREE.Mesh(new THREE.SphereGeometry(0.062, 20, 14), gold), 0, 0.25, 0))
  group.add(main, lost, way, stop, pin); group.scale.setScalar(0.95); group.rotation.x = 0.55
  return { group, update(t, clock) {
    draw(main, ease(0.1, 0.24, t)); draw(lost, ease(0.22, 0.32, t)); stop.scale.setScalar(ease(0.36, 0.44, t) * (1 + Math.sin(clock * 5) * 0.12)); stop.rotation.y = clock; lost.visible = t < 0.42
    draw(way, ease(0.66, 0.84, t)); pin.scale.setScalar(0.6 + 0.4 * ease(0.8, 0.88, t))
  } }
}

/** SRE-0: one server in the stack fails and slides out; a voice reaches it and it settles back. */
function sre(): Relic {
  const group = new THREE.Group(), units: THREE.Group[] = [], lights: THREE.InstancedMesh[] = [], m = new THREE.Matrix4()
  for (let i = 0; i < 6; i++) {
    const u = put(new THREE.Group(), 0, (i - 2.5) * 0.215, 0), l = new THREE.InstancedMesh(new THREE.BoxGeometry(0.028, 0.028, 0.02), lamp(0xffffff), 14)
    u.add(box(1.02, 0.18, 0.78, ivory), put(box(0.96, 0.15, 0.03, ink, 0.01), 0, 0, 0.385), put(box(0.3, 0.03, 0.03, gold, 0.01), -0.3, -0.02, 0.405))
    for (let k = 0; k < 14; k++) l.setMatrixAt(k, m.setPosition(0.02 + (k % 7) * 0.06, k < 7 ? 0.03 : -0.035, 0.401))
    for (let k = 0; k < 14; k++) l.setColorAt(k, DIM)
    u.add(l); units.push(u); lights.push(l); group.add(u)
  }
  for (const x of [-0.56, 0.56]) for (const z of [-0.33, 0.33]) group.add(put(box(0.045, 1.42, 0.045, gold, 0.012), x, 0, z))
  const rings = [0, 1, 2].map(i => { const r = new THREE.Mesh(new THREE.TorusGeometry(0.2 + i * 0.15, 0.011, 8, 60, Math.PI * 0.8).rotateZ(Math.PI * 0.1), new THREE.MeshBasicMaterial({ color: 0xffc15c, transparent: true })); r.rotation.x = -0.9; group.add(r); return r })
  const c = new THREE.Color()
  return { group, update(t, clock) {
    const bad = ease(0.18, 0.27, t) * (1 - ease(0.68, 0.82, t)), heard = ease(0.5, 0.56, t) * (1 - ease(0.66, 0.74, t))
    units[3].position.z = bad * 0.42; units[3].rotation.y = bad * Math.sin(clock * 23) * 0.006
    lights.forEach((l, i) => { for (let k = 0; k < 14; k++) { const on = Math.sin(clock * (2 + k % 5) + k * 7 + i * 3) > -0.2; l.setColorAt(k, i === 3 && bad > 0.1 ? c.copy(HOT).multiplyScalar(0.45 + 0.55 * Math.sin(clock * 9) ** 2) : on ? GOLD : DIM) } l.instanceColor!.needsUpdate = true })
    rings.forEach((r, i) => { const w = (clock * 0.7 + i / 3) % 1; r.position.set(0.1, 0.13 + w * 0.06, 0.86 + w * 0.3); r.scale.setScalar(0.6 + w * 0.5); r.material.opacity = heard * Math.sin(w * Math.PI) })
  } }
}

/** Soil pen: the pen goes into the ground and the places it has read light up. */
function pen(): Relic {
  const group = new THREE.Group(), top = (x: number, z: number) => noise(x * 4 + 3, z * 4 + 1) * 0.16 + noise(x * 13, z * 13) * 0.05
  const band = [0xc9c2bf, 0x8f8893, 0x57515f].map(c => new THREE.Color(c)), ground = new THREE.Group()
  ground.add(new THREE.Mesh(block(1.35, 1.1, 60, -0.12, top, () => new THREE.Color(0xe9e2d8)), std(0xffffff, 0.95, 0, { vertexColors: true, flatShading: true })))
  band.forEach((c, i) => ground.add(put(box(1.35 - i * 0.05, 0.13, 1.1 - i * 0.07, std(c.getHex(), 0.95), 0.03), i * 0.02, -0.17 - i * 0.135, -i * 0.01)))
  for (let i = 0; i < 26; i++) { const r = new THREE.Mesh(new THREE.DodecahedronGeometry(0.025 + noise(i, 2) * 0.035), i % 5 ? soil : gold); ground.add(put(r, (noise(i * 3.1, 7) - 0.5) * 1.3, -0.16 - noise(i, 11) * 0.34, 0.5 + noise(i, 5) * 0.03)) }
  group.add(put(ground, 0, -0.35, 0)); group.rotation.x = 0.28
  const spots = [[-0.42, 0.22], [0.1, 0.1], [0.44, -0.24], [-0.2, -0.3]].map(([x, z]) => { const s = put(new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.012, 8, 40).rotateX(Math.PI / 2), lamp(0xffc15c)), x, top(x, z) - 0.315, z); group.add(s); return s })
  const body = new THREE.Group()
  body.add(put(new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.72, 32), ivory), 0, 0.62, 0), put(new THREE.Mesh(new THREE.SphereGeometry(0.085, 32, 16), ivory), 0, 0.98, 0), put(new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.088, 0.06, 32), gold), 0, 0.3, 0),
    put(new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.03, 0.17, 32), ink), 0, 0.185, 0), put(new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.004, 0.24, 12), gold), 0, -0.02, 0), put(box(0.1, 0.2, 0.02, ink, 0.01), 0, 0.68, 0.08), put(box(0.022, 0.42, 0.03, gold, 0.01), 0.1, 0.78, 0))
  const face = put(new THREE.Mesh(new THREE.PlaneGeometry(0.075, 0.03), lamp(0xffc15c)), 0, 0.72, 0.0915); body.add(face); group.add(body)
  return { group, update(t, clock) {
    const u = Math.min(1, Math.max(0, (t - 0.36) / 0.34)) * 4, s = Math.min(3, Math.floor(u)), f = u - s, dip = Math.sin(Math.min(1, f * 1.15) * Math.PI), to = spots[s].position, from = spots[Math.max(0, s - 1)].position, k = ease(0, 0.35, f)
    body.position.set(from.x + (to.x - from.x) * k, 0.22 - dip * 0.34 + Math.sin(clock * 1.3) * 0.012, from.z + (to.z - from.z) * k); body.rotation.z = -0.16 + dip * 0.1; face.scale.x = 0.3 + 0.7 * dip
    spots.forEach((o, i) => { const on = i < s || (i === s && f > 0.45); o.scale.setScalar(on ? 1 + Math.sin(clock * 2 + i) * 0.06 : 0.001) })
  } }
}

/** BugLens: a lens sweeps across the dark and the bug is there all along. */
function lens(): Relic {
  const group = new THREE.Group(), bug = new THREE.Group(), shell = std(0x24212c, 0.22, 0.5, { emissive: 0xf08a2c, emissiveIntensity: 0 })
  const egg = (x: number, y: number, z: number, a: number, b: number, c: number) => { const m = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), shell); m.scale.set(a, b, c); bug.add(put(m, x, y, z)) }
  egg(-0.085, 0, 0.05, 0.17, 0.13, 0.3); egg(0.085, 0, 0.05, 0.17, 0.13, 0.3); egg(0, 0.01, -0.27, 0.15, 0.1, 0.1); egg(0, 0, -0.4, 0.085, 0.07, 0.08)
  for (const s of [-1, 1]) { for (const [z, d] of [[-0.24, -0.16], [-0.02, 0.02], [0.18, 0.2]]) bug.add(line([[s * 0.1, 0, z], [s * 0.3, 0.09, z + d * 0.5], [s * 0.42, -0.1, z + d]], 0.015, shell)); bug.add(line([[s * 0.04, 0.03, -0.46], [s * 0.1, 0.1, -0.58], [s * 0.2, 0.1, -0.64]], 0.009, shell)) }
  bug.rotation.set(0.95, 0.5, 0); bug.scale.setScalar(1.25)
  const plate = box(1.5, 1.1, 0.07, ivory, 0.03); plate.position.z = -0.3
  const code = [0.72, 0.5, 0.86, 0.34, 0.64, 0.78, 0.42].map((w, i) => put(box(w, 0.035, 0.012, i === 3 ? std(0xf0a83c, 0.4, 0.3) : std(0x9c95a3, 0.6), 0.005), -0.66 + w / 2 + (i % 3) * 0.07, 0.42 - i * 0.14, -0.255))
  const glass = new THREE.Group(); glass.add(new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.04, 20, 72), gold), new THREE.Mesh(new THREE.SphereGeometry(0.4, 40, 16, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2).scale(1, 1, 0.16), new THREE.MeshStandardMaterial({ color: 0xfff6e6, roughness: 0.03, metalness: 0.2, transparent: true, opacity: 0.2, depthWrite: false })))
  const grip = put(new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 0.46, 8, 20), ink), 0.47, -0.47, 0); grip.rotation.z = Math.PI / 4; glass.add(grip)
  group.add(plate, ...code, bug, glass)
  return { group, update(t, clock) {
    const k = ease(0.3, 0.55, t), x = 0.62 - 0.62 * k; glass.position.set(x + Math.sin(clock * 0.9) * 0.015, 0.34 - 0.34 * k, 0.42); glass.rotation.y = -0.25 + 0.2 * k
    shell.emissiveIntensity = ease(0.5, 0.64, t) * (0.62 + 0.12 * Math.sin(clock * 3)); bug.position.y = Math.sin(clock * 7) * 0.006 * k
  } }
}

/** Student analytics: one cube of marks, pulled apart a slice at a time in two directions. */
function cube(): Relic {
  const group = new THREE.Group(), n = 4, cells = new THREE.InstancedMesh(new RoundedBoxGeometry(0.235, 0.235, 0.235, 3, 0.03), std(0xffffff, 0.3, 0.35), n ** 3), m = new THREE.Matrix4()
  const ramp = [0x4b4653, 0x8d8796, 0xcfc8c8, 0xf1ebe0, 0xf2a93b].map(c => new THREE.Color(c)), val = (i: number) => noise(i * 1.7, (i % 7) * 2.3)
  for (let i = 0; i < n ** 3; i++) cells.setColorAt(i, ramp[Math.floor(val(i) * 4.99)])
  group.add(cells); group.rotation.x = 0.42
  return { group, update(t, _, burst) {
    const a = ease(0.34, 0.46, t) * (1 - ease(0.52, 0.62, t)), b = ease(0.64, 0.8, t)
    for (let i = 0; i < n ** 3; i++) {
      const x = i % n, y = Math.floor(i / n) % n, z = Math.floor(i / n / n), o = (q: number, gap: number) => (q - 1.5) * (0.25 + gap + burst * 0.2)
      cells.setMatrixAt(i, m.setPosition(o(x, a * 0.14), o(y, b * 0.12) + b * 0.02, o(z, 0) + (y === 2 ? b * 0.5 : 0)))
    }
    cells.instanceMatrix.needsUpdate = true
  } }
}

/** Dune: half a desert. The rest is still only the plan. */
function dune(): Relic {
  const group = new THREE.Group(), h = (x: number, z: number) => { const r = x * 1.5 + Math.sin(z * 2.2) * 0.35, c = ((r * 0.9 + 10) % 1); return (c < 0.68 ? c / 0.68 : (1 - c) / 0.32) ** 1.5 * 0.46 + Math.sin((x * 1.1 + z * 0.35) * 46 + Math.sin(z * 5) * 2) * 0.006 }
  const sand = new THREE.Color(0xf4ede2), shade = new THREE.Color(0x8d8591)
  const solid = block(1.7, 1.25, 120, -0.22, h, (y, x, z) => sand.clone().lerp(shade, Math.max(0, 0.5 - y) * 0.9 + (h(x + 0.02, z) < y ? 0.45 : 0)))
  const cut = { value: 0 }, mat = std(0xffffff, 0.85, 0, { vertexColors: true, emissive: 0x000000 })
  mat.onBeforeCompile = s => { s.uniforms.cut = cut; s.vertexShader = s.vertexShader.replace('void main() {', 'varying vec2 vAt; void main() { vAt = position.xz;'); s.fragmentShader = s.fragmentShader.replace('void main() {', 'uniform float cut; varying vec2 vAt; void main() { if (vAt.x + .12 * sin(vAt.y * 9.) + .05 * sin(vAt.y * 31.) > cut) discard;') }
  mat.side = THREE.DoubleSide
  const plan = new THREE.PlaneGeometry(1.7, 1.25, 26, 19).rotateX(-Math.PI / 2), p = plan.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, h(p.getX(i), p.getZ(i)) - 0.004)
  const wires = new THREE.LineSegments(new THREE.WireframeGeometry(plan), new THREE.LineBasicMaterial({ color: 0xf0a83c, transparent: true, opacity: 0.55 }))
  const moon = new THREE.Mesh(new THREE.SphereGeometry(0.11, 32, 20), lamp(0xffc15c)); group.add(new THREE.Mesh(solid, mat), wires, moon); group.scale.setScalar(0.85); group.rotation.x = 0.42
  return { group, update(t, clock) { cut.value = -0.55 + 0.72 * ease(0.2, 0.84, t) + Math.sin(clock * 0.7) * 0.012; moon.position.set(0.35 - t * 0.9, 0.62 + Math.sin(t * Math.PI) * 0.14, -0.35) } }
}

/** In the order of the first six projects in content.ts. */
export const makeRelics = () => [setu(), sre(), pen(), lens(), cube(), dune()]
