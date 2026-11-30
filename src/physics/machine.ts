import type { MachinePart, SwingPart, Then } from '../levels/types'

/**
 * The timing and geometry of contraption parts, shared by the solver and the renderer, so what you
 * see move is exactly what the physics moved.
 */

/** Swing durations when a part does not give its own: a gate moves out of the way, a bat strikes. */
export const GATE_DUR = 0.55
export const BAT_DUR = 0.2
/** Section radius of a gate and of a bat. */
export const GATE_R = 0.2
export const BAT_R = 0.24
/** A domino: half its thickness (along its fall) and half its width (across it), and how long it takes to fall. */
export const DOMINO_HT = 0.17
export const DOMINO_HW = 0.62
export const DOMINO_FALL = 0.3
/** A ball has to hit a domino at least this hard to knock it over. */
export const DOMINO_KNOCK = 1.2
/** A chute: the lift up the tower takes this share of the ride; the track rolls at least this fast; the ride is never shorter than this. */
export const CHUTE_LIFT = 0.3
export const CHUTE_ROLL = 7
export const CHUTE_MIN = 0.9
/** How high a chute's track starts, at the top of its tower. */
export const CHUTE_TOP = 2.6

const DEG = Math.PI / 180

/** Smoothstep easing, and its derivative: parts start and stop gently, like real ones. */
const ease = (u: number) => u * u * (3 - 2 * u)
const easeD = (u: number) => 6 * u * (1 - u)

export function swingDur(p: SwingPart): number {
  return p.dur ?? (p.kind === 'bat' ? BAT_DUR : GATE_DUR)
}

/** A swinging part's angle (radians) and angular speed (rad/s) at time t, given when it was fired (undefined: not yet). */
export function swingPose(p: SwingPart, t: number, firedAt: number | undefined): { angle: number; omega: number } {
  const a0 = p.from * DEG
  const a1 = p.to * DEG
  if (firedAt === undefined || t <= firedAt) return { angle: a0, omega: 0 }
  const dur = swingDur(p)
  const u = (t - firedAt) / dur
  if (u >= 1) return { angle: a1, omega: 0 }
  return { angle: a0 + (a1 - a0) * ease(u), omega: ((a1 - a0) * easeD(u)) / dur }
}

/** How far a domino has fallen (0 standing, 1 flat) at time t. */
export function dominoFall(firedAt: number | undefined, t: number): number {
  if (firedAt === undefined || t <= firedAt) return 0
  const u = Math.min(1, (t - firedAt) / DOMINO_FALL)
  // It tips slowly, then drops: gravity.
  return u * u
}

/** Length of a chute's ride along its track, from the mouth through its path to the exit. */
function trackLength(p: { x1: number; y1: number; path: { x: number; y: number }[]; x2: number; y2: number }): number {
  const pts = [{ x: p.x1, y: p.y1 }, ...p.path, { x: p.x2, y: p.y2 }]
  let len = 0
  for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y)
  return len
}

/** How long a ball takes to ride a chute, mouth to exit. */
export function chuteTransit(p: Extract<MachinePart, { kind: 'chute' }>): number {
  return Math.max(CHUTE_MIN, trackLength(p) / CHUTE_ROLL / (1 - CHUTE_LIFT))
}

/**
 * Where the ball is on a chute's ride, u from 0 (at the mouth) to 1 (at the exit): up the tower over
 * the first CHUTE_LIFT of the ride, then down the track to the floor.
 */
export function chutePoint(p: Extract<MachinePart, { kind: 'chute' }>, u: number): { x: number; y: number; h: number } {
  if (u <= CHUTE_LIFT) return { x: p.x1, y: p.y1, h: (u / CHUTE_LIFT) * CHUTE_TOP }
  const pts = [{ x: p.x1, y: p.y1 }, ...p.path, { x: p.x2, y: p.y2 }]
  const total = trackLength(p)
  let want = ((u - CHUTE_LIFT) / (1 - CHUTE_LIFT)) * total
  for (let i = 1; i < pts.length; i++) {
    const seg = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y)
    if (want <= seg || i === pts.length - 1) {
      const k = seg > 0 ? Math.min(1, want / seg) : 1
      const along = ((u - CHUTE_LIFT) / (1 - CHUTE_LIFT))
      return { x: pts[i - 1].x + (pts[i].x - pts[i - 1].x) * k, y: pts[i - 1].y + (pts[i].y - pts[i - 1].y) * k, h: CHUTE_TOP * (1 - along) }
    }
    want -= seg
  }
  return { x: p.x2, y: p.y2, h: 0 }
}

/** When a part, fired at t, passes the action on: a button or bell at once, a domino as it lands, a swing as it ends. */
export function doneAt(p: MachinePart, firedAt: number): number {
  if (p.kind === 'gate' || p.kind === 'bat') return firedAt + swingDur(p)
  if (p.kind === 'domino') return firedAt + DOMINO_FALL
  return firedAt
}

export function thenList(p: MachinePart): Array<{ id: string; delay: number }> {
  return (p.then ?? []).map((t: Then) => (typeof t === 'string' ? { id: t, delay: 0 } : t))
}

/** The moment a domino stops being a wall: well into its fall, when it is mostly lying down. */
export const DOMINO_CLEAR = 0.7
