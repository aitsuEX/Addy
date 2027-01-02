// One short animated film per project, built from plain shapes. `b` is where the film has got to, in beats: 0 to 1 is the
// title, 1 to 5 are the four story lines in content.ts, 5 to 6 is the end. `clock` keeps small things alive while a beat holds.
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

/** Where the camera sits for one beat: the point it looks at, how far round and above, how close. */
export type Shot = { at?: [number, number, number]; yaw: number; pitch: number; zoom: number }
export type Relic = { group: THREE.Group; /** One for each of the six beats. */ shots: Shot[]; update(b: number, clock: number): void }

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

const rock = (r: number, m: THREE.Material) => new THREE.Mesh(new THREE.DodecahedronGeometry(r), m)
const path = (m: THREE.Mesh) => (m.geometry as THREE.TubeGeometry).parameters.path
const mix = (a: number, b: number, k: number) => a + (b - a) * k
/** Comes on stage later, so the opening stardust must not give it away. */
const late = <T extends THREE.Object3D>(o: T) => { o.traverse(c => { c.userData.late = true }); return o }
const size = (o: THREE.Object3D, k: number) => { o.visible = k > 0.001; o.scale.setScalar(Math.max(k, 0.001)) }

/** Sanjeevani Setu: a truck sets off, the hill comes down on its road, the map weighs the risk and the truck goes round. */
function setu(): Relic {
  const group = new THREE.Group()
  const hill = (x: number, z: number) => { const a = noise(x * 2.1 + 5, z * 2.1 + 9) * 0.62 + noise(x * 5 + 2, z * 5) * 0.2 + noise(x * 11, z * 11) * 0.06; return Math.round((a * a * 1.15 - 0.06) * (1 - 0.85 * ease(-0.15, 0.6, z)) * 26) / 26 }
  const steps = [0x6e6878, 0x8b8593, 0xa8a2ac, 0xc6c0c4, 0xe0dad8, 0xf6f0e6].map(c => new THREE.Color(c))
  group.add(new THREE.Mesh(block(1.7, 1.25, 110, -0.16, hill, y => y < -0.1 ? steps[0].clone().multiplyScalar(0.4) : steps[Math.min(5, Math.max(0, Math.floor(y * 11)))]), std(0xffffff, 0.75, 0, { vertexColors: true, flatShading: true })))
  const over = (a: number[][]) => a.map(([x, z]) => [x, hill(x, z) + 0.03, z]), fill = (a: number[][]) => a.flatMap(([x, z], i) => i ? [0.25, 0.5, 0.75, 1].map(k => [a[i - 1][0] + (x - a[i - 1][0]) * k, a[i - 1][1] + (z - a[i - 1][1]) * k]) : [[x, z]])
  const main = line(over(fill([[-0.8, 0.45], [-0.45, 0.2], [-0.1, 0.02]])), 0.018, lamp(0x24212c)), lost = line(over(fill([[-0.1, 0.02], [0.3, -0.1], [0.78, -0.42]])), 0.018, lamp(0x24212c))
  const way = late(line(over(fill([[-0.45, 0.2], [-0.2, 0.42], [0.25, 0.46], [0.55, 0.15], [0.74, -0.34]])), 0.02, lamp(0xffb845)))

  const truck = late(new THREE.Group()), wheels = [-1, 1].flatMap(x => [-0.045, 0.05].map(z => put(new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.014, 16).rotateZ(Math.PI / 2), ink), x * 0.036, 0.016, z)))
  const brake = lamp(0x5a1408); truck.add(put(box(0.078, 0.078, 0.11, ivory, 0.008), 0, 0.066, -0.028), put(box(0.072, 0.058, 0.05, gold, 0.01), 0, 0.055, 0.06), put(box(0.06, 0.024, 0.006, ink, 0.002), 0, 0.066, 0.086), put(box(0.06, 0.01, 0.004, brake, 0.001), 0, 0.04, -0.085), ...wheels)
  for (const x of [-0.022, 0.022]) truck.add(put(new THREE.Mesh(new THREE.SphereGeometry(0.007, 10, 8), lamp(0xfff0c8)), x, 0.04, 0.087))
  truck.rotation.order = 'YXZ'

  const cloud = late(new THREE.Group()); [[-0.3, 0, 0, 0.13], [-0.12, 0.06, 0.05, 0.18], [0.1, 0.03, -0.04, 0.2], [0.3, 0, 0.03, 0.14], [0, -0.02, 0.14, 0.13]].forEach(([x, y, z, r]) => cloud.add(put(new THREE.Mesh(new THREE.IcosahedronGeometry(r, 2), deep), x, y, z)))
  const DROPS = 220, rainG = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(DROPS * 6), 3)), wet = new THREE.LineBasicMaterial({ color: 0xc9c4ff, transparent: true }), rain = late(new THREE.LineSegments(rainG, wet)); rain.frustumCulled = false
  const rocks = Array.from({ length: 16 }, (_, i) => late(rock(0.022 + noise(i, 3) * 0.045, soil))), gauge = [0.34, 0.5, 0.26, 0.42].map((h, i) => late(new THREE.Mesh(new THREE.BoxGeometry(0.045, h, 0.045).translate(0, h / 2, 0), lamp([0x8f86ff, 0xf1ebe0, 0xff7a3c, 0xffc15c][i]))))
  const score = late(new THREE.Mesh(new THREE.OctahedronGeometry(0.085), lamp(0xff5a2c)))
  const town = put(new THREE.Group(), 0.74, hill(0.74, -0.44), -0.44), lit = lamp(0x4a4652)
  for (const [x, z, h] of [[-0.06, 0.02, 0.08], [0.03, 0.05, 0.06], [0.01, -0.07, 0.1]]) town.add(put(box(0.07, h, 0.07, ivory, 0.005), x, h / 2, z), put(new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.045, 4).rotateY(Math.PI / 4), ink), x, h + 0.02, z), put(box(0.022, 0.022, 0.004, lit, 0.001), x, h * 0.55, z + 0.036))
  group.add(main, lost, way, town, truck, cloud, rain, ...rocks, ...gauge, score)
  const here = new THREE.Vector3(), dir = new THREE.Vector3(), yaw = () => Math.atan2(dir.x, dir.z)
  return { group, shots: [
    { yaw: -0.5, pitch: 0.55, zoom: 1.02 }, { at: [-0.35, 0.1, 0.18], yaw: -0.25, pitch: 0.5, zoom: 1.7 }, { at: [-0.02, 0.32, 0], yaw: 0.25, pitch: 0.42, zoom: 1.45 },
    { at: [-0.02, 0.3, 0], yaw: 0.6, pitch: 0.5, zoom: 1.5 }, { at: [0.12, 0.1, 0.08], yaw: 0.15, pitch: 0.85, zoom: 1.25 }, { yaw: -0.15, pitch: 0.6, zoom: 1.02 }],
  update(b, clock) {
    const slide = ease(2.35, 2.75, b), go = ease(4.3, 4.95, b), back = ease(4, 4.25, b), up = ease(1, 1.15, b)
    lost.visible = slide < 0.3; draw(way, ease(3.98, 4.5, b))
    // down the road, a hard stop at the rocks, back to the fork and round
    const u = mix(mix(0.07, 0.8, ease(1.1, 2.35, b)), 0.5, back), road = go > 0 ? path(way) : path(main), v = go > 0 ? go * 0.97 : u
    path(main).getTangentAt(u, dir); const was = yaw(); road.getPointAt(v, here); road.getTangentAt(v, dir)
    truck.position.copy(here).y += 0.012 + Math.abs(Math.sin(clock * 11)) * 0.002; truck.rotation.y = go > 0 ? mix(was, yaw(), ease(0, 0.14, go)) : was; truck.rotation.x = -Math.asin(dir.y) * 0.7 + 0.1 * ease(2.3, 2.38, b) * (1 - ease(2.38, 2.5, b))
    size(truck, up * 1.15); wheels.forEach(w => { w.rotation.x = (u + go * 2) * 40 }); brake.color.setHex(b > 2.3 && b < 4.3 ? 0xff3a1c : 0x5a1408)
    const storm = ease(1.95, 2.25, b) * (1 - ease(2.9, 3.12, b)); size(cloud, storm); cloud.position.set(mix(0.9, 0.08, storm), 0.82 + Math.sin(clock) * 0.01, -0.12)
    const r = rainG.attributes.position as THREE.BufferAttribute; rain.visible = storm > 0.02; wet.opacity = storm * 0.7
    if (rain.visible) { for (let i = 0; i < DROPS; i++) { const x = (noise(i, 1.5) - 0.5) * 1.1 + 0.08, z = (noise(i, 8.5) - 0.5) * 0.8 - 0.1, y = 0.78 - (clock * 1.5 + i * 0.617) % 0.72; r.setXYZ(i * 2, x, y, z); r.setXYZ(i * 2 + 1, x + 0.008, y + 0.05, z) } r.needsUpdate = true }
    rocks.forEach((o, i) => { const k = ease(2.3 + noise(i, 9) * 0.15, 2.65 + noise(i, 4) * 0.3, b), x = mix(0.12 + (noise(i, 6) - 0.5) * 0.2, (noise(i, 12) - 0.5) * 0.26, k), z = mix(-0.42, 0.03 + (noise(i, 17) - 0.5) * 0.22, k)
      o.position.set(x, hill(x, z) + 0.03 + Math.abs(Math.sin(k * 9 + i)) * 0.09 * (1 - k), z); o.rotation.set(k * 9 + i, k * 6, i); size(o, ease(0, 0.12, k)) })
    const join = ease(3.5, 3.8, b), leave = 1 - ease(4.55, 4.8, b)
    gauge.forEach((o, i) => { const k = ease(3.02 + i * 0.09, 3.22 + i * 0.09, b); o.position.set((i - 1.5) * 0.13 * (1 - join) - 0.02, hill(0, 0) + 0.03, 0.02); o.visible = k * leave > 0.01; o.scale.set(mix(1, 0.35, join), Math.max(0.001, k * leave * (1 + Math.sin(clock * 3 + i) * 0.05 * (1 - join))), mix(1, 0.35, join)) })
    score.position.set(-0.02, hill(0, 0) + 0.62, 0.02); size(score, ease(3.65, 3.85, b) * leave * (1 + Math.sin(clock * 5) * 0.1)); score.rotation.y = clock * 1.5
    lit.color.copy(DIM).lerp(GOLD, ease(4.85, 5, b))
  } }
}

/** SRE-0: a server breaks at night, alerts pile up, a voice and one pressed button put it right, and a change is wound back. */
function sre(): Relic {
  const group = new THREE.Group(), units: THREE.Group[] = [], lights: THREE.InstancedMesh[] = [], m = new THREE.Matrix4()
  for (let i = 0; i < 6; i++) {
    const u = put(new THREE.Group(), 0, (i - 2.5) * 0.215, 0), l = new THREE.InstancedMesh(new THREE.BoxGeometry(0.028, 0.028, 0.02), lamp(0xffffff), 14)
    u.add(box(1.02, 0.18, 0.78, ivory), put(box(0.96, 0.15, 0.03, ink, 0.01), 0, 0, 0.385), put(box(0.3, 0.03, 0.03, gold, 0.01), -0.3, -0.02, 0.405))
    for (let k = 0; k < 14; k++) { l.setMatrixAt(k, m.setPosition(0.02 + (k % 7) * 0.06, k < 7 ? 0.03 : -0.035, 0.401)); l.setColorAt(k, DIM) }
    u.add(l); units.push(u); lights.push(l); group.add(u)
  }
  for (const x of [-0.56, 0.56]) for (const z of [-0.33, 0.33]) group.add(put(box(0.045, 1.42, 0.045, gold, 0.012), x, 0, z))
  const red = lamp(0xff5a2c), alerts = Array.from({ length: 14 }, (_, i) => { const a = late(new THREE.Group()); a.add(box(0.24, 0.14, 0.012, i % 3 ? ivory : ink, 0.005), put(box(0.022, 0.1, 0.006, red, 0.002), -0.095, 0, 0.008), put(box(0.13, 0.014, 0.004, deep, 0.001), 0, 0.025, 0.008), put(box(0.09, 0.014, 0.004, deep, 0.001), -0.02, -0.015, 0.008)); group.add(a); return a })
  const voice = Array.from({ length: 25 }, (_, i) => { const v = late(new THREE.Mesh(new THREE.CapsuleGeometry(0.014, 0.1, 4, 10), lamp(0xffc15c))); v.position.set((i - 12) * 0.042, 0.1, 0.98); group.add(v); return v })
  const yes = late(new THREE.Group()), cap = new THREE.Group(), face = std(0xf0a83c, 0.3, 0.6, { emissive: 0xffa030, emissiveIntensity: 0 })
  cap.add(new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.07, 48).rotateX(Math.PI / 2), face), put(line([[-0.055, 0, 0], [-0.015, -0.045, 0], [0.065, 0.055, 0]], 0.012, ink), 0, 0, 0.04)); yes.add(put(new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.18, 0.05, 48).rotateX(Math.PI / 2), ink), 0, 0, -0.04), cap); yes.position.set(0.34, -0.3, 0.95); group.add(yes)
  const undo = late(new THREE.Group()); undo.add(new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.014, 8, 90, Math.PI * 1.65).rotateX(Math.PI / 2), lamp(0xffc15c)), put(new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.2, 20).rotateX(-Math.PI / 2), lamp(0xffc15c)), 0.95, 0, 0)); undo.position.y = 0.11; group.add(undo)
  const c = new THREE.Color()
  return { group, shots: [
    { yaw: -0.6, pitch: 0.2, zoom: 1 }, { at: [0, 0.1, 0.4], yaw: -0.5, pitch: 0.25, zoom: 1.7 }, { at: [0, 0.05, 0.4], yaw: 0.25, pitch: 0.12, zoom: 1.05 },
    { at: [0.05, 0, 0.45], yaw: 0.3, pitch: 0.16, zoom: 1.25 }, { yaw: -0.45, pitch: 0.42, zoom: 0.98 }, { yaw: -0.6, pitch: 0.2, zoom: 1 }],
  update(b, clock) {
    // it breaks, gets fixed, a wrong change pulls it out again and the undo brings it home
    const bad = ease(1.15, 1.4, b) * (1 - ease(3.8, 3.95, b)), wrong = ease(4.15, 4.32, b) * (1 - ease(4.5, 4.9, b)), out = Math.max(bad, wrong)
    units[3].position.z = out * 0.42; units[3].rotation.z = out * Math.sin(clock * 23) * 0.006
    lights.forEach((l, i) => { for (let k = 0; k < 14; k++) { const on = Math.sin(clock * (2 + k % 5) + k * 7 + i * 3) > -0.2; l.setColorAt(k, i === 3 && out > 0.1 ? c.copy(HOT).multiplyScalar(0.45 + 0.55 * Math.sin(clock * 9) ** 2) : on ? GOLD : DIM) } l.instanceColor!.needsUpdate = true })
    alerts.forEach((a, i) => { const k = ease(2 + i * 0.045, 2.25 + i * 0.045, b), gone = ease(3 + i * 0.015, 3.3 + i * 0.015, b), w = i * 2.4 + clock * 0.12, r = (0.62 + noise(i, 2) * 0.4) * k * (1 - gone)
      a.position.set(Math.cos(w) * r, 0.11 + Math.sin(w) * r * 0.72, 0.5 + k * (0.15 + noise(i, 5) * 0.55)); a.rotation.set(Math.sin(clock * 1.3 + i) * 0.16, Math.sin(clock + i * 2) * 0.25, (noise(i, 9) - 0.5) * 0.7 + Math.sin(clock * 9 + i) * 0.02); size(a, k * (1 - gone)) })
    const talk = ease(3.1, 3.3, b) * (1 - ease(4, 4.1, b)), quiet = 1 - 0.85 * ease(3.5, 3.6, b) // it stops to listen for the yes
    voice.forEach((v, i) => { const e = Math.cos((i - 12) / 12 * 1.45), y = e * (0.25 + Math.abs(Math.sin(clock * 6 + i * 0.9) * Math.sin(clock * 3.1 + i * 0.37)) * 3.2) * quiet; v.visible = talk > 0.1; v.scale.set(talk, Math.max(0.05, y * talk), talk) })
    const press = ease(3.7, 3.76, b); size(yes, ease(3.48, 3.62, b) * (1 - ease(4, 4.12, b))); cap.position.z = 0.02 - 0.05 * press * (1 - ease(3.8, 3.88, b)); face.emissiveIntensity = press
    size(undo, ease(4.35, 4.5, b) * (1 - ease(4.95, 5.1, b))); undo.rotation.y = 0.6 - ease(4.4, 4.95, b) * 7.7
  } }
}

/** Soil pen: a plain field turns out to hold four different soils; the pen reads each, and something grows. */
function pen(): Relic {
  const group = new THREE.Group(), top = (x: number, z: number) => noise(x * 4 + 3, z * 4 + 1) * 0.16 + noise(x * 13, z * 13) * 0.05
  const band = [0xc9c2bf, 0x8f8893, 0x57515f].map(c => new THREE.Color(c)), ground = new THREE.Group()
  ground.add(new THREE.Mesh(block(1.35, 1.1, 60, -0.12, top, () => new THREE.Color(0xe9e2d8)), std(0xffffff, 0.95, 0, { vertexColors: true, flatShading: true })))
  band.forEach((c, i) => ground.add(put(box(1.35 - i * 0.05, 0.13, 1.1 - i * 0.07, std(c.getHex(), 0.95), 0.03), i * 0.02, -0.17 - i * 0.135, -i * 0.01)))
  for (let i = 0; i < 26; i++) ground.add(put(rock(0.025 + noise(i, 2) * 0.035, i % 5 ? soil : gold), (noise(i * 3.1, 7) - 0.5) * 1.3, -0.16 - noise(i, 11) * 0.34, 0.5 + noise(i, 5) * 0.03))
  group.add(put(ground, 0, -0.35, 0))
  const places = [[-0.42, 0.22], [0.1, 0.1], [0.44, -0.24], [-0.2, -0.3]].map(([x, z]) => new THREE.Vector3(x, top(x, z) - 0.35, z))
  const show = <T extends THREE.Object3D>(f: (i: number) => T) => places.map((p, i) => { const o = late(f(i)); o.position.copy(p); group.add(o); return o })
  const rings = show(() => new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.012, 8, 40).rotateX(Math.PI / 2).translate(0, 0.055, 0), lamp(0xffc15c)))
  // a plug of earth from each place, dry to wet
  const plugs = show(i => { const g = new THREE.Group(); [0xf0e2c8, 0xb0805a, 0x6a4a4a, 0x8a7a92].forEach((_, k, a) => g.add(put(new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.11, 28), std(a[(i + k) % 4], 0.95, 0, { flatShading: true })), 0, -0.05 - k * 0.11, 0))); return g })
  const green = std(0x8fa35e, 0.6, 0, { side: THREE.DoubleSide }), tall = [0.55, 1.25, 0.8, 0.35]
  const plants = show(i => { const g = new THREE.Group(), h = 0.42 * tall[i]; g.add(line([[0, 0, 0], [0.015, h * 0.5, 0], [0, h, 0]], 0.011, green))
    for (let k = 0; k < 2 + i % 2 * 4; k++) { const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.075, 16, 10).scale(1, 0.12, 0.42).translate(0.075, 0, 0), green); leaf.position.y = h * (0.35 + k * 0.13); leaf.rotation.set(0, k * 2.4, 0.5, 'YXZ'); g.add(leaf) }
    g.add(put(new THREE.Mesh(new THREE.SphereGeometry(0.03, 16, 12), i === 1 ? gold : green), 0, h, 0)); return g })
  const body = new THREE.Group()
  body.add(put(new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.72, 32), ivory), 0, 0.62, 0), put(new THREE.Mesh(new THREE.SphereGeometry(0.085, 32, 16), ivory), 0, 0.98, 0), put(new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.088, 0.06, 32), gold), 0, 0.3, 0),
    put(new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.03, 0.17, 32), ink), 0, 0.185, 0), put(new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.004, 0.24, 12), gold), 0, -0.02, 0), put(box(0.1, 0.2, 0.02, ink, 0.01), 0, 0.68, 0.08), put(box(0.022, 0.42, 0.03, gold, 0.01), 0.1, 0.78, 0))
  const face = put(new THREE.Mesh(new THREE.PlaneGeometry(0.075, 0.03), lamp(0xffc15c)), 0, 0.72, 0.0915); body.add(face); group.add(body)
  return { group, shots: [
    { at: [0, 0.2, 0], yaw: -0.5, pitch: 0.28, zoom: 0.92 }, { at: [0, -0.35, 0], yaw: -0.3, pitch: 0.5, zoom: 1.35 }, { at: [0, -0.15, 0], yaw: 0.35, pitch: 0.32, zoom: 1.4 },
    { at: [0, 0, 0], yaw: 0.1, pitch: 0.34, zoom: 1.2 }, { at: [0, -0.1, 0], yaw: -0.35, pitch: 0.28, zoom: 1.5 }, { at: [0, 0.2, 0], yaw: -0.5, pitch: 0.28, zoom: 0.92 }],
  update(b, clock) {
    // the pen lifts off, comes back to hop from place to place, and steps aside for what grew
    const u = Math.min(1, Math.max(0, (b - 3.05) / 0.9)) * 4, s = Math.min(3, Math.floor(u)), f = u - s, dip = b > 3 ? Math.sin(Math.min(1, f * 1.15) * Math.PI) : 0, to = places[s], from = places[Math.max(0, s - 1)], k = ease(0, 0.35, f)
    const away = ease(1, 1.35, b) * (1 - ease(2.85, 3.1, b)) + ease(4, 4.25, b) * (1 - ease(5, 5.4, b)), home = Math.max(1 - ease(1.3, 1.5, b), ease(5, 5.4, b))
    body.position.set(mix(from.x + (to.x - from.x) * k, 0, home), 0.16 - dip * 0.34 + Math.sin(clock * 1.3) * 0.012 + Math.sin(k * Math.PI) * 0.1 + away * 1.9, mix(from.z + (to.z - from.z) * k, 0.05, home)); body.rotation.z = -0.16 + dip * 0.1; face.scale.x = 0.3 + 0.7 * dip
    rings.forEach((o, i) => { const on = ease(3.05 + 0.225 * (i + 0.4), 3.05 + 0.225 * (i + 0.6), b); size(o, on * (1 + 0.5 * Math.sin(Math.PI * ease(0, 1, (b - 3.05 - 0.225 * (i + 0.4)) / 0.2)) + Math.sin(clock * 2 + i) * 0.06)) })
    plugs.forEach((o, i) => { const up = ease(2.1 + i * 0.1, 2.35 + i * 0.1, b) * (1 - ease(2.8 + i * 0.03, 3 + i * 0.03, b)); o.visible = up > 0.01; o.position.y = places[i].y + 0.01 + up * 0.44; o.rotation.y = up * 2 })
    plants.forEach((o, i) => { const g = ease(4.15 + i * 0.1, 4.6 + i * 0.1, b); o.visible = g > 0.01; o.scale.set(g ** 2, g, g ** 2); o.rotation.z = Math.sin(clock * 1.4 + i) * 0.05 })
  } }
}

/** BugLens: a bug slips behind a page of code, old reports fan out, the lens finds it, and a plan deals with it. */
function lens(): Relic {
  const group = new THREE.Group(), bug = new THREE.Group(), legs: THREE.Group[] = [], shell = std(0x24212c, 0.22, 0.5, { emissive: 0xf08a2c, emissiveIntensity: 0 })
  const egg = (x: number, y: number, z: number, a: number, b: number, c: number) => { const m = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), shell); m.scale.set(a, b, c); bug.add(put(m, x, y, z)) }
  egg(-0.085, 0, 0.05, 0.17, 0.13, 0.3); egg(0.085, 0, 0.05, 0.17, 0.13, 0.3); egg(0, 0.01, -0.27, 0.15, 0.1, 0.1); egg(0, 0, -0.4, 0.085, 0.07, 0.08)
  for (const s of [-1, 1]) { for (const [z, d] of [[-0.24, -0.16], [-0.02, 0.02], [0.18, 0.2]]) { const g = new THREE.Group(); g.add(line([[s * 0.1, 0, z], [s * 0.3, 0.09, z + d * 0.5], [s * 0.42, -0.1, z + d]], 0.018, shell)); legs.push(g); bug.add(g) } bug.add(line([[s * 0.04, 0.03, -0.46], [s * 0.1, 0.1, -0.58], [s * 0.2, 0.1, -0.64]], 0.011, shell)) }
  const crawl = new THREE.Group(); bug.rotation.x = Math.PI / 2; crawl.add(bug)
  const page = new THREE.Group(), red = std(0x9c95a3, 0.6), bar = std(0x9c95a3, 0.6); page.add(box(1.5, 1.1, 0.05, ivory, 0.03)); page.position.z = -0.25
  ;[0.72, 0.5, 0.86, 0.34, 0.64, 0.78, 0.42].forEach((w, i) => page.add(put(box(w, 0.035, 0.012, i === 3 ? red : bar, 0.005), -0.66 + w / 2 + (i % 3) * 0.07, 0.42 - i * 0.14, 0.032)))
  const past = [0, 1, 2, 3, 4].map(i => { const g = late(new THREE.Group()); g.add(box(0.62, 0.46, 0.02, i % 2 ? deep : ivory, 0.012)); for (let k = 0; k < 4; k++) { const w = 0.2 + noise(i, k * 3) * 0.28; g.add(put(box(w, 0.022, 0.006, k === i % 4 ? gold : ink, 0.003), -0.25 + w / 2, 0.14 - k * 0.09, 0.013)) } group.add(g); return g })
  const glass = new THREE.Group(); glass.add(new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.04, 20, 72), gold), new THREE.Mesh(new THREE.SphereGeometry(0.4, 40, 16, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2).scale(1, 1, 0.16), new THREE.MeshStandardMaterial({ color: 0xfff6e6, roughness: 0.03, metalness: 0.2, transparent: true, opacity: 0.2, depthWrite: false })))
  const grip = put(new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 0.46, 8, 20), ink), 0.47, -0.47, 0); grip.rotation.z = Math.PI / 4; glass.add(grip)
  const spots = [[-0.62, 0.3], [-0.05, 0.44], [0.55, 0.28]], plan = late(line(spots.map(([x, y]) => [x, y, 0.1]), 0.012, lamp(0xffc15c))), knots = spots.map(([x, y], i) => { const g = put(late(new THREE.Group()), x, y, 0.1); g.add(new THREE.Mesh(new THREE.SphereGeometry(0.085, 28, 18), gold)); if (i === 2) g.add(put(line([[-0.04, 0, 0], [-0.01, -0.032, 0], [0.05, 0.042, 0]], 0.01, ink), 0, 0, 0.088)); return g })
  group.add(page, crawl, glass, plan, ...knots)
  return { group, shots: [
    { yaw: -0.45, pitch: 0.08, zoom: 1 }, { at: [0.15, 0, 0], yaw: 0.35, pitch: 0.15, zoom: 1.35 }, { at: [0, 0, 0], yaw: -0.2, pitch: 0.2, zoom: 1.02 },
    { at: [0.05, -0.08, 0], yaw: 0.2, pitch: 0.1, zoom: 1.6 }, { yaw: -0.15, pitch: 0.12, zoom: 1.2 }, { yaw: -0.45, pitch: 0.08, zoom: 1 }],
  update(b, clock) {
    // title: lens over bug. Then the bug walks off behind the page, is found again, and ends on its back
    const off = ease(1.1, 1.75, b), found = ease(3.05, 3.5, b), flip = ease(4.45, 4.65, b), walking = (b > 1.1 && b < 1.8) || (b > 3.05 && b < 3.5) || flip > 0
    const x = b < 2.5 ? mix(0, 1.02, Math.min(1, off * 1.7)) * (off > 0.59 ? mix(1, 0.2, (off - 0.59) / 0.41) : 1) : mix(0.9, 0.05, found), under = b < 2.5 ? off > 0.59 : found < 0.15
    crawl.position.set(x, -0.1 + Math.sin(x * 7) * 0.04, under ? -0.52 : mix(0, -0.02, flip)); crawl.rotation.z = mix(b < 2.5 ? (off > 0.59 ? 1.5 : -1.5 * ease(0, 0.2, off)) : 1.5, 0.5, b > 2.5 ? ease(3.4, 3.6, b) : 0); crawl.scale.setScalar(0.62); bug.rotation.z = flip * Math.PI
    legs.forEach((l, i) => { l.rotation.y = Math.sin(clock * (flip ? 9 : 22) + i * 2.1) * (walking ? 0.22 : 0.02) })
    red.color.setHex(b > 1.7 && b < 4.5 ? 0xff5a2c : 0x9c95a3)
    past.forEach((p, i) => { const k = ease(2 + i * 0.07, 2.35 + i * 0.07, b) * (1 - ease(3, 3.25, b)); p.position.set((i - 2) * 0.52 * k, 0.05 + Math.sin(i * 1.9) * 0.16 * k, -0.3 + k * (0.42 + i * 0.03)); p.rotation.set(0, 0, (i - 2) * -0.07 * k); size(p, k * 0.92) })
    const sweep = ease(2.4, 2.9, b), aside = ease(1, 1.3, b)
    const gx = b < 3 ? mix(mix(0, -1.15, aside), 1.05, sweep) : mix(1.05, 0.05, ease(3.15, 3.55, b)), gy = -0.1 + (b < 3 ? mix(0, 0.15, aside) : 0.15 * (1 - ease(3.15, 3.55, b)))
    const lift = ease(4, 4.25, b) * (1 - ease(5, 5.3, b)); glass.position.set(mix(gx, 0.95, lift), mix(gy, -0.35, lift) + Math.sin(clock * 0.9) * 0.012, 0.46); glass.rotation.y = -0.1 - 0.3 * lift
    shell.emissiveIntensity = Math.max(1 - aside, ease(3.45, 3.65, b)) * (0.62 + 0.12 * Math.sin(clock * 3))
    draw(plan, ease(4.1, 4.5, b) * (b < 5.3 ? 1 : 0)); const stay = 1 - ease(5, 5.3, b); plan.visible = stay > 0.5; knots.forEach((k, i) => size(k, ease(4.05 + i * 0.18, 4.2 + i * 0.18, b) * stay))
  } }
}

/** Student analytics: a flat sheet of marks folds into a cube, is sliced, then falls into bars. Always the same 64 blocks. */
function cube(): Relic {
  const group = new THREE.Group(), n = 4, cells = new THREE.InstancedMesh(new RoundedBoxGeometry(0.235, 0.235, 0.235, 3, 0.03), std(0xffffff, 0.3, 0.35), n ** 3), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1), c = new THREE.Color()
  const ramp = [0x4b4653, 0x8d8796, 0xcfc8c8, 0xf1ebe0, 0xf2a93b].map(c => new THREE.Color(c)), mark = Array.from({ length: n ** 3 }, (_, i) => Math.floor(noise(i * 1.7, (i % 7) * 2.3) * 4.99)), tally = [0, 0, 0, 0, 0]
  const spots = mark.map((v, i) => {
    const x = i % n, y = Math.floor(i / n) % n, z = Math.floor(i / n / n), at = (q: number) => (q - 1.5) * 0.25, k = tally[v]++
    return [ // cube, sheet, cube, two ways to cut it, bars by mark
      [at(x), at(y), at(z)], [(i % 8 - 3.5) * 0.25, (3.5 - Math.floor(i / 8)) * 0.25, 0], [at(x), at(y), at(z)], [at(x) + (x - 1.5) * 0.2, at(y), at(z)], [(v - 2) * 0.4, -0.72 + Math.floor(k / 3) * 0.25, (k % 3 - 1) * 0.25], [at(x), at(y), at(z)],
    ].map(p => new THREE.Vector3(...p))
  })
  group.add(cells); const p = new THREE.Vector3()
  return { group, shots: [
    { yaw: -0.65, pitch: 0.42, zoom: 1.05 }, { yaw: -0.12, pitch: 0.05, zoom: 1.02 }, { yaw: 0.7, pitch: 0.45, zoom: 1.1 }, { yaw: 0.35, pitch: 0.32, zoom: 1.1 }, { at: [0, 0.2, 0], yaw: -0.35, pitch: 0.2, zoom: 0.8 }, { yaw: -0.65, pitch: 0.42, zoom: 1.05 }],
  update(b, clock) {
    const k = Math.min(5, Math.floor(b)), lone = ease(1.35, 1.6, b) * (1 - ease(2, 2.2, b)), pick = Math.floor(clock * 1.6) % 64, lift = ease(3.5, 3.7, b) * (1 - ease(4, 4.15, b))
    for (let i = 0; i < n ** 3; i++) {
      const f = ease(0, 0.45, b - k - 0.3 * noise(i, 3)), y = Math.floor(i / n) % n
      p.copy(spots[i][Math.max(0, k - 1)]).lerp(spots[i][k], f); p.z += Math.sin(f * Math.PI) * 0.35 * (noise(i, 8) - 0.3) + (i === pick ? lone * 0.18 : 0); if (y === 2) p.z += lift * 0.55
      cells.setMatrixAt(i, m.compose(p, q.setFromEuler(e.set(f * Math.PI * (k ? 1 : 0), 0, 0)), one)); cells.setColorAt(i, c.copy(ramp[mark[i]]).multiplyScalar(i === pick ? 1 : 1 - 0.72 * lone))
    }
    cells.instanceMatrix.needsUpdate = true; cells.instanceColor!.needsUpdate = true
  } }
}

/** Dune: deadlines sink into the sand, a small light wakes and digs them out again, and stops where the desert is still only a plan. */
function dune(): Relic {
  const group = new THREE.Group(), h = (x: number, z: number) => { const r = x * 1.5 + Math.sin(z * 2.2) * 0.35, c = ((r * 0.9 + 10) % 1); return (c < 0.68 ? c / 0.68 : (1 - c) / 0.32) ** 1.5 * 0.46 + Math.sin((x * 1.1 + z * 0.35) * 46 + Math.sin(z * 5) * 2) * 0.006 }
  const sand = new THREE.Color(0xf4ede2), shade = new THREE.Color(0x8d8591)
  const solid = block(1.7, 1.25, 120, -0.22, h, (y, x, z) => sand.clone().lerp(shade, Math.max(0, 0.5 - y) * 0.9 + (h(x + 0.02, z) < y ? 0.45 : 0)))
  const cut = { value: 0 }, mat = std(0xffffff, 0.85, 0, { vertexColors: true, emissive: 0x000000 })
  mat.onBeforeCompile = s => { s.uniforms.cut = cut; s.vertexShader = s.vertexShader.replace('void main() {', 'varying vec2 vAt; void main() { vAt = position.xz;'); s.fragmentShader = s.fragmentShader.replace('void main() {', 'uniform float cut; varying vec2 vAt; void main() { if (vAt.x + .12 * sin(vAt.y * 9.) + .05 * sin(vAt.y * 31.) > cut) discard;') }
  mat.side = THREE.DoubleSide
  const plan = new THREE.PlaneGeometry(1.7, 1.25, 26, 19).rotateX(-Math.PI / 2), p = plan.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, h(p.getX(i), p.getZ(i)) - 0.004)
  const wires = new THREE.LineSegments(new THREE.WireframeGeometry(plan), new THREE.LineBasicMaterial({ color: 0xf0a83c, transparent: true, opacity: 0.55 }))
  const moon = new THREE.Mesh(new THREE.SphereGeometry(0.11, 32, 20), lamp(0xffc15c))
  const spots = [[-0.68, 0.3], [-0.42, 0.1], [-0.14, 0.34], [0.1, 0.06]], cloth = spots.map(() => lamp(0xff5a2c)), flags = spots.map(([x, z], i) => { const f = put(new THREE.Group(), x, h(x, z), z), tip = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0.3, 0, 0.16, 0.245, 0, 0, 0.19, 0], 3)); tip.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1], 3)); cloth[i].side = THREE.DoubleSide
    f.add(put(new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.32, 8), ink), 0, 0.15, 0), new THREE.Mesh(tip, cloth[i])); return late(f) })
  const light = late(new THREE.Group()), halo = new THREE.MeshBasicMaterial({ color: 0xffb040, transparent: true, opacity: 0.16, depthWrite: false, blending: THREE.AdditiveBlending }); light.add(new THREE.Mesh(new THREE.SphereGeometry(0.045, 24, 16), lamp(0xfff0cc)), new THREE.Mesh(new THREE.SphereGeometry(0.085, 24, 16), halo), new THREE.Mesh(new THREE.SphereGeometry(0.14, 24, 16), halo))
  const track = new THREE.CatmullRomCurve3([[-0.84, 0.5], ...spots, [0.24, 0.2]].map(([x, z]) => new THREE.Vector3(x, 0, z))), at = new THREE.Vector3()
  group.add(new THREE.Mesh(solid, mat), wires, moon, ...flags, light)
  return { group, shots: [
    { yaw: -0.5, pitch: 0.42, zoom: 1 }, { at: [-0.25, 0.25, 0.2], yaw: -0.2, pitch: 0.32, zoom: 1.6 }, { at: [-0.6, 0.25, 0.4], yaw: 0.25, pitch: 0.3, zoom: 1.9 },
    { at: [-0.2, 0.25, 0.2], yaw: -0.1, pitch: 0.42, zoom: 1.5 }, { at: [0.1, 0.15, 0], yaw: -0.45, pitch: 0.5, zoom: 1.1 }, { yaw: -0.5, pitch: 0.42, zoom: 1 }],
  update(b, clock) {
    cut.value = mix(1.2, 0.3, ease(4.1, 4.8, b)) + Math.sin(clock * 0.7) * 0.012; moon.position.set(0.5 - b * 0.16, 0.66 + Math.sin(b / 6 * Math.PI) * 0.04, -0.5)
    const go = ease(3, 3.9, b) * 0.84 + ease(4.05, 4.3, b) * 0.16; track.getPoint(go, at)
    flags.forEach((f, i) => { const [x, z] = spots[i], up = ease(0.9 + i * 0.05, 1.1 + i * 0.05, b), sunk = ease(1.35 + i * 0.1, 1.65 + i * 0.1, b), back = ease(3.05 + i * 0.21, 3.25 + i * 0.21, b), k = up * (1 - sunk) + back
      f.visible = k > 0.01; f.position.y = h(x, z) - 0.34 * (1 - Math.min(1, k)); f.rotation.set(0, Math.sin(clock * 3 + i) * 0.25, sunk * (1 - back) * 0.5); cloth[i].color.copy(HOT).lerp(GOLD, back) })
    size(light, ease(2.15, 2.5, b) * (1 + Math.sin(clock * 3) * 0.06)); light.position.set(at.x, h(at.x, at.z) + 0.09 + Math.abs(Math.sin(go * 26)) * 0.05 + Math.sin(clock * 2) * 0.008, at.z)
  } }
}

/** In the order of the first six projects in content.ts. */
export const makeRelics = () => [setu(), sre(), pen(), lens(), cube(), dune()]
