import '@fontsource/redaction-35/latin-400.css'
import '@fontsource/redaction/latin-400.css'
import '@fontsource/schibsted-grotesk/latin-400.css'
import '@fontsource/schibsted-grotesk/latin-700.css'
import '@fontsource/commit-mono/latin-400.css'
import './style.css'
import { me, projects, type Project } from './content.ts'
import { play, setSound } from './sound.ts'
import { placeOf } from './descent.ts'
import { LAST, STRING_Z, STRINGS, project, stringAt, stringX, viewAt, type View } from './scene/world.ts'
import type { Gravity } from './scene/gravity.ts'
import type { Relics } from './scene/stage.ts'

const $ = <T extends Element = HTMLElement>(s: string) => document.querySelector<T>(s)!
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}, ...kids: (Node | string)[]) => {
  const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n
}
const canvas = $<HTMLCanvasElement>('#scene'), main = $('main'), tie = $('#tie path'), knot = $('#tie circle')
const calm = matchMedia('(prefers-reduced-motion: reduce)')
let gravity: Gravity | undefined, relics: Relics | undefined
let still = calm.matches, dirty = true, sound = false

/* ---------- the words, in reading order ---------- */

const stops = projects.slice(0, STRINGS)
const links = (a: [string | undefined, string][]) => a.filter(([href]) => href).map(([href, textContent], i) => el('a', { href: href!, textContent, className: i ? '' : 'button' }))
const ROWS: [keyof Project, string][] = [['problem', 'The problem'], ['part', 'My part'], ['how', 'How it works'], ['hard', 'What was hard'], ['change', 'What I’d change']]

const tags = stops.map(p => el('a', { href: '#' + p.id, textContent: p.name }))
const hero = el('section', { className: 'stop hero' }, el('div', { className: 'pin' },
  el('h1', {}, me.first + ' ', el('span', { textContent: me.last })),
  el('div', { className: 'intro' }, el('p', { textContent: me.intro }), el('a', { className: 'button', href: '#hire', textContent: 'hire me lol' })),
  el('nav', { className: 'strings', ariaLabel: 'Projects on the strings' }, ...tags),
  el('p', { className: 'cue', textContent: 'scroll to fall in' })))

const cards = stops.map((p, i) => {
  const rows = ROWS.filter(([k]) => p[k]), last = links([[p.live, 'Open the live demo'], [p.code, 'Code on GitHub']])
  const steps = [...rows.map(([k, t]) => el('div', { className: 'step' }, el('h3', { textContent: t }), el('p', { textContent: p[k]! }))), ...(last.length ? [el('div', { className: 'step go' }, ...last)] : [])]
  const s = el('section', { id: p.id, className: 'stop project ' + (i % 2 ? 'right' : 'left') }, el('div', { className: 'pin' }, el('div', { className: 'words' },
    el('p', { className: 'tag', textContent: p.tag }), el('h2', { textContent: p.name }), el('div', { className: 'steps' }, el('div', {}, ...steps)))))
  s.style.setProperty('--steps', String(steps.length))
  return s
})
const list = el('section', { id: 'projects', className: 'stop list' }, el('div', { className: 'pin' }, el('h2', { textContent: 'Everything so far' }),
  el('ul', {}, ...projects.map((p, i) => el('li', {}, el('h3', {}, i < STRINGS ? el('a', { href: '#' + p.id, textContent: p.name }) : p.name), el('p', { textContent: i < STRINGS ? p.tag : p.how ?? p.tag }),
    el('p', { className: 'go' }, ...[[p.live, 'Live'], [p.code, 'Code']].filter(([h]) => h).map(([href, t]) => el('a', { href, textContent: t, ariaLabel: `${p.name}: ${t}` }))))))))
const end = el('section', { id: 'hire', className: 'stop end' }, el('div', { className: 'pin' }, el('div', { className: 'words' }, el('p', { className: 'tag', textContent: 'you fell in. that circle is everything you passed' }), el('h2', { textContent: 'hire me lol' }),
  el('p', { className: 'go' }, ...links([[me.email && `mailto:${me.email}`, me.email], [me.github, 'GitHub'], [me.resume, 'Résumé'], ['#top', 'Climb back out']])))))
main.append(hero, ...cards, list, end)
const sections = [hero, ...cards, list, end]

/* ---------- menu, and the string that shows how deep you are ---------- */

const motionButton = el('button', { type: 'button', onclick: () => { still = !still; labels(); layout() } })
const soundButton = el('button', { type: 'button', onclick: async () => { sound = !sound; await setSound(sound); labels(); if (sound) stops.forEach((_, i) => setTimeout(() => pluck(i), i * 55)) } })
const labels = () => { motionButton.textContent = `Motion: ${still ? 'off' : 'on'}`; soundButton.textContent = `Sound: ${sound ? 'on' : 'off'}`; document.body.classList.toggle('still', still) }
$('#home').append(me.first, el('span', { textContent: ' ' + me.last }))
$('#menu').append(el('a', { href: '#projects', textContent: 'Projects' }), ...(me.resume ? [el('a', { href: me.resume, textContent: 'Résumé' })] : []), el('a', { href: me.github, textContent: 'GitHub', className: 'wide' }), soundButton, motionButton)
labels()
const reading = el('span', { ariaHidden: 'true' }), frets = [...stops.map(p => [p.id, p.name]), ['projects', 'Everything so far'], ['hire', 'hire me lol']].map(([id, name]) => el('a', { href: '#' + id }, el('span', { textContent: name })))
$('#depth').append(...frets, reading)

/* ---------- scrolling down the neck ---------- */

let marks: { top: number; hold: number }[] = [], target = 0, s = 0, shown = -1, step = -1, ring = 0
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
    frets.forEach((a, k) => { if (k === i - 1) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current') })
    if (i >= 1 && i <= STRINGS) pluck(i - 1); ring = 1
  }
  end.classList.toggle('in', still || p.s > sections.length - 0.45)
  const card = cards[i - 1]; if (!card) return
  card.classList.toggle('leaving', p.leaving)
  // one thing at a time: the name first, then each row arrives from further in and the last one passes you by
  const all = [...card.querySelectorAll('.step')], n = Math.min(all.length, Math.floor(p.read * (all.length + 1)))
  if (n !== step) {
    step = n; ring = 1
    all.forEach((e, k) => { e.classList.toggle('on', k === n - 1); e.classList.toggle('past', k < n - 1) })
    card.classList.toggle('reading', n > 0)
  }
}
addEventListener('scroll', scrolled, { passive: true })
// tabbing to a link brings its step into view
main.addEventListener('focusin', e => {
  const at = (e.target as Element).closest('.step'), card = at?.closest<HTMLElement>('.stop'); if (!at || !card || still || at.classList.contains('on')) return
  const all = [...card.querySelectorAll('.step')], m = marks[sections.indexOf(card)]
  scrollTo({ top: m.top + m.hold * (all.indexOf(at) + 1.5) / (all.length + 1), behavior: 'instant' })
})

/** Hang each label on its string. Upright screens line them up in a row to swipe instead (see style.css). */
function placeTags() {
  const v = viewAt(0, innerWidth, innerHeight), m = 24
  tags.forEach((a, i) => {
    a.style.translate = ''; if (v.w <= v.h) return
    for (let y = -18.6; y < -5; y += 0.05) { // walk along the string until the label fits on the screen
      const [x, py] = project([stringX(i), y, STRING_Z], v) ?? [0, 0], w = a.offsetWidth, h = a.offsetHeight
      if (py < v.h - h - 26 && x > m && x < v.w - m && py > 0) { a.style.translate = `${Math.round(Math.min(Math.max(x - (i < 2 ? 0 : w / 2), m), v.w - w - m))}px ${Math.round(py)}px`; break }
    }
  })
}

/** A string from the words to the object they are about. It rings whenever the words change. */
function drawTie(t: number) {
  const words = cards[shown - 1]?.querySelector<HTMLElement>('.words'), at = relics?.spot, on = !!words && !!at && !still && !cards[shown - 1].classList.contains('leaving') && innerWidth > innerHeight
  $('#tie').classList.toggle('on', on); if (!on) return
  const b = words!.getBoundingClientRect(), right = shown % 2 === 0, x0 = right ? b.left : b.right, y0 = b.top + 34, x1 = at![0] + (right ? 1 : -1) * innerHeight * 0.17, y1 = at![1] - innerHeight * 0.05, n = 40
  const L = Math.hypot(x1 - x0, y1 - y0) || 1, a = ring * 16 * Math.cos(t * 38)
  tie.setAttribute('d', 'M' + Array.from({ length: n + 1 }, (_, i) => { const k = i / n, o = Math.sin(k * Math.PI * 2) * a; return `${(x0 + (x1 - x0) * k - (y1 - y0) / L * o).toFixed(1)} ${(y0 + (y1 - y0) * k + (x1 - x0) / L * o).toFixed(1)}` }).join('L'))
  knot.setAttribute('cx', String(x1)); knot.setAttribute('cy', String(y1))
}

/* ---------- touching the scene ---------- */

function pluck(i: number, force = 0.62) { gravity?.pluck(i, still ? 0 : force); play(i, 0.4 + force); dirty = true }
tags.forEach((a, i) => {
  a.onpointerenter = a.onfocus = () => { gravity?.light(i); pluck(i) }
  a.onpointerleave = a.onblur = () => { gravity?.light(-1); dirty = true }
})

// Drag an object to turn it, or the black hole to tilt it. Up and down still scrolls on touch screens.
const tilt = { vx: 0, vy: 0 }, turn = { v: 0 }
let held: { x: number; y: number; string: number; moved: number } | null = null, over = -1
const onRelic = () => shown >= 1 && shown <= STRINGS
canvas.onpointerdown = e => {
  const string = stringAt(e.clientX, e.clientY, view, e.pointerType === 'mouse' ? 0.35 : 0.7)
  held = { x: e.clientX, y: e.clientY, string, moved: 0 }; canvas.setPointerCapture(e.pointerId)
  if (string >= 0) pluck(string); canvas.classList.add('held')
}
canvas.onpointermove = e => {
  const i = stringAt(e.clientX, e.clientY, view)
  if (!held && i !== over) { over = i; gravity?.light(i); dirty = true; canvas.classList.toggle('string', i >= 0 && !shown); tags.forEach((a, k) => a.classList.toggle('lit', k === i)); if (i >= 0) pluck(i, Math.min(0.7, 0.2 + Math.hypot(e.movementX, e.movementY) * 0.03)) }
  if (!held) return
  const dx = e.clientX - held.x, dy = e.clientY - held.y; held.x = e.clientX; held.y = e.clientY; held.moved += Math.hypot(dx, dy)
  if (onRelic()) { turn.v = dx * 0.009; if (relics) relics.spin += turn.v } else if (gravity) { tilt.vx = -dx * 0.0035; tilt.vy = dy * 0.0035; lean(tilt.vx, tilt.vy) }
  rested = 0; dirty = true
}
canvas.onpointerup = canvas.onpointercancel = e => {
  canvas.classList.remove('held')
  if (held && held.moved < 10 && e.type === 'pointerup' && !shown && stops[held.string]) location.hash = stops[held.string].id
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
  const g = gravity!, r = relics!, raw = (ms - last) / 1000, dt = still ? 0 : Math.min(raw, 0.05); last = ms; clock += dt; rested += dt; ring *= Math.exp(-dt * 2.6)

  // follow the scroll with some weight, and settle exactly so the picture can sharpen
  s += (target - s) * (still ? 1 : 1 - Math.exp(-dt * 6)); if (Math.abs(target - s) < 0.0006) s = target
  readAt.now += (readAt.to - readAt.now) * (still ? 1 : 1 - Math.exp(-dt * 7))
  if (!held && !still) {
    if (Math.abs(tilt.vx) + Math.abs(tilt.vy) > 0.0004) { tilt.vx *= Math.exp(-dt * 3); tilt.vy *= Math.exp(-dt * 3); lean(tilt.vx, tilt.vy) } else tilt.vx = tilt.vy = 0
    turn.v *= Math.exp(-dt * 2.5); r.spin += turn.v
    if (rested > 2.5 || shown) { const k = Math.exp(-dt * 1.1); g.tilt.x *= k; g.tilt.y *= k; if (Math.hypot(g.tilt.x, g.tilt.y) < 0.004) g.tilt.x = g.tilt.y = 0 }
  }
  view = g.view = viewAt(s, innerWidth, innerHeight)
  g.foot.set(...r.update(s, still ? 1 : readAt.now, clock, view))
  g.render(clock, dt)
  if (still) g.render(clock, 0) // a second pass at full sharpness
  g.objects(r.scene, r.camera)
  drawTie(clock); reading.textContent = `${Math.hypot(...view.at).toFixed(1)} r`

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
  if (turned) placeTags(); if (turned || still) s = target
}
addEventListener('resize', layout)
document.addEventListener('visibilitychange', () => { if (!document.hidden) wake() })
calm.addEventListener('change', () => { still = calm.matches; labels(); layout() })

layout()
if (location.hash.length > 1) document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: 'instant' }) // the sections did not exist when the browser first looked
scrolled(); s = target
document.fonts.ready.then(() => { placeTags(); measure(); scrolled() })

// The picture is already there; the live scene fades in over it, or never does and everything still reads.
;(async () => {
  try {
    const { start } = await import('./scene/start.ts')
    ;({ gravity, relics } = await start(canvas, matchMedia('(pointer: coarse)').matches ? 0.9e6 : 2.2e6))
    canvas.addEventListener('webglcontextlost', () => canvas.classList.remove('on'))
    canvas.addEventListener('webglcontextrestored', () => { layout(); canvas.classList.add('on') })
    layout(); wake(); requestAnimationFrame(() => canvas.classList.add('on'))
  } catch (e) { console.warn('Showing the still picture instead of the live scene.', e) }
  document.documentElement.dataset.ready = '1'
})()
