import { test } from 'node:test'
import assert from 'node:assert/strict'
import { BOARD_Z, STRING_Z, fovFor, onPlane, project, stringAt, stringX } from '../src/scene/world.ts'
import { pluckSamples } from '../src/sound.ts'
import { projects } from '../src/content.ts'

for (const [w, h] of [[1920, 1080], [390, 844], [1024, 768]]) {
  const v = { w, h, fov: fovFor(w / h), cx: 0.05, cy: 0.02 }
  test(`screen and world agree at ${w}x${h}`, () => {
    const [x, y] = project([1.5, -14, BOARD_Z], v), q = onPlane(x, y, BOARD_Z, v)!
    assert.ok(Math.hypot(q[0] - 1.5, q[1] + 14) < 1e-6)
    for (let i = 0; i < 6; i++) assert.equal(stringAt(...project([stringX(i), -14, STRING_Z], v), v) + 0, i)
    assert.equal(stringAt(w / 2, 10, v), -1)
  })
}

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
    assert.match(p.id, /^[a-z0-9-]+$/); assert.ok(!['projects', 'hire'].includes(p.id))
    for (const l of [p.live, p.code]) if (l) assert.equal(new URL(l).protocol, 'https:')
  }
})
