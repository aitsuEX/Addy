import { test } from 'node:test'
import assert from 'node:assert/strict'
import { LAST, STRING_Z, onPlane, project, stringAt, stringX, viewAt } from '../src/scene/world.ts'
import { placeOf } from '../src/descent.ts'
import { projects } from '../src/content.ts'
import { Matrix4, Vector3, type Mesh } from 'three'
import { makeRelics } from '../src/scene/relics.ts'
import { Bridges, hop } from '../src/scene/bridges.ts'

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

test('every project can be opened by its address', () => {
  assert.equal(new Set(projects.map(p => p.id)).size, projects.length)
  for (const p of projects.slice(0, 6)) assert.equal(p.story?.length, 4, `${p.name}: the films have four captions`)
  for (const p of projects) {
    assert.match(p.id, /^[a-z0-9-]+$/); assert.ok(!['projects', 'hire', 'top'].includes(p.id))
    for (const l of [p.live, p.code]) if (l) assert.equal(new URL(l).protocol, 'https:')
  }
})

test('every project has a film, with a shot for each beat, that plays and rewinds cleanly', () => {
  const films = makeRelics(); assert.equal(films.length, 6)
  for (const [i, f] of films.entries()) {
    assert.equal(f.shots.length, 6)
    const pose = (b: number) => { f.update(b, 1); const all: number[] = []; f.group.traverse(o => { all.push(...o.position, ...o.scale, o.rotation.x, o.rotation.y, o.rotation.z, +o.visible) }); return all }
    const first = pose(2.5)
    for (let b = 0; b <= 6; b += 0.05) assert.ok(pose(b).every(Number.isFinite), `${projects[i].name} at ${b}`)
    assert.deepEqual(pose(2.5), first, projects[i].name)
  }
})

test('every film waits for the visitor, carries on once they have acted, and can be played again', () => {
  for (const { play } of makeRelics()) {
    for (let round = 0; round < 2; round++) {
      assert.ok(play.until() > play.beat && play.until() < play.beat + 1, play.label)
      for (let n = 0; n < 4; n++) play.auto()
      assert.equal(play.until(), Infinity, play.label); play.reset()
    }
  }
})

test('something flies from every film to the next, starting and ending exactly in place', () => {
  const films = makeRelics(), b = new Bridges(films), here = new Matrix4(), there = new Matrix4().makeTranslation(3, 1, -4), from = new Vector3(1, 2, 3), to = new Vector3(4, 5, 6)
  assert.deepEqual(hop(new Vector3(), from, new Vector3(), to, 0), from); assert.deepEqual(hop(new Vector3(), from, new Vector3(), to, 1), to)
  for (const f of films) { f.update(6, 1); f.group.updateMatrixWorld(true) }
  const shown = () => b.group.children.filter(o => o.visible)
  for (let i = 0; i < 6; i++) {
    for (const w of [0.002, 0.3, 0.7, 0.99]) {
      b.fly(i, w, here, there, here, there, 2, 1.5); assert.ok(shown().length, `flight ${i} at ${w}`)
      for (const o of shown()) { const m = o as Mesh & { instanceMatrix?: { array: ArrayLike<number> } }; assert.ok([...o.position, ...o.scale, ...Array.from(m.instanceMatrix?.array ?? [])].every(Number.isFinite), `flight ${i} at ${w}`) }
    }
    for (const w of [0, 1]) { b.fly(i, w, here, there, here, there, 2, 1.5); assert.equal(shown().length, 0) }
  }
})
