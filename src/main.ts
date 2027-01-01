import '@fontsource/redaction/latin-400.css'
import '@fontsource/schibsted-grotesk/latin-400.css'
import './style.css'
import { me, projects, type Project } from './content.ts'
import { play, setSound } from './sound.ts'
import { placeOf } from './descent.ts'
import { LAST, STRINGS, stringAt, viewAt, type View } from './scene/world.ts'
import type { Gravity } from './scene/gravity.ts'
import type { Relics } from './scene/stage.ts'
import type { Galaxy } from './scene/galaxy.ts'

const $ = <T extends Element = HTMLElement>(s: string) => document.querySelector<T>(s)!
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}, ...kids: (Node | string)[]) => {
  const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n
}
const canvas = $<HTMLCanvasElement>('#scene'), main = $('main')
const calm = matchMedia('(prefers-reduced-motion: reduce)')
let gravity: Gravity | undefined, relics: Relics | undefined, galaxy: Galaxy | undefined
let still = calm.matches, dirty = true, sound = false

/* ---------- the words, in reading order ---------- */

const stops = projects.slice(0, STRINGS)
const links = (a: [string | undefined, string][]) => a.filter(([href]) => href).map(([href, textContent]) => el('a', { href: href!, textContent }))
const ROWS: [keyof Project, string][] = [['problem', 'The problem.'], ['part', 'My part.'], ['how', 'How it works.'], ['hard', 'What was hard.'], ['change', 'What I’d change.']]

const hero = el('section', { className: 'stop hero' }, el('div', { className: 'pin' }, el('h1', { textContent: me.intro }), el('p', { className: 'cue', textContent: 'Scroll' })))

const cards = stops.map(p => {
  const last = links([[p.live, 'Open the live demo'], [p.code, 'Code on GitHub']])
  const steps = [el('p', { className: 'step on', textContent: p.tag }), ...ROWS.filter(([k]) => p[k]).map(([k, t]) => el('p', { className: 'step' }, el('b', { textContent: t }), ' ' + p[k])), ...(last.length ? [el('p', { className: 'step go' }, ...last)] : [])]
  const s = el('section', { id: p.id, className: 'stop project' }, el('div', { className: 'pin' }, el('div', { className: 'words' }, el('h2', { textContent: p.name }), el('div', { className: 'steps' }, ...steps))))
  s.style.setProperty('--steps', String(steps.length - 1))
  return s
})
const list = el('section', { id: 'projects', className: 'stop list' }, el('div', { className: 'pin' }, el('h2', { textContent: 'Everything so far' }),
  el('ul', {}, ...projects.map((p, i) => el('li', {}, el('h3', {}, i < STRINGS ? el('a', { href: '#' + p.id, textContent: p.name }) : p.name), el('p', { textContent: i < STRINGS ? p.tag : p.how ?? p.tag }),
    el('p', { className: 'go' }, ...[[p.live, 'Live'], [p.code, 'Code']].filter(([h]) => h).map(([href, t]) => el('a', { href, textContent: t, ariaLabel: `${p.name}: ${t}` }))))))))
const end = el('section', { id: 'hire', className: 'stop end' }, el('div', { className: 'pin' }, el('div', { className: 'words' }, el('h2', { textContent: 'hire me lol' }), el('p', { textContent: 'You fell in. That circle is everything you passed.' }),
  el('p', { className: 'go' }, ...links([[me.email && `mailto:${me.email}`, me.email], [me.github, 'GitHub'], [me.resume, 'Résumé'], ['#top', 'Climb back out']])))))
main.append(hero, ...cards, list, end)
const sections = [hero, ...cards, list, end]

/* ---------- menu ---------- */

const motionButton = el('button', { type: 'button', onclick: () => { still = !still; labels(); layout() } })
const soundButton = el('button', { type: 'button', onclick: async () => { sound = !sound; await setSound(sound); labels(); if (sound) stops.forEach((_, i) => setTimeout(() => pluck(i), i * 55)) } })
const labels = () => { motionButton.textContent = `Motion ${still ? 'off' : 'on'}`; soundButton.textContent = `Sound ${sound ? 'on' : 'off'}`; document.body.classList.toggle('still', still) }
$('#home').textContent = `${me.first} ${me.last}`
$('#menu').append(el('a', { href: '#projects', textContent: 'Projects' }), ...(me.resume ? [el('a', { href: me.resume, textContent: 'Résumé' })] : []), el('a', { href: '#hire', textContent: 'hire me lol' }))
$('#quiet').append(soundButton, motionButton)
labels()

/* ---------- scrolling through the galaxy ---------- */

let marks: { top: number; hold: number }[] = [], target = 0, s = 0, shown = -1, step = -1
let view: View = viewAt(0, innerWidth, innerHeight)
const readAt = { to: 0, now: 0 }

function measure() { marks = sections.map(e => ({ top: e.offsetTop, hold: Math.max(0, e.offsetHeight - innerHeight) })) }

function scrolled() {
  const p = placeOf(scrollY, marks), i = p.stop
  target = still ? (i === sections.length - 1 ? LAST : i) : p.s; readAt.to = p.read; dirty = true
  hero.style.setProperty('--gone', String(Math.min(1, p.s * 2.4)))
  if (i !== shown) {
    shown = i; step = -1
    sections.forEach((e, k) => e.classList.toggle('here', k === i))
    if (i >= 1 && i <= STRINGS) pluck(i - 1)
  }
  end.classList.toggle('in', still || p.s > sections.length - 0.45)
  const card = cards[i - 1]; if (!card) return
  card.classList.toggle('leaving', p.leaving)
  // one thing at a time: the name first, then each line arrives from further in and the last one passes you by
  const all = [...card.querySelectorAll('.step')], n = Math.min(all.length - 1, Math.floor(p.read * all.length))
  if (n !== step) {
    step = n
    all.forEach((e, k) => { e.classList.toggle('on', k === n); e.classList.toggle('past', k < n) })
  }
}
addEventListener('scroll', scrolled, { passive: true })
// tabbing to a link brings its step into view
main.addEventListener('focusin', e => {
  const at = (e.target as Element).closest('.step'), card = at?.closest<HTMLElement>('.stop'); if (!at || !card || still || at.classList.contains('on')) return
  const all = [...card.querySelectorAll('.step')], m = marks[sections.indexOf(card)]
  scrollTo({ top: m.top + m.hold * (all.indexOf(at) + 0.5) / all.length, behavior: 'instant' })
})

/* ---------- touching the scene ---------- */

function pluck(i: number, force = 0.62) { gravity?.pluck(i, still ? 0 : force); play(i, 0.4 + force); dirty = true }
// Drag the galaxy or an object to turn it, or the black hole to tilt it. Up and down still scrolls on touch screens.
const tilt = { vx: 0, vy: 0 }, turn = { v: 0 }
let held: { x: number; y: number } | null = null, over = -1
const onRelic = () => shown >= 1 && shown <= STRINGS
canvas.onpointerdown = e => {
  const string = stringAt(e.clientX, e.clientY, view, e.pointerType === 'mouse' ? 0.35 : 0.7)
  held = { x: e.clientX, y: e.clientY }; canvas.setPointerCapture(e.pointerId)
  if (string >= 0) pluck(string); canvas.classList.add('held')
}
canvas.onpointermove = e => {
  if (relics && e.pointerType === 'mouse') relics.lean = { x: e.clientX / innerWidth * 2 - 1, y: e.clientY / innerHeight * 2 - 1 }
  const i = stringAt(e.clientX, e.clientY, view)
  if (!held && i !== over) { over = i; gravity?.light(i); dirty = true; if (i >= 0) pluck(i, Math.min(0.7, 0.2 + Math.hypot(e.movementX, e.movementY) * 0.03)) }
  if (!held) return
  const dx = e.clientX - held.x, dy = e.clientY - held.y; held.x = e.clientX; held.y = e.clientY
  if (!shown && galaxy) galaxy.spin += dx * 0.002
  else if (onRelic()) { turn.v = dx * 0.009; if (relics) relics.spin += turn.v } else if (gravity) { tilt.vx = -dx * 0.0035; tilt.vy = dy * 0.0035; lean(tilt.vx, tilt.vy) }
  rested = 0; dirty = true
}
canvas.onpointerup = canvas.onpointercancel = () => {
  canvas.classList.remove('held')
  held = null
}
function lean(x: number, y: number) { const t = gravity!.tilt; t.x = Math.min(1.1, Math.max(-1.3, t.x + x)); t.y = Math.min(1, Math.max(-1.2, t.y + y)) }

/* ---------- the loop ---------- */

let last = 0, clock = 0, rested = 0, running = false, slow = { n: 0, sum: 0 }
function wake() { if (!running && gravity) { running = true; last = performance.now(); requestAnimationFrame(frame) } }

function frame(ms: number) {
  if (document.hidden) { running = false; return }
  requestAnimationFrame(frame)
  if (still && !dirty) return
  dirty = false
  const g = gravity!, r = relics!, raw = (ms - last) / 1000, dt = still ? 0 : Math.min(raw, 0.05); last = ms; clock += dt; rested += dt

  // follow the scroll with some weight, and settle exactly so the picture can sharpen
  s += (target - s) * (still ? 1 : 1 - Math.exp(-dt * 6)); if (Math.abs(target - s) < 0.0006) s = target
  readAt.now += (readAt.to - readAt.now) * (still ? 1 : 1 - Math.exp(-dt * 7))
  if (!held && !still) {
    if (Math.abs(tilt.vx) + Math.abs(tilt.vy) > 0.0004) { tilt.vx *= Math.exp(-dt * 3); tilt.vy *= Math.exp(-dt * 3); lean(tilt.vx, tilt.vy) } else tilt.vx = tilt.vy = 0
    turn.v *= Math.exp(-dt * 2.5); r.spin += turn.v
    if (rested > 2.5 || shown) { const k = Math.exp(-dt * 1.1); g.tilt.x *= k; g.tilt.y *= k; if (Math.hypot(g.tilt.x, g.tilt.y) < 0.004) g.tilt.x = g.tilt.y = 0 }
  }
  view = g.view = viewAt(s, innerWidth, innerHeight)
  g.dim = 1 - 0.88 * Math.max(0, 1 - Math.abs(s - LAST + 2) * 1.7) // the list is for reading
  r.update(s, still ? 1 : readAt.now, clock, dt, view)
  g.sky = 0.014 + 0.05 * Math.max(0, s - LAST + 1)
  // full light from outside and on the move, quieter wherever there is something to read
  galaxy!.update(view, clock, dt, g.dim * Math.min(1, Math.max(0, LAST - 1.2 - s)) * (s < 1 ? 1 - 0.68 * s : 0.32 + 0.3 * Math.sin(Math.PI * (s % 1)) ** 2))
  g.render(clock, dt)
  if (still) g.render(clock, 0) // a second pass at full sharpness
  g.objects(r.scene, r.camera)

  // too slow for this device? draw fewer pixels
  if (!still && raw < 0.5) { slow.n++; slow.sum += raw }
  if (slow.n === 50) {
    const avg = slow.sum / 50; slow = { n: 0, sum: 0 }
    if (avg > 0.04 && g.quality > 0.45) { g.quality *= 0.75; g.resize(innerWidth, innerHeight) }
    else if (avg > 0.12) { still = true; labels(); layout() }
  }
}

let wide = 0
function layout() {
  // phones resize whenever their address bar slides away; only the picture needs to follow that
  const turned = wide !== innerWidth; wide = innerWidth
  gravity?.resize(innerWidth, innerHeight); relics?.place(innerWidth, innerHeight); measure(); scrolled()
  if (turned || still) s = target
}
addEventListener('resize', layout)
document.addEventListener('visibilitychange', () => { if (!document.hidden) wake() })
calm.addEventListener('change', () => { still = calm.matches; labels(); layout() })

layout()
if (location.hash.length > 1) document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: 'instant' }) // the sections did not exist when the browser first looked
scrolled(); s = target
document.fonts.ready.then(() => { measure(); scrolled() })

// The picture is already there; the live scene fades in over it, or never does and everything still reads.
;(async () => {
  try {
    const { start } = await import('./scene/start.ts')
    ;const phone = matchMedia('(pointer: coarse)').matches
    ;({ gravity, relics, galaxy } = await start(canvas, phone ? 0.9e6 : 2.2e6, phone ? 0.5 : 1))
    canvas.addEventListener('webglcontextlost', () => canvas.classList.remove('on'))
    canvas.addEventListener('webglcontextrestored', () => { layout(); canvas.classList.add('on') })
    layout(); wake(); requestAnimationFrame(() => canvas.classList.add('on'))
  } catch (e) { console.warn('Showing the still picture instead of the live scene.', e) }
  document.documentElement.dataset.ready = '1'
})()
