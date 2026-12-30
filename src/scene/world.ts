// Measurements of the world, in units of the black hole's own radius. z is up, the hole sits at 0,0,0.
export const CAMERA = [2.6, -20.5, -1.25] as const
export const LOOK_AT = [-0.9, 0, -0.75] as const
export const BOARD_Z = -3.5
export const STRING_Z = BOARD_Z + 0.3
export const HALF_WIDTH = 6.6
export const STRINGS = 6
export const stringX = (i: number) => (i - 2.5) * 2.05

type V3 = readonly [number, number, number]
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
export const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const unit = (a: V3): V3 => { const l = Math.hypot(...a); return [a[0] / l, a[1] / l, a[2] / l] }
export const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]

export const FORWARD = unit(sub(LOOK_AT, CAMERA))
export const RIGHT = unit(cross(FORWARD, [0, 0, 1]))
export const UP = cross(RIGHT, FORWARD)

/** Framing: `fov` is the picture's width at distance 1, `cx`/`cy` push the hole off centre (fractions of width). */
export type View = { w: number; h: number; fov: number; cx: number; cy: number }

/** Wide screens keep a constant height of world in view, narrow ones a constant width. */
export function fovFor(aspect: number) {
  if (aspect >= 1.5) return 0.765 * aspect
  const t = Math.max(0, (aspect - 0.46) / 1.04)
  return 0.66 + t * (0.765 * 1.5 - 0.66)
}

/** World point to CSS pixels. Straight lines only: right for things in front of the hole. */
export function project(p: V3, v: View): [number, number] {
  const d = sub(p, CAMERA), z = dot(d, FORWARD)
  return [((dot(d, RIGHT) / z / v.fov) + 0.5 + v.cx) * v.w, v.h / 2 - ((dot(d, UP) / z / v.fov) + v.cy) * v.w]
}

/** CSS pixel to the point it shows on a flat plane at height `z`, or null when it points above the horizon. */
export function onPlane(x: number, y: number, z: number, v: View): [number, number] | null {
  const a = (x / v.w - 0.5 - v.cx) * v.fov, b = ((v.h / 2 - y) / v.w - v.cy) * v.fov
  const d = [0, 1, 2].map(k => FORWARD[k] + a * RIGHT[k] + b * UP[k])
  if (d[2] > -1e-3) return null
  const t = (z - CAMERA[2]) / d[2]
  return [CAMERA[0] + t * d[0], CAMERA[1] + t * d[1]]
}

/** Which string is under this pixel? -1 for none. `slack` is extra reach in world units, for fingers. */
export function stringAt(x: number, y: number, v: View, slack = 0.35) {
  const q = onPlane(x, y, STRING_Z, v)
  if (!q || q[1] > -4) return -1
  const i = Math.round(q[0] / 2.05 + 2.5)
  return i >= 0 && i < STRINGS && Math.abs(q[0] - stringX(i)) < slack ? i : -1
}
