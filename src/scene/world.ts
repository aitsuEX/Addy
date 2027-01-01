// Measurements of the world, in units of the black hole's own radius. z is up, the hole sits at 0,0,0.
export const BOARD_Z = -3.5
export const STRING_Z = BOARD_Z + 0.3
export const STRINGS = 6
export const stringX = (i: number) => (i - 2.5) * 2.05

export type V3 = [number, number, number]
export const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const unit = (a: V3): V3 => { const l = Math.hypot(...a); return [a[0] / l, a[1] / l, a[2] / l] }
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]

/** Where we stand and look. `fov` is the picture's width at distance 1. */
export type View = { w: number; h: number; fov: number; at: V3; right: V3; up: V3; fwd: V3 }

/** Wide screens keep a constant height of world in view, narrow ones a constant width. */
export function fovFor(aspect: number) {
  if (aspect >= 1.5) return 0.765 * aspect
  const t = Math.max(0, (aspect - 0.46) / 1.04)
  return 0.66 + t * (0.765 * 1.5 - 0.66)
}

/* The way down: [where we stand], [which way we look]. Six project stops sit between the opening and the list;
   after the list we fall in, turn round, and see everything we passed squeezed into one circle of sky. */
const DOWN: [V3, V3][] = [
  [[2.6, -20.5, -1.25], [-3.5, 20.5, 0.5]],
  [[-1.3, -17.6, -1.7], [1.6, 17.6, 0.5]],
  [[1.5, -15.3, -1.75], [-1.9, 15.3, 0.7]],
  [[-1.3, -13, -1.85], [1.5, 13, 0.8]],
  [[1.3, -10.9, -1.95], [-1.5, 10.9, 0.9]],
  [[-1, -9, -2.05], [1, 9, 1]],
  [[0.9, -7.3, -2.1], [-0.9, 7.3, 1.1]],
  [[0, -5.4, -1.9], [0, 5.4, 1.3]],
  [[0, -2, -0.4], [-0.5, 1, 0.1]],
  [[0, -1.016, 0], [0.22, -1, 0]],
]
export const LAST = DOWN.length - 1

/** The view `s` stops down (0 is the opening, LAST is inside), smooth in between. */
export function viewAt(s: number, w: number, h: number): View {
  const c = Math.min(LAST, Math.max(0, s)), i = Math.min(LAST - 1, Math.floor(c)), t = c - i
  const upright = w <= h
  const key = (k: number, j: 0 | 1) => { if (upright && j && k >= LAST) return unit([0, -1, -0.24]); const a = DOWN[Math.min(LAST, Math.max(0, k))][j]; return j ? unit(a) : a }
  const curve = (j: 0 | 1) => [0, 1, 2].map(n => { // Catmull-Rom
    const [a, b, d, e] = [key(i - 1, j)[n], key(i, j)[n], key(i + 1, j)[n], key(i + 2, j)[n]]
    return b + 0.5 * t * (d - a + t * (2 * a - 5 * b + 4 * d - e + t * (3 * (b - d) + e - a)))
  }) as V3
  const fwd = unit(curve(1)), right = unit(cross(fwd, [0, 0, 1]))
  return { w, h, fov: fovFor(w / h), at: curve(0), fwd, right, up: cross(right, fwd) }
}

/** World point to CSS pixels, or null behind us. Straight lines only: right for things in front of the hole. */
export function project(p: V3, v: View): [number, number] | null {
  const d: V3 = [p[0] - v.at[0], p[1] - v.at[1], p[2] - v.at[2]], z = dot(d, v.fwd)
  return z < 0.05 ? null : [(dot(d, v.right) / z / v.fov + 0.5) * v.w, v.h / 2 - dot(d, v.up) / z / v.fov * v.w]
}

/** The point `far` ahead that shows up at `a`, `b` (fractions of the width, from the middle of the screen). */
export const ahead = (v: View, a: number, b: number, far: number) =>
  [0, 1, 2].map(k => v.at[k] + far * (v.fwd[k] + v.fov * (a * v.right[k] + b * v.up[k]))) as V3

/** CSS pixel to the point it shows on a flat plane at height `z`, or null when it points above the horizon. */
export function onPlane(x: number, y: number, z: number, v: View): [number, number] | null {
  const d = ahead({ ...v, at: [0, 0, 0] }, x / v.w - 0.5, (v.h / 2 - y) / v.w, 1)
  if (d[2] > -1e-3) return null
  const t = (z - v.at[2]) / d[2]
  return t < 0 ? null : [v.at[0] + t * d[0], v.at[1] + t * d[1]]
}

/** Which string is under this pixel? -1 for none. `slack` is extra reach in world units, for fingers. */
export function stringAt(x: number, y: number, v: View, slack = 0.35) {
  const q = onPlane(x, y, STRING_Z, v)
  if (!q || q[1] > -4) return -1
  const i = Math.round(q[0] / 2.05 + 2.5)
  return i >= 0 && i < STRINGS && Math.abs(q[0] - stringX(i)) < slack ? i : -1
}
