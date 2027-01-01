import { test } from 'node:test'
import assert from 'node:assert/strict'
import { LAST, STRING_Z, onPlane, project, stringAt, stringX, viewAt } from '../src/scene/world.ts'
import { placeOf } from '../src/descent.ts'
import { pluckSamples } from '../src/sound.ts'
import { projects } from '../src/content.ts'

for (const [w, h] of [[1920, 1080], [390, 844], [1024, 768]]) for (const s of [6.5, 6.6]) {
  const v = viewAt(s, w, h)
  test(`screen and world agree at ${w}x${h}, ${s} stops down`, () => {
    const [x, y] = project([0.5, -12, STRING_Z], v)!, q = onPlane(x, y, STRING_Z, v)!
    assert.ok(Math.hypot(q[0] - 0.5, q[1] + 12) < 1e-6)
    for (let i = 0; i < 6; i++) { const [a, b] = project([stringX(i), -12, STRING_Z], v)!; assert.equal(stringAt(a, b, v) + 0, i) }
    assert.equal(stringAt(w / 2, 10, v), -1)
  })
}

test('the route spirals inward and never touches the hole until the fall, which only goes down', () => {
  const r = (s: number) => Math.hypot(...viewAt(s, 16, 9).at)
  for (let i = 0; i < LAST; i++) assert.ok(r(i + 1) < r(i), `stop ${i}`)
  for (let s = 0, far = Infinity; s <= LAST; s += 0.01) { assert.ok(r(s) > (s < 6 ? 60 : 1.01), `s=${s}`); if (s > 6) { assert.ok(r(s) < far + 1e-9, `s=${s}`); far = r(s) } }
})

test('scrolling only ever goes forward, visits every stop and reads each to the end', () => {
  const marks = [[0, 100], [300, 400], [900, 400], [1500, 200]].map(([top, hold]) => ({ top, hold })), seen = new Map<number, number>()
  let last = -1
  for (let y = 0; y <= 1700; y++) { const p = placeOf(y, marks); assert.ok(p.s >= last - 1e-9, `y=${y}`); assert.ok(p.s - last < 0.05 || y === 0); last = p.s; seen.set(p.stop, Math.max(seen.get(p.stop) ?? 0, p.read)) }
  assert.deepEqual([...seen.keys()], [0, 1, 2, 3]); assert.ok([...seen.values()].every(r => r === 1)); assert.equal(last, 4)
})

test('a string sounds at its own pitch and dies away', () => {
  const a = pluckSamples(110, 44100), n = 401 // one wave of 110 Hz
  let same = 0, half = 0
  for (let i = 20000; i < 22000; i++) { same += a[i] * a[i + n]; half += a[i] * a[i + (n >> 1)] }
  assert.ok(same > half && same > 0)
  const loud = (s: number) => a.slice(s, s + 2000).reduce((k, x) => k + x * x, 0)
  assert.ok(loud(a.length - 2000) < loud(0) * 0.1)
})

test('every project can be opened by its address', () => {
  assert.equal(new Set(projects.map(p => p.id)).size, projects.length)
  for (const p of projects) {
    assert.match(p.id, /^[a-z0-9-]+$/); assert.ok(!['projects', 'hire', 'top'].includes(p.id))
    for (const l of [p.live, p.code]) if (l) assert.equal(new URL(l).protocol, 'https:')
  }
})
