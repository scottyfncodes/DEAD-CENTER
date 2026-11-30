import type { LevelDef, MachinePart, Opening } from '../levels/types'
import { BAR_R, BALL_R, RAIL_T, SLOPE_ACCEL, type Material } from './constants'
import { BAT_R, DOMINO_HT, DOMINO_HW, GATE_R, WHEEL_ARM_R, WHEEL_HUB } from './machine'

/** What every collider carries: a contraption part's id when it belongs to one, and whether it is out of play (a fallen domino). */
interface Common {
  part?: string
  off?: boolean
}

/** Oriented rectangle. */
export interface BoxCollider extends Common {
  kind: 'box'
  id: number
  mat: Material
  cx: number
  cy: number
  hx: number
  hy: number
  cos: number
  sin: number
  /** Bounding radius for the broad phase. */
  bound: number
}

/** Segment with a radius (a deflector bar). */
export interface CapsuleCollider extends Common {
  kind: 'capsule'
  id: number
  mat: Material
  ax: number
  ay: number
  bx: number
  by: number
  r: number
  cx: number
  cy: number
  bound: number
}

export interface CircleCollider extends Common {
  kind: 'circle'
  id: number
  mat: Material
  cx: number
  cy: number
  r: number
  bound: number
}

/** A curved rail: an arc of radius `r` round (cx, cy), from angle a0 sweeping `span` radians counter-clockwise, with section radius `t`. */
export interface ArcCollider extends Common {
  kind: 'arc'
  id: number
  mat: Material
  cx: number
  cy: number
  r: number
  a0: number
  span: number
  t: number
  bound: number
}

export type Collider = BoxCollider | CapsuleCollider | CircleCollider | ArcCollider

/** A tunnel compiled for the solver: mouth, exit and the exit's heading as a unit vector. */
export interface TunnelLink {
  x1: number
  y1: number
  x2: number
  y2: number
  ux: number
  uy: number
}

export interface Rail {
  side: Opening['side']
  /** Box in board space (centre and half extents, axis aligned). */
  cx: number
  cy: number
  hx: number
  hy: number
}

/** A surface zone (felt or slope): an axis-aligned rectangle the ball's centre can be over. */
export interface Zone {
  kind: 'felt' | 'slope' | 'glass'
  minx: number
  maxx: number
  miny: number
  maxy: number
  /** Slope only: downhill acceleration components. */
  ax: number
  ay: number
}

export interface World {
  w: number
  h: number
  /** The contraption's parts, and the collider each solid one moves (bells, gates, bats, dominoes). */
  machine: MachinePart[]
  parts: Map<string, Collider>
  /** Each escapement wheel's spokes (in order round the wheel) and hub. */
  wheels: Map<string, { arms: CapsuleCollider[]; hub: CircleCollider }>
  zones: Zone[]
  colliders: Collider[]
  tunnels: TunnelLink[]
  rails: Rail[]
  pocket: { x: number; y: number }
}

const DEG = Math.PI / 180

/** Split one side of the perimeter into rail pieces around its openings. */
function railPieces(side: Opening['side'], length: number, openings: Opening[]): Array<[number, number]> {
  const gaps = openings
    .filter((o) => o.side === side)
    .map((o) => [Math.max(0, o.from), Math.min(length, o.to)] as [number, number])
    .sort((a, b) => a[0] - b[0])
  const pieces: Array<[number, number]> = []
  let at = -RAIL_T
  for (const [from, to] of gaps) {
    if (from > at) pieces.push([at, from])
    at = Math.max(at, to)
  }
  if (length + RAIL_T > at) pieces.push([at, length + RAIL_T])
  return pieces.filter(([a, b]) => b - a > 1e-6)
}

export function buildRails(level: LevelDef): Rail[] {
  const { w, h } = level.size
  const openings = level.openings ?? []
  const rails: Rail[] = []
  const t = RAIL_T / 2
  for (const [a, b] of railPieces('near', w, openings)) rails.push({ side: 'near', cx: (a + b) / 2, cy: -t, hx: (b - a) / 2, hy: t })
  for (const [a, b] of railPieces('far', w, openings)) rails.push({ side: 'far', cx: (a + b) / 2, cy: h + t, hx: (b - a) / 2, hy: t })
  // Side rails run between the near and far rails' inner faces; corners belong to near/far pieces.
  for (const [a, b] of railPieces('left', h, openings).map(([a, b]) => [Math.max(a, 0), Math.min(b, h)])) {
    if (b - a > 1e-6) rails.push({ side: 'left', cx: -t, cy: (a + b) / 2, hx: t, hy: (b - a) / 2 })
  }
  for (const [a, b] of railPieces('right', h, openings).map(([a, b]) => [Math.max(a, 0), Math.min(b, h)])) {
    if (b - a > 1e-6) rails.push({ side: 'right', cx: w + t, cy: (a + b) / 2, hx: t, hy: (b - a) / 2 })
  }
  return rails
}

/** Compile a level into the collision world used by the simulation. */
export function buildWorld(level: LevelDef): World {
  const colliders: Collider[] = []
  let id = 0
  for (const r of buildRails(level)) {
    colliders.push({ kind: 'box', id: id++, mat: 'wood', cx: r.cx, cy: r.cy, hx: r.hx, hy: r.hy, cos: 1, sin: 0, bound: Math.hypot(r.hx, r.hy) })
  }
  for (const b of level.blocks ?? []) {
    const a = (b.rot ?? 0) * DEG
    colliders.push({
      kind: 'box',
      id: id++,
      mat: 'ceramic',
      cx: b.x,
      cy: b.y,
      hx: b.w / 2,
      hy: b.h / 2,
      cos: Math.cos(a),
      sin: Math.sin(a),
      bound: Math.hypot(b.w, b.h) / 2,
    })
  }
  for (const p of level.posts ?? []) {
    colliders.push({ kind: 'circle', id: id++, mat: 'brass', cx: p.x, cy: p.y, r: p.r, bound: p.r })
  }
  for (const k of level.kickers ?? []) {
    colliders.push({ kind: 'circle', id: id++, mat: 'rubber', cx: k.x, cy: k.y, r: k.r, bound: k.r })
  }
  for (const a of level.arcs ?? []) {
    const a0 = a.from * DEG
    let span = (a.to - a.from) * DEG
    while (span <= 0) span += Math.PI * 2
    colliders.push({ kind: 'arc', id: id++, mat: 'brass', cx: a.x, cy: a.y, r: a.r, a0, span: Math.min(span, Math.PI * 2), t: BAR_R, bound: a.r + BAR_R })
  }
  for (const s of level.bars ?? []) {
    const cx = (s.x1 + s.x2) / 2
    const cy = (s.y1 + s.y2) / 2
    colliders.push({
      kind: 'capsule',
      id: id++,
      mat: 'brass',
      ax: s.x1,
      ay: s.y1,
      bx: s.x2,
      by: s.y2,
      r: BAR_R,
      cx,
      cy,
      bound: Math.hypot(s.x2 - s.x1, s.y2 - s.y1) / 2 + BAR_R,
    })
  }
  const zones: Zone[] = []
  const rect = (z: { x: number; y: number; w: number; h: number }) => ({ minx: z.x - z.w / 2, maxx: z.x + z.w / 2, miny: z.y - z.h / 2, maxy: z.y + z.h / 2 })
  for (const f of level.felts ?? []) zones.push({ kind: 'felt', ...rect(f), ax: 0, ay: 0 })
  for (const g of level.glass ?? []) zones.push({ kind: 'glass', ...rect(g), ax: 0, ay: 0 })
  for (const sl of level.slopes ?? []) {
    const a = sl.dir * DEG
    zones.push({ kind: 'slope', ...rect(sl), ax: Math.cos(a) * SLOPE_ACCEL, ay: Math.sin(a) * SLOPE_ACCEL })
  }
  // Contraption parts that the ball can touch. The solver moves the swinging ones and drops the dominoes.
  const parts = new Map<string, Collider>()
  const wheels = new Map<string, { arms: CapsuleCollider[]; hub: CircleCollider }>()
  for (const p of level.machine ?? []) {
    let c: Collider | null = null
    if (p.kind === 'wheel') {
      const arms: CapsuleCollider[] = []
      for (let k = 0; k < p.arms; k++) {
        const a = (p.at + (k * 360) / p.arms) * DEG
        const bx = p.x + Math.cos(a) * p.length
        const by = p.y + Math.sin(a) * p.length
        arms.push({ kind: 'capsule', id: id++, mat: 'brass', ax: p.x, ay: p.y, bx, by, r: WHEEL_ARM_R, cx: (p.x + bx) / 2, cy: (p.y + by) / 2, bound: p.length / 2 + WHEEL_ARM_R, part: p.id })
      }
      const hub: CircleCollider = { kind: 'circle', id: id++, mat: 'brass', cx: p.x, cy: p.y, r: WHEEL_HUB, bound: WHEEL_HUB, part: p.id }
      colliders.push(...arms, hub)
      wheels.set(p.id, { arms, hub })
      continue
    }
    if (p.kind === 'pendulum') c = { kind: 'circle', id: id++, mat: 'brass', cx: p.x, cy: p.y, r: p.r, bound: p.r, part: p.id }
    else if (p.kind === 'bell') c = { kind: 'circle', id: id++, mat: 'brass', cx: p.x, cy: p.y, r: p.r, bound: p.r, part: p.id }
    else if (p.kind === 'gate' || p.kind === 'bat') {
      const a = (p.kind === 'gate' ? p.dir : p.from) * DEG
      const bx = p.x + Math.cos(a) * p.length
      const by = p.y + Math.sin(a) * p.length
      const r = p.kind === 'bat' ? BAT_R : GATE_R
      c = { kind: 'capsule', id: id++, mat: p.kind === 'bat' ? 'wood' : 'ceramic', ax: p.x, ay: p.y, bx, by, r, cx: (p.x + bx) / 2, cy: (p.y + by) / 2, bound: p.length / 2 + r, part: p.id }
    } else if (p.kind === 'domino') {
      const a = p.fall * DEG
      c = { kind: 'box', id: id++, mat: 'wood', cx: p.x, cy: p.y, hx: DOMINO_HT, hy: DOMINO_HW, cos: Math.cos(a), sin: Math.sin(a), bound: Math.hypot(DOMINO_HT, DOMINO_HW), part: p.id }
    }
    if (c) {
      colliders.push(c)
      parts.set(p.id, c)
    }
  }
  const tunnels: TunnelLink[] = (level.tunnels ?? []).map((t) => ({ x1: t.x1, y1: t.y1, x2: t.x2, y2: t.y2, ux: Math.cos(t.dir * DEG), uy: Math.sin(t.dir * DEG) }))
  return { w: level.size.w, h: level.size.h, machine: level.machine ?? [], parts, wheels, zones, colliders, tunnels, rails: buildRails(level), pocket: { ...level.pocket } }
}

export interface Contact {
  /** Penetration depth (positive when overlapping). */
  depth: number
  nx: number
  ny: number
}

/**
 * Closest-feature contact between the ball (centre x,y) and a collider.
 * Returns null when they do not touch. Corners of boxes behave as points,
 * which gives the ball a clean, stable response on every edge and corner.
 */
export function contact(c: Collider, x: number, y: number, r = BALL_R): Contact | null {
  const dx0 = x - c.cx
  const dy0 = y - c.cy
  const reach = c.bound + r
  if (dx0 * dx0 + dy0 * dy0 > reach * reach) return null

  if (c.kind === 'circle') {
    const d = Math.sqrt(dx0 * dx0 + dy0 * dy0)
    const depth = c.r + r - d
    if (depth <= 0) return null
    if (d < 1e-9) return { depth, nx: 0, ny: 1 }
    return { depth, nx: dx0 / d, ny: dy0 / d }
  }

  if (c.kind === 'capsule') {
    const ex = c.bx - c.ax
    const ey = c.by - c.ay
    const len2 = ex * ex + ey * ey
    let t = len2 > 0 ? ((x - c.ax) * ex + (y - c.ay) * ey) / len2 : 0
    t = t < 0 ? 0 : t > 1 ? 1 : t
    const px = c.ax + ex * t
    const py = c.ay + ey * t
    const dx = x - px
    const dy = y - py
    const d = Math.sqrt(dx * dx + dy * dy)
    const depth = c.r + r - d
    if (depth <= 0) return null
    if (d < 1e-9) return { depth, nx: -ey / Math.sqrt(len2), ny: ex / Math.sqrt(len2) }
    return { depth, nx: dx / d, ny: dy / d }
  }

  if (c.kind === 'arc') {
    const d = Math.sqrt(dx0 * dx0 + dy0 * dy0)
    let a = Math.atan2(dy0, dx0) - c.a0
    a -= Math.floor(a / (Math.PI * 2)) * Math.PI * 2
    if (a <= c.span && d > 1e-9) {
      // Alongside the arc: the nearest point is straight out (or in) along the radius.
      const off = d - c.r
      const depth = c.t + r - Math.abs(off)
      if (depth <= 0) return null
      const s = off >= 0 ? 1 : -1
      return { depth, nx: (dx0 / d) * s, ny: (dy0 / d) * s }
    }
    // Past an end: the rounded end cap nearer the ball.
    let best: Contact | null = null
    for (const e of [c.a0, c.a0 + c.span]) {
      const ex = x - (c.cx + Math.cos(e) * c.r)
      const ey = y - (c.cy + Math.sin(e) * c.r)
      const ed = Math.sqrt(ex * ex + ey * ey)
      const depth = c.t + r - ed
      if (depth > 0 && (!best || depth > best.depth)) best = ed < 1e-9 ? { depth, nx: Math.cos(e), ny: Math.sin(e) } : { depth, nx: ex / ed, ny: ey / ed }
    }
    return best
  }

  // Box: work in its local frame.
  const lx = dx0 * c.cos + dy0 * c.sin
  const ly = -dx0 * c.sin + dy0 * c.cos
  const qx = lx < -c.hx ? -c.hx : lx > c.hx ? c.hx : lx
  const qy = ly < -c.hy ? -c.hy : ly > c.hy ? c.hy : ly
  let nlx: number
  let nly: number
  let depth: number
  if (qx === lx && qy === ly) {
    // Centre inside the box (only after a very deep step): push out along the shallowest face.
    const px = c.hx - Math.abs(lx)
    const py = c.hy - Math.abs(ly)
    if (px < py) {
      nlx = lx >= 0 ? 1 : -1
      nly = 0
      depth = px + r
    } else {
      nlx = 0
      nly = ly >= 0 ? 1 : -1
      depth = py + r
    }
  } else {
    const dx = lx - qx
    const dy = ly - qy
    const d = Math.sqrt(dx * dx + dy * dy)
    depth = r - d
    if (depth <= 0) return null
    nlx = dx / d
    nly = dy / d
  }
  return { depth, nx: nlx * c.cos - nly * c.sin, ny: nlx * c.sin + nly * c.cos }
}
