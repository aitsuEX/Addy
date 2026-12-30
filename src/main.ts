import '@fontsource/redaction-35/latin-400.css'
import '@fontsource/redaction/latin-400.css'
import '@fontsource/schibsted-grotesk/latin-400.css'
import '@fontsource/schibsted-grotesk/latin-700.css'
import '@fontsource/commit-mono/latin-400.css'
import './style.css'
import { lines, me, projects, type Project } from './content.ts'
import { play, setSound } from './sound.ts'
import { STRING_Z, STRINGS, fovFor, project, stringAt, stringX, type View } from './scene/world.ts'
import type { Gravity } from './scene/gravity.ts'
import type { Character, Mood } from './scene/character.ts'

const $ = <T extends Element = HTMLElement>(s: string) => document.querySelector<T>(s)!
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}, ...kids: (Node | string)[]) => {
  const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n
}
const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)]
const canvas = $<HTMLCanvasElement>('#scene'), say = $('#say'), panel = $('#panel'), sheet = $('#sheet'), wave = $<SVGSVGElement>('#wave')
const upright = () => innerWidth <= innerHeight

let gravity: Gravity | undefined, fret: Character | undefined
let still = matchMedia('(prefers-reduced-motion: reduce)').matches, dirty = true, sound = false
let open = '' // '' is the opening screen, otherwise a project id, 'projects' or 'hire'

/* ---------- words on the page ---------- */

$('#name').append(me.first + ' ', el('span', { textContent: me.last }))
$('#intro').append(el('p', { textContent: me.intro }), el('a', { className: 'button', href: '#hire', textContent: 'hire me lol' }))

const motionButton = el('button', { type: 'button', onclick: () => { still = !still; dirty = true; labels(); if (!still) wake() } })
const soundButton = el('button', { type: 'button', onclick: async () => {
  sound = !sound; await setSound(sound); labels()
  speak(pick(sound ? lines.soundOn : lines.soundOff)); if (sound) strum()
} })
const labels = () => { motionButton.textContent = `Motion: ${still ? 'off' : 'on'}`; soundButton.textContent = `Sound: ${sound ? 'on' : 'off'}` }
labels()
const back = el('a', { href: '#', textContent: 'Back to the strings', hidden: true })
const links = [el('a', { href: '#projects', textContent: 'Projects' }), ...(me.resume ? [el('a', { href: me.resume, textContent: 'Résumé' })] : []), el('a', { href: me.github, textContent: 'GitHub' })]
$('#menu').append(back, ...links, soundButton, motionButton)
links.forEach(l => { l.className = 'extra' })

const tags = projects.slice(0, STRINGS).map((p, i) => {
  const a = el('a', { href: '#' + p.id, textContent: p.name })
  a.onpointerenter = a.onfocus = () => { gravity?.light(i); pluck(i) }
  a.onpointerleave = a.onblur = () => { gravity?.light(-1); dirty = true }
  return a
})
$('#strings').append(...tags)

const ROWS: [keyof Project, string][] = [['problem', 'The problem'], ['part', 'My part'], ['how', 'How it works'], ['hard', 'What was hard'], ['change', 'What I’d change']]
const heading = (textContent: string) => el('h2', { id: 'title', textContent })
const tag = (textContent: string) => el('p', { className: 'tag', textContent })
const go = (a: [string | undefined, string][]) => el('div', { className: 'go' }, ...a.filter(([href]) => href).map(([href, textContent], i) => el('a', { href: href!, textContent, className: i ? '' : 'button' })))

function fill(id: string) {
  if (id === 'projects') {
    sheet.replaceChildren(tag('everything so far'), heading('Projects'), el('ul', { className: 'list' }, ...projects.map(p => el('li', {}, el('a', { href: '#' + p.id }, el('b', { textContent: p.name }), el('small', { textContent: p.tag }))))))
  } else if (id === 'hire') {
    sheet.replaceChildren(tag('for interviews'), heading('Hire me lol'),
      el('p', { textContent: 'Start with one project, then read its code.' }),
      go([[me.email && `mailto:${me.email}`, me.email], [me.github, 'GitHub'], [me.resume, 'Résumé'], ['#projects', 'All projects']]))
  } else {
    const i = projects.findIndex(p => p.id === id), p = projects[i], rows = ROWS.filter(([k]) => p[k])
    sheet.replaceChildren(tag((i < STRINGS ? `string ${i + 1} of ${STRINGS} / ` : '') + p.tag), heading(p.name),
      el('dl', {}, ...rows.flatMap(([k, t]) => [el('dt', { textContent: t }), el('dd', { textContent: p[k]! })])),
      go([[p.live, 'Open the live demo'], [p.code, 'Code on GitHub'], ['#' + projects[(i + 1) % projects.length].id, 'Next one']]))
  }
}

/* ---------- the character's voice ---------- */

let hush = 0, idle = 0
function speak(text: string, mood: Mood = 'idle') {
  say.classList.add('quiet'); clearTimeout(hush); clearTimeout(idle)
  hush = window.setTimeout(() => { say.textContent = text; say.classList.remove('quiet'); placeBubble() }, still ? 0 : 160)
  fret?.feel(mood); fret?.say(0.5 + text.length * 0.045); dirty = true
  idle = window.setTimeout(() => { if (!open && !document.hidden) speak(pick(lines.idle), 'wave') }, 40000)
}
let lastQuip = 0
const quip = (a: string[], mood: Mood) => { if (performance.now() - lastQuip > 6000) { lastQuip = performance.now(); speak(pick(a), mood) } }

/* ---------- framing ---------- */

// where the view and the character are, and where they are heading
const now = { cx: 0, cy: 0, zoom: 1, x: 0, y: 0, face: 0.66 }
const goal = { ...now }
const view: View = { w: 1, h: 1, fov: 1, cx: 0, cy: 0 }
const aim = (o: typeof now): View => ({ w: innerWidth, h: innerHeight, fov: fovFor(innerWidth / innerHeight) * o.zoom, cx: o.cx, cy: o.cy })

function setGoal(jump: boolean) {
  const tall = upright()
  Object.assign(goal, !open ? { cx: 0, cy: 0, zoom: 1, face: 0.66 } : tall ? { cx: 0, cy: 0.27 * innerHeight / innerWidth, zoom: 0.95, face: 0.66 } : { cx: 0.15, cy: 0.02, zoom: 0.8, face: -0.5 })
  if (fret) { const [x, y] = fret.spot(aim(goal), open && !tall ? 0.4 : tall ? -0.22 : -0.27, tall ? -11.5 : -13.2); goal.x = x; goal.y = y }
  if (jump || still) Object.assign(now, goal)
  dirty = true
}

/** Wide screens hang each label on its string. Upright ones line them up in a row to swipe (see style.css). */
function placeTags() {
  const v = aim({ ...now, cx: 0, cy: 0, zoom: 1 }), m = 24
  tags.forEach((a, i) => {
    if (upright()) { a.style.translate = ''; return }
    const w = a.offsetWidth, h = a.offsetHeight
    // walk along the string from the player's end until the label fits on the screen
    for (let y = -18.6; y < -5; y += 0.05) {
      const [px, py] = project([stringX(i), y, STRING_Z], v)
      if (py < v.h - h - 26 && px > m && px < v.w - m) {
        const x = px - (i < 2 ? 0 : i === 2 ? w : w / 2) // the third stays clear of the character's feet
        a.style.translate = `${Math.round(Math.min(Math.max(x, m), v.w - w - m))}px ${Math.round(py)}px`; break
      }
    }
  })
}

function placeBubble() {
  const w = say.offsetWidth, h = say.offsetHeight, tall = upright(), left = !!open && !tall
  say.classList.toggle('left', left)
  let x: number, y: number
  if (open && tall) { x = innerWidth - w - 16; y = innerHeight * 0.4 - h - 22 }
  else {
    const [mx, my] = fret ? fret.mouth(view, left) : [innerWidth * (tall ? 0.44 : 0.305), innerHeight * (tall ? 0.6 : 0.645)]
    x = left ? mx - w : mx; y = my - h
  }
  say.style.translate = `${Math.round(Math.min(Math.max(x, 12), innerWidth - w - 12))}px ${Math.round(Math.max(y, 60))}px`
  say.style.rotate = left ? '2deg' : '-2deg'
}

let ring = 0
function drawWave(t: number) {
  if (!open) return
  const tall = upright(), W = panel.offsetWidth, H = panel.offsetHeight, n = 48, amp = still ? (tall ? 12 : 34) : (tall ? 7 : 16) + ring * (tall ? 14 : 42)
  const edge = (k: number) => Array.from({ length: n + 1 }, (_, i) => { const s = Math.sin(3 * Math.PI * i / n) * amp * k; return tall ? `${(W * i / n).toFixed(1)},${(30 + s).toFixed(1)}` : `${(W + s).toFixed(1)},${(H * i / n).toFixed(1)}` }).join(' ')
  const live = still ? 1 : Math.cos(t * 14)
  if (!wave.firstChild) wave.innerHTML = '<polygon class="fill"/>' + '<polyline class="line"/>'.repeat(6)
  wave.children[0].setAttribute('points', tall ? `${edge(live)} ${W},${H + 40} 0,${H + 40}` : `0,0 ${edge(live)} 0,${H}`)
  ;[-1, -0.6, -0.2, 0.2, 0.6, live].forEach((k, i) => { const l = wave.children[i + 1]; l.setAttribute('points', edge(k)); l.setAttribute('opacity', i < 5 ? '.35' : '1'); l.setAttribute('stroke-width', i < 5 ? '1.5' : '3') })
}

/* ---------- moving between screens ---------- */

function route(first = false) {
  const id = location.hash.slice(1), next = id === 'projects' || id === 'hire' || projects.some(p => p.id === id) ? id : '', was = open
  open = next
  document.body.classList.toggle('open', !!open); panel.hidden = !open; back.hidden = !open
  if (open) {
    fill(open); sheet.scrollTop = 0; ring = 1
    const i = projects.findIndex(p => p.id === open)
    if (i >= 0 && i < STRINGS) pluck(i)
    if (!first || i >= 0) panel.focus({ preventScroll: true })
    speak(i < 0 ? pick(open === 'hire' ? lines.hire : lines.list) : projects[i].line ?? pick(lines.list), 'hype')
  } else if (first) speak(pick(lines.hello), 'wave')
  else { speak(pick(lines.back), 'wave'); (tags[projects.findIndex(p => p.id === was)] ?? links[0]).focus({ preventScroll: true }) }
  document.title = `${open === 'projects' ? 'Projects · ' : open === 'hire' ? 'Hire me · ' : open ? projects.find(p => p.id === open)!.name + ' · ' : ''}${me.first} ${me.last}`
  setGoal(first)
}
addEventListener('hashchange', () => route())
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return
  if (e.key === 'Escape' && open) location.hash = ''
  if (/^[1-6]$/.test(e.key)) pluck(+e.key - 1)
})

/* ---------- touching the scene ---------- */

let strums: number[] = []
function pluck(i: number, force = 0.62) {
  gravity?.pluck(i, still ? 0 : force); play(i, 0.4 + force); dirty = true
  strums = [...strums.filter(t => performance.now() - t < 1500), performance.now()]
  if (strums.length === 6 && !open) quip(lines.strum, 'hype')
}
const strum = () => { for (let i = 0; i < STRINGS; i++) setTimeout(() => pluck(i), i * 55) }

const tilt = { vx: 0, vy: 0 }
let held: { x: number; y: number; string: number; moved: number } | null = null, over = -1
canvas.onpointerdown = e => {
  const string = stringAt(e.clientX, e.clientY, view, e.pointerType === 'mouse' ? 0.35 : 0.9)
  held = { x: e.clientX, y: e.clientY, string, moved: 0 }; canvas.setPointerCapture(e.pointerId)
  if (string >= 0) pluck(string); else canvas.classList.add('held')
}
canvas.onpointermove = e => {
  fret?.lookAt(e.clientX, e.clientY, view); dirty = true
  const i = stringAt(e.clientX, e.clientY, view, held ? 0.9 : 0.35)
  if (!held || held.string >= 0) {
    if (i !== over) { over = i; gravity?.light(i); canvas.classList.toggle('string', i >= 0); tags.forEach((a, k) => a.classList.toggle('lit', k === i)); if (i >= 0) pluck(i, Math.min(0.7, 0.2 + Math.hypot(e.movementX, e.movementY) * 0.03)) }
    if (held) held.moved += Math.hypot(e.movementX, e.movementY)
    return
  }
  const dx = e.clientX - held.x, dy = e.clientY - held.y; held.x = e.clientX; held.y = e.clientY; held.moved += Math.hypot(dx, dy)
  if (gravity) { tilt.vx = -dx * 0.0035; tilt.vy = dy * 0.0035; nudge(tilt.vx, tilt.vy) }
  if (held.moved > 60) quip(lines.drag, 'whoa')
}
canvas.onpointerup = canvas.onpointercancel = e => {
  canvas.classList.remove('held')
  if (held && held.moved < 12 && e.type === 'pointerup') {
    const { string } = held
    if (string >= 0 && projects[string]) setTimeout(() => { location.hash = projects[string].id }, still ? 0 : 380)
    else if (fret?.contains(e.clientX, e.clientY, view)) { fret.feel('hype'); quip(lines.poke, 'hype') }
  }
  held = null
}
canvas.onkeydown = e => {
  const d = { ArrowLeft: [0.12, 0], ArrowRight: [-0.12, 0], ArrowUp: [0, -0.12], ArrowDown: [0, 0.12] }[e.key]
  if (d && gravity) { e.preventDefault(); nudge(d[0], d[1]); quip(lines.drag, 'whoa') }
}
function nudge(x: number, y: number) {
  const t = gravity!.tilt; t.x = Math.min(1.1, Math.max(-1.3, t.x + x)); t.y = Math.min(1, Math.max(-1.2, t.y + y)); rested = 0; dirty = true
}

/* ---------- the loop ---------- */

let last = 0, clock = 0, rested = 0, running = false, slow = { n: 0, sum: 0 }
function wake() { if (!running && gravity) { running = true; last = performance.now(); requestAnimationFrame(frame) } }

function frame(ms: number) {
  if (document.hidden) { running = false; return }
  requestAnimationFrame(frame)
  if (still && !dirty) return
  dirty = false
  const g = gravity!, raw = (ms - last) / 1000, dt = still ? 0 : Math.min(raw, 0.05); last = ms; clock += dt; rested += dt; ring *= Math.exp(-dt * 1.6)

  const k = 1 - Math.exp(-dt * 5.5)
  for (const n of Object.keys(now) as (keyof typeof now)[]) { now[n] += (goal[n] - now[n]) * k; if (Math.abs(goal[n] - now[n]) < 0.0008) now[n] = goal[n] }
  if (!held && !still) { // the disc drifts on a little, then settles back
    if (Math.abs(tilt.vx) + Math.abs(tilt.vy) > 0.0004) { tilt.vx *= Math.exp(-dt * 3); tilt.vy *= Math.exp(-dt * 3); const r = rested; nudge(tilt.vx, tilt.vy); rested = r } else tilt.vx = tilt.vy = 0
    if (rested > 2.5) { const s = Math.exp(-dt * 1.1); g.tilt.x *= s; g.tilt.y *= s; if (Math.hypot(g.tilt.x, g.tilt.y) < 0.004) g.tilt.x = g.tilt.y = 0 }
  }
  Object.assign(view, aim(now)); Object.assign(g.view, view)
  if (fret) { fret.stand(now.x, now.y, now.face); fret.frame(view); fret.update(clock, still ? 1 : dt); g.foot.copy(fret.foot) }
  g.render(clock, dt)
  if (still) g.render(clock, 0) // a second pass at full sharpness
  if (fret && !(open && upright())) g.renderer.render(fret.scene, fret.camera)
  placeBubble(); drawWave(clock)

  // too slow for this device? draw fewer pixels
  if (!still && raw < 0.5) { slow.n++; slow.sum += raw }
  if (slow.n === 50) {
    const avg = slow.sum / 50; slow = { n: 0, sum: 0 }
    if (avg > 0.04 && g.quality > 0.45) { g.quality *= 0.75; g.resize(innerWidth, innerHeight) }
    else if (avg > 0.09) { still = true; dirty = true; labels() }
  }
}

function layout() {
  gravity?.resize(innerWidth, innerHeight); setGoal(true); Object.assign(view, aim(now)); placeTags(); placeBubble(); drawWave(clock)
}
addEventListener('resize', layout)
document.addEventListener('visibilitychange', () => { if (!document.hidden) wake() })

route(true); layout(); document.fonts.ready.then(() => { placeTags(); placeBubble() })

// The picture is already there; the live scene fades in over it, or never does and everything still works.
;(async () => {
  try {
    const { start } = await import('./scene/start.ts')
    const s = await start(canvas, matchMedia('(pointer: coarse)').matches ? 0.9e6 : 2.2e6)
    gravity = s.gravity; fret = s.fret ?? undefined
    canvas.addEventListener('webglcontextlost', () => canvas.classList.remove('on'))
    canvas.addEventListener('webglcontextrestored', () => { layout(); canvas.classList.add('on') })
    layout(); wake(); fret?.feel('wave'); requestAnimationFrame(() => canvas.classList.add('on'))
  } catch (e) { console.warn('Showing the still picture instead of the live scene.', e) }
  document.documentElement.dataset.ready = '1'
})()
