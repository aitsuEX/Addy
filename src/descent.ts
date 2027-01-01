/** Where the scroll has got to. `s` is the place on the way down: it creeps while a stop is held on screen and
    travels between stops. `read` is how far through the held stop's words, `leaving` is true once we set off for the next. */
export function placeOf(y: number, marks: { top: number; hold: number }[]) {
  const CREEP = 0.16
  let i = 0; while (i < marks.length - 1 && y >= marks[i + 1].top) i++
  const { top, hold } = marks[i], past = y - top, read = hold ? Math.min(1, Math.max(0, past / hold)) : 0
  if (i === marks.length - 1) return { s: i + read, stop: i, read, leaving: false } // the last stop is the fall itself
  const gap = marks[i + 1].top - top - hold, t = gap > 0 ? Math.min(1, Math.max(0, (past - hold) / gap)) : 0, creep = i && hold ? CREEP * read : 0
  const travel = t * t * (3 - 2 * t), stop = t > 0.55 ? i + 1 : i
  return { s: i + creep + (1 - creep) * travel, stop, read: stop === i ? read : 0, leaving: stop === i && t > 0.06 }
}
