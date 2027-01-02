import '@fontsource/redaction/latin-400.css'
import '@fontsource/schibsted-grotesk/latin-400.css'
import './style.css'
import { me, projects } from './content.ts'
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
let still = calm.matches, dirty = true

/* ---------- the words, in reading order ---------- */

const stops = projects.slice(0, STRINGS)
const links = (a: [string | undefined, string][]) => a.filter(([href]) => href).map(([href, textContent]) => el('a', { href: href!, textContent }))
const word = (w: string, i: number) => { const e = el('span', { textContent: w }); e.style.setProperty('--n', String(i)); return e }
const told = (line: string) => line.split(' ').flatMap((w, i) => [i ? ' ' : '', word(w, i)])

const hero = el('section', { className: 'stop hero' }, el('div', { className: 'pin' }, el('h1', { textContent: me.intro }), el('p', { className: 'cue', textContent: 'Scroll' })))

const cards = stops.map(p => {
  const last = links([[p.live, 'Open the live demo'], [p.code, 'Code on GitHub']])
  const act = el('button', { type: 'button', className: 'act', hidden: true, onclick: () => { relics?.play(stops.indexOf(p))?.auto(); act.blur() } })
  const steps = [el('p', { className: 'step on', textContent: p.tag }), ...(p.story ?? []).map(l => el('p', { className: 'step line' }, ...told(l))), el('div', { className: 'step about' }, el('p', { textContent: p.about ?? '' }), ...(last.length ? [el('p', { className: 'go' }, ...last)] : []))]
  const s = el('section', { id: p.id, className: 'stop project' }, el('div', { className: 'pin' }, el('div', { className: 'words' }, el('h2', { textContent: p.name }), act, el('div', { className: 'steps' }, ...steps))))
  s.style.setProperty('--steps', String(steps.length - 1))
  return s
})
const list = el('section', { id: 'projects', className: 'stop list' }, el('div', { className: 'pin' }, el('h2', { textContent: 'Everything so far' }),
  el('ul', {}, ...projects.map((p, i) => el('li', {}, el('h3', {}, i < STRINGS ? el('a', { href: '#' + p.id, textContent: p.name }) : p.name), el('p', { textContent: i < STRINGS ? p.tag : p.about ?? p.tag }),
    el('p', { className: 'go' }, ...[[p.live, 'Live'], [p.code, 'Code']].filter(([h]) => h).map(([href, t]) => el('a', { href, textContent: t, ariaLabel: `${p.name}: ${t}` }))))))))
const end = el('section', { id: 'hire', className: 'stop end' }, el('div', { className: 'pin' }, el('div', { className: 'words' }, el('h2', { textContent: 'hire me lol' }), el('p', { textContent: 'You fell in. That circle is everything you passed.' }),
  el('p', { className: 'go' }, ...links([[me.email && `mailto:${me.email}`, me.email], [me.github, 'GitHub'], [me.resume, 'Résumé'], ['#top', 'Climb back out']])))))
main.append(hero, ...cards, list, end)
const sections = [hero, ...cards, list, end]

/* ---------- menu ---------- */

const motionButton = el('button', { type: 'button', onclick: () => setStill(!still) })
const labels = () => { motionButton.textContent = `Motion ${still ? 'off' : 'on'}`; document.body.classList.toggle('still', still) }
$('#home').textContent = `${me.first} ${me.last}`
$('#menu').append(el('a', { href: '#projects', textContent: 'Projects' }), ...(me.resume ? [el('a', { href: me.resume, textContent: 'Résumé' })] : []), el('a', { href: '#hire', textContent: 'hire me lol' }))
$('#quiet').append(motionButton)
labels()

/* ---------- scrolling through the galaxy ---------- */

let marks: { top: number; hold: number }[] = [], target = 0, s = 0, shown = -1, step = -1
let view: View = viewAt(0, innerWidth, innerHeight)
/** Each project is a film of six beats. Scrolling picks the beat, and the film plays up to it by itself. */
const BEATS = 6, film = { to: 0, now: 0 }

function measure() { marks = sections.map(e => ({ top: e.offsetTop, hold: Math.max(0, e.offsetHeight - innerHeight) })) }

function scrolled() {
  const p = placeOf(scrollY, marks), i = p.stop
  target = still ? (i === sections.length - 1 ? LAST : i) : p.s; film.to = Math.min(BEATS, Math.floor(p.read * BEATS) + 1); dirty = true
  hero.style.setProperty('--gone', String(Math.min(1, p.s * 2.4)))
  if (i !== shown) {
    shown = i; step = -1; film.now = p.read > 0.5 ? BEATS : 0; if (!film.now) relics?.play(i - 1)?.reset() // coming back from below, the film has already played
    sections.forEach((e, k) => e.classList.toggle('here', k === i))
  }
  end.classList.toggle('in', still || p.s > sections.length - 0.45)
  cards[i - 1]?.classList.toggle('leaving', p.leaving); caption()
}
/** Shows the words that belong to what the film is showing. */
function caption() {
  const card = cards[shown - 1], n = Math.min(BEATS, Math.max(1, Math.ceil(film.now))) - 1; if (!card || n === step) return
  step = n; card.classList.toggle('telling', n > 0)
  card.querySelectorAll('.step').forEach((e, k) => { e.classList.toggle('on', k === n); e.classList.toggle('past', k < n) })
}
addEventListener('scroll', scrolled, { passive: true })
// tabbing to a link brings its step into view
main.addEventListener('focusin', e => {
  const at = (e.target as Element).closest('.step'), card = at?.closest<HTMLElement>('.stop'); if (!at || !card || still || at.classList.contains('on')) return
  const all = [...card.querySelectorAll('.step')], m = marks[sections.indexOf(card)]
  scrollTo({ top: m.top + m.hold * (all.indexOf(at) + 0.5) / all.length, behavior: 'instant' }); scrolled(); film.now = film.to; caption()
})

/* ---------- touching the scene ---------- */

let playing = false // the visitor is holding part of a film
const reach = (e: { clientX: number; clientY: number }, grab: boolean) => relics!.touch(shown - 1, e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2, grab)
// a finger on something you can play with moves that; anywhere else it scrolls
canvas.addEventListener('touchstart', e => { if (relics?.waiting && reach(e.touches[0], true)) e.preventDefault() }, { passive: false })

function pluck(i: number, force = 0.62) { gravity?.pluck(i, still ? 0 : force); dirty = true }
// Drag the galaxy or an object to turn it, or the black hole to tilt it. Up and down still scrolls on touch screens.
const tilt = { vx: 0, vy: 0 }, turn = { v: 0 }
let held: { x: number; y: number } | null = null, over = -1
const onRelic = () => shown >= 1 && shown <= STRINGS
canvas.onpointerdown = e => {
  const part = relics?.waiting && reach(e, true)
  if (part) { playing = true; canvas.setPointerCapture(e.pointerId); canvas.classList.add('held'); relics!.play(shown - 1)!.down?.(part); return }
  const string = stringAt(e.clientX, e.clientY, view, e.pointerType === 'mouse' ? 0.35 : 0.7)
  held = { x: e.clientX, y: e.clientY }; canvas.setPointerCapture(e.pointerId)
  if (string >= 0) pluck(string); canvas.classList.add('held')
}
canvas.onpointermove = e => {
  const play = relics?.play(shown - 1)
  if (playing || (play && relics!.waiting && play.follows && e.pointerType === 'mouse')) { const p = reach(e, false); if (p) play!.move?.(p); if (playing) return }
  canvas.classList.toggle('hot', !!relics?.waiting && e.pointerType === 'mouse' && !!reach(e, true))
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
  if (playing) relics?.play(shown - 1)?.up?.()
  playing = false; held = null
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
  const g = gravity!, r = relics!, raw = Math.max(0, ms - last) / 1000, dt = still ? 0 : Math.min(raw, 0.05); last = ms; clock += dt; rested += dt

  // follow the scroll with some weight, and settle exactly so the picture can sharpen
  s += (target - s) * (still ? 1 : 1 - Math.exp(-dt * 6)); if (Math.abs(target - s) < 0.0006) s = target
  // once we are there, a beat takes about two and a half seconds, and hurries when the scroll is further ahead
  const part = still ? undefined : r.play(shown - 1), stop = part && film.to === part.beat + 1 ? part.until() : Infinity, upTo = Math.min(film.to, stop)
  r.waiting = stop < Infinity && Math.abs(s - shown) < 0.05 && film.now > stop - 0.02
  const act = cards[shown - 1]?.querySelector<HTMLButtonElement>('.act'); if (act) { act.hidden = !r.waiting; if (part) { act.textContent = part.label; cards[shown - 1].classList.toggle('quiet', stop < part.beat + 0.5) } } // the caption is the answer, so it comes after
  const left = Math.abs(s - shown) < 0.3 ? upTo - film.now : 0, most = dt * (playing ? 1.6 : 0.4) * Math.max(1, left * left * 1.5); film.now += Math.min(most, Math.max(-most * 2.5, left)); caption()
  if (!held && !still) {
    if (Math.abs(tilt.vx) + Math.abs(tilt.vy) > 0.0004) { tilt.vx *= Math.exp(-dt * 3); tilt.vy *= Math.exp(-dt * 3); lean(tilt.vx, tilt.vy) } else tilt.vx = tilt.vy = 0
    turn.v *= Math.exp(-dt * 2.5); r.spin += turn.v
    if (rested > 2.5 || shown) { const k = Math.exp(-dt * 1.1); g.tilt.x *= k; g.tilt.y *= k; if (Math.hypot(g.tilt.x, g.tilt.y) < 0.004) g.tilt.x = g.tilt.y = 0 }
  }
  view = g.view = viewAt(s, innerWidth, innerHeight)
  g.dim = 1 - 0.88 * Math.max(0, 1 - Math.abs(s - LAST + 2) * 1.7) // the list is for reading
  r.update(s, shown, still ? BEATS : film.now, clock, dt, view)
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
    else if (avg > 0.12) setStill(true)
  }
}

/** The page is much shorter with motion off, so stay with the section being read. */
function setStill(on: boolean) { const i = shown; still = on; labels(); measure(); if (i > 0) scrollTo({ top: marks[i].top, behavior: 'instant' }); layout() }

let wide = 0
function layout() {
  // phones resize whenever their address bar slides away; only the picture needs to follow that
  const turned = wide !== innerWidth; wide = innerWidth
  gravity?.resize(innerWidth, innerHeight); relics?.place(innerWidth, innerHeight); measure(); scrolled()
  if (turned || still) s = target
}
addEventListener('resize', layout)
document.addEventListener('visibilitychange', () => { if (!document.hidden) wake() })
calm.addEventListener('change', () => setStill(calm.matches))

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
