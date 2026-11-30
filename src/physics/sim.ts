import type { Shot } from '../levels/types'
import {
  BALL_R,
  CAPTURE_INSET,
  CAPTURE_SPEED,
  DT,
  FELT_DAMP,
  FELT_DECEL,
  FRAME_EVERY,
  ARC_GLIDE,
  GLASS_GRIP,
  IMPACT_THRESHOLD,
  LINEAR_DAMP,
  MATERIALS,
  MAX_SPEED,
  MAX_TIME,
  MIN_POWER,
  POCKET_DRAG,
  POCKET_PULL,
  POCKET_R,
  ROLL_DECEL,
  STOP_SPEED,
  TUNNEL_CAPTURE,
  TUNNEL_KEEP,
  TUNNEL_PULL,
  TUNNEL_R,
  TUNNEL_TRANSIT,
  type Material,
} from './constants'
import { contact, type Collider, type World } from './world'
import type { MachinePart } from '../levels/types'
import { CHUTE_CARRY, GATE_CLEAR, gateLift, DOMINO_CLEAR, DOMINO_FALL, DOMINO_KNOCK, chuteTransit, doneAt, swingPose, thenList } from './machine'

export type Outcome = 'sunk' | 'rest' | 'fell'

/** What was hit, for look and sound only: rails are wood boxes, blocks ceramic boxes, posts brass circles, kickers rubber circles, bars and curved rails thin brass. */
export type HitPart = 'rail' | 'block' | 'post' | 'kicker' | 'bar'

export type ShotEvent =
  | { t: number; kind: 'hit'; mat: Material; part: HitPart; intensity: number; x: number; y: number }
  | { t: number; kind: 'rim'; intensity: number; offset: number }
  | { t: number; kind: 'capture'; speed: number }
  | { t: number; kind: 'edge' }
  /** Dropped into a tunnel mouth at t; comes out of the far end `transit` seconds later. */
  | { t: number; kind: 'tunnel'; x1: number; y1: number; x2: number; y2: number; transit: number; speed: number }
  /** A contraption part went off at t: a button pressed, a bell rung, a barrier lifted, a bat swung, a domino tipped. */
  | { t: number; kind: 'machine'; id: string; part: MachinePart['kind'] }
  /** Dropped into a chute's mouth at t; rides its track and rolls out of the far end `transit` seconds later. */
  | { t: number; kind: 'chute'; id: string; transit: number; speed: number }

export interface ShotResult {
  outcome: Outcome
  /** Ball centre, interleaved x,y, one pair every FRAME_EVERY steps (index 0 = launch). */
  frames: Float32Array
  frameDt: number
  /** Time the ball came to rest, dropped into the pocket, or left the board. */
  endTime: number
  events: ShotEvent[]
  end: { x: number; y: number }
  /** Velocity at the end (used to carry a fall off the edge or a drop into the pocket). */
  endVelocity: { x: number; y: number }
  /** Closest the ball's centre came to the pocket centre. */
  closest: number
  contacts: number
  /**
   * For a sunk ball: how far off centre it was heading as it crossed the rim the last time, as the
   * distance from the pocket centre to its line of travel (0 = dead centre). Null otherwise.
   */
  entryOffset: number | null
  /** When each contraption part went off (part id → seconds); parts that never did are absent. */
  machine: Record<string, number>
}

const DEG = Math.PI / 180

/** Put a part's collider where the part is at time t: a bat at its angle; a barrier, or a domino late in its fall, out of play. */
function pose(p: MachinePart, c: Collider, t: number, firedAt: number | undefined): void {
  if (p.kind === 'gate') c.off = gateLift(p, t, firedAt) >= GATE_CLEAR
  else if (p.kind === 'bat' && c.kind === 'capsule') {
    const { angle } = swingPose(p, t, firedAt)
    c.bx = p.x + Math.cos(angle) * p.length
    c.by = p.y + Math.sin(angle) * p.length
    c.cx = (c.ax + c.bx) / 2
    c.cy = (c.ay + c.by) / 2
  } else if (p.kind === 'domino') {
    c.off = firedAt !== undefined && t - firedAt >= DOMINO_FALL * DOMINO_CLEAR
  }
}

export function launchVelocity(shot: Shot): { vx: number; vy: number } {
  const p = Math.max(0, Math.min(1, shot.power))
  const speed = MAX_SPEED * Math.sqrt(p)
  const a = shot.angle * DEG
  return { vx: Math.cos(a) * speed, vy: Math.sin(a) * speed }
}

export function isLaunchable(shot: Shot): boolean {
  return shot.power >= MIN_POWER
}

/**
 * Simulate one complete shot from rest. Deterministic: the same world, start
 * and shot always give bit-identical results. The whole shot is computed at
 * release; rendering only plays it back, so frame rate never affects physics.
 */
export function simulate(world: World, start: { x: number; y: number }, shot: Shot, opts: { record?: boolean } = {}): ShotResult {
  const record = opts.record !== false
  const v0 = launchVelocity(shot)
  let x = start.x
  let y = start.y
  let vx = v0.vx
  let vy = v0.vy
  const px = world.pocket.x
  const py = world.pocket.y
  const colliders = world.colliders
  const lastHit = new Map<number, number>()
  const events: ShotEvent[] = []
  const frames: number[] = record ? [x, y] : []
  let closest = Math.hypot(x - px, y - py)
  let contacts = 0
  let outcome: Outcome = 'rest'
  let overHole = false
  let entryOffset: number | null = null
  const zones = world.zones
  const tunnels = world.tunnels
  /** Steps left underground (0: on the board), and where the ball comes up. */
  let underground = 0
  let emerge = { x: 0, y: 0, vx: 0, vy: 0 }
  const transitSteps = Math.round(TUNNEL_TRANSIT / DT)
  const maxSteps = Math.round(MAX_TIME / DT)
  let step = 0

  // The contraption: every part starts where the level puts it (the world is shared between shots).
  const machine = world.machine
  const fired: Record<string, number> = {}
  const byId = new Map<string, MachinePart>()
  for (const p of machine) {
    byId.set(p.id, p)
    const c = world.parts.get(p.id)
    if (c) {
      pose(p, c, 0, undefined)
      c.off = false
    }
  }
  /** Parts waiting to go off, and when (kept in time order). */
  const queue: Array<{ id: string; at: number }> = []
  /** Until when something is still moving. */
  let busyUntil = 0
  const fire = (id: string, t: number) => {
    const p = byId.get(id)
    if (!p || fired[id] !== undefined) return
    fired[id] = t
    events.push({ t, kind: 'machine', id, part: p.kind })
    const done = doneAt(p, t)
    if (done > busyUntil) busyUntil = done
    for (const n of thenList(p)) {
      const at = done + n.delay
      let i = queue.length
      while (i > 0 && queue[i - 1].at > at) i--
      queue.splice(i, 0, { id: n.id, at })
    }
  }
  const moving = new Map<number, { p: MachinePart & { kind: 'bat' } }>()
  for (const p of machine) {
    const c = world.parts.get(p.id)
    if (c && p.kind === 'bat') moving.set(c.id, { p })
  }
  const buttons = machine.filter((p): p is MachinePart & { kind: 'button' } => p.kind === 'button')
  const chutes = machine.filter((p): p is MachinePart & { kind: 'chute' } => p.kind === 'chute')

  for (; step < maxSteps; step++) {
    const t = (step + 1) * DT

    // The machine runs on its own clock, whatever the ball is doing.
    if (machine.length) {
      while (queue.length && queue[0].at <= t) fire(queue.shift()!.id, t)
      for (const p of machine) {
        const c = world.parts.get(p.id)
        if (c) pose(p, c, t, fired[p.id])
      }
    }

    // Underground in a tunnel: the ball waits at the mouth (out of sight), then comes up at the far end.
    if (underground > 0) {
      underground--
      if (record && (step + 1) % FRAME_EVERY === 0) frames.push(x, y)
      if (underground === 0) {
        x = emerge.x
        y = emerge.y
        vx = emerge.vx
        vy = emerge.vy
      }
      continue
    }

    // Tunnel mouths: a ball passing near the centre drops in; near the rim it is drawn toward it.
    let dropped = false
    for (let i = 0; i < tunnels.length; i++) {
      const tn = tunnels[i]
      const tx = tn.x1 - x
      const ty = tn.y1 - y
      const td = Math.sqrt(tx * tx + ty * ty)
      if (td >= TUNNEL_R) continue
      if (td < TUNNEL_CAPTURE) {
        const sp = Math.sqrt(vx * vx + vy * vy) * TUNNEL_KEEP
        events.push({ t, kind: 'tunnel', x1: tn.x1, y1: tn.y1, x2: tn.x2, y2: tn.y2, transit: TUNNEL_TRANSIT, speed: sp })
        x = tn.x1
        y = tn.y1
        emerge = { x: tn.x2, y: tn.y2, vx: tn.ux * sp, vy: tn.uy * sp }
        underground = transitSteps
        dropped = true
        break
      }
      vx += (tx / td) * TUNNEL_PULL * DT
      vy += (ty / td) * TUNNEL_PULL * DT
    }
    // Chute mouths work like tunnel mouths, but the ride is longer and the exit can face anywhere.
    for (let i = 0; i < chutes.length && !dropped; i++) {
      const ch = chutes[i]
      const tx = ch.x1 - x
      const ty = ch.y1 - y
      const td = Math.sqrt(tx * tx + ty * ty)
      if (td >= TUNNEL_R) continue
      if (td < TUNNEL_CAPTURE) {
        const transit = chuteTransit(ch)
        const a = ch.dir * DEG
        const out = ch.speed + Math.sqrt(vx * vx + vy * vy) * CHUTE_CARRY
        events.push({ t, kind: 'chute', id: ch.id, transit, speed: out })
        x = ch.x1
        y = ch.y1
        emerge = { x: ch.x2, y: ch.y2, vx: Math.cos(a) * out, vy: Math.sin(a) * out }
        underground = Math.round(transit / DT)
        dropped = true
        fire(ch.id, t)
        break
      }
      vx += (tx / td) * TUNNEL_PULL * DT
      vy += (ty / td) * TUNNEL_PULL * DT
    }
    if (dropped) {
      if (record && (step + 1) % FRAME_EVERY === 0) frames.push(x, y)
      continue
    }

    // Pocket influence: a centre over the hole tilts toward it.
    const dpx = px - x
    const dpy = py - y
    const dp = Math.sqrt(dpx * dpx + dpy * dpy)
    const inHole = dp < POCKET_R
    if (inHole && !overHole) {
      const sp0 = Math.sqrt(vx * vx + vy * vy)
      entryOffset = sp0 > 1e-6 ? Math.abs(dpx * vy - dpy * vx) / sp0 : dp
      events.push({ t, kind: 'rim', intensity: sp0, offset: entryOffset })
    }
    overHole = inHole
    if (inHole && dp > 1e-6) {
      vx += (dpx / dp) * POCKET_PULL * DT
      vy += (dpy / dp) * POCKET_PULL * DT
    }

    // Surfaces under the ball's centre: felt slows it, a slope pushes it downhill.
    let onFelt = false
    let onSlope = false
    let onGlass = false
    for (let i = 0; i < zones.length; i++) {
      const z = zones[i]
      if (x < z.minx || x > z.maxx || y < z.miny || y > z.maxy) continue
      if (z.kind === 'felt') onFelt = true
      else if (z.kind === 'glass') onGlass = true
      else {
        onSlope = true
        vx += z.ax * DT
        vy += z.ay * DT
      }
    }

    // Rolling resistance.
    let speed = Math.sqrt(vx * vx + vy * vy)
    if (speed > 0) {
      const roll = (ROLL_DECEL + LINEAR_DAMP * speed) * (onGlass && !onFelt ? GLASS_GRIP : 1)
      const decel = roll + (inHole ? POCKET_DRAG : 0) + (onFelt ? FELT_DECEL + FELT_DAMP * speed : 0)
      const next = speed - decel * DT
      const k = next > 0 ? next / speed : 0
      vx *= k
      vy *= k
      speed = next > 0 ? next : 0
    }
    if (speed > MAX_SPEED) {
      vx *= MAX_SPEED / speed
      vy *= MAX_SPEED / speed
    }

    x += vx * DT
    y += vy * DT

    // Resolve contacts, deepest first, a few passes for corners and wedges.
    let touched = false
    for (let iter = 0; iter < 4; iter++) {
      let best = -1
      let bd = 0
      let bnx = 0
      let bny = 0
      for (let i = 0; i < colliders.length; i++) {
        if (colliders[i].off) continue
        const c = contact(colliders[i], x, y, BALL_R)
        if (c && c.depth > bd) {
          bd = c.depth
          bnx = c.nx
          bny = c.ny
          best = i
        }
      }
      if (best < 0) break
      touched = true
      const col = colliders[best]
      x += bnx * bd
      y += bny * bd
      // A swinging part moves: the response works on the ball's speed relative to the surface it touches.
      let ux = 0
      let uy = 0
      const mover = moving.get(col.id)
      if (mover) {
        const { omega } = swingPose(mover.p, t, fired[mover.p.id])
        const cx = x - bnx * BALL_R - mover.p.x
        const cy = y - bny * BALL_R - mover.p.y
        ux = -omega * cy
        uy = omega * cx
      }
      vx -= ux
      vy -= uy
      const vn = vx * bnx + vy * bny
      if (vn < 0) {
        const m = MATERIALS[col.mat]
        const tx = vx - vn * bnx
        const ty = vy - vn * bny
        // Live rubber gives back at least its own kick, however gently the ball arrived.
        const out = m.kick ? Math.max(-vn * m.restitution, m.kick) : -vn * m.restitution
        // A ball riding round a curved rail touches it every step; only a real knock costs it grip there.
        // The same goes for a ball a slope holds against a contraption part (a barrier, a bat): it rolls along.
        const grip = (col.kind === 'arc' || col.part) && -vn < ARC_GLIDE ? 1 : m.grip
        vx = tx * grip + bnx * out
        vy = ty * grip + bny * out
        const impact = -vn
        if (impact > IMPACT_THRESHOLD) {
          const prev = lastHit.get(col.id)
          if (col.part && (byId.get(col.part)?.kind === 'bell' || (byId.get(col.part)?.kind === 'domino' && impact > DOMINO_KNOCK))) fire(col.part, t)
          if (prev === undefined || t - prev > 0.06) {
            contacts++
            const part: HitPart = col.kind === 'circle' ? (col.mat === 'rubber' ? 'kicker' : 'post') : col.kind === 'capsule' || col.kind === 'arc' ? 'bar' : col.mat === 'wood' ? 'rail' : 'block'
            events.push({ t, kind: 'hit', mat: col.mat, part, intensity: impact, x, y })
          }
          lastHit.set(col.id, t)
        }
      }
      vx += ux
      vy += uy
    }

    // Buttons: a ball rolling over one presses it.
    for (let i = 0; i < buttons.length; i++) {
      const b = buttons[i]
      if (fired[b.id] === undefined && (x - b.x) * (x - b.x) + (y - b.y) * (y - b.y) < b.r * b.r) fire(b.id, t)
    }

    const d = Math.hypot(px - x, py - y)
    if (d < closest) closest = d
    if (record && (step + 1) % FRAME_EVERY === 0) frames.push(x, y)

    // Capture: well inside the rim and slow enough to drop.
    const sp = Math.sqrt(vx * vx + vy * vy)
    if (d < POCKET_R - CAPTURE_INSET && sp < CAPTURE_SPEED) {
      outcome = 'sunk'
      events.push({ t, kind: 'capture', speed: sp })
      break
    }

    // Off the board: the centre has passed the edge of the playing surface.
    if (x < 0 || x > world.w || y < 0 || y > world.h) {
      outcome = 'fell'
      events.push({ t, kind: 'edge' })
      break
    }

    // On a slope the ball only comes to rest against something; a free ball momentarily slow there keeps rolling.
    if (sp < STOP_SPEED && d >= POCKET_R && (!onSlope || touched)) {
      vx = 0
      vy = 0
      // The ball has stopped, but the machine has not: it may yet be set rolling again.
      if (queue.length || t < busyUntil) continue
      break
    }
  }

  const endTime = Math.min(step + 1, maxSteps) * DT
  if (record && (frames[frames.length - 2] !== x || frames[frames.length - 1] !== y)) frames.push(x, y)
  return {
    outcome,
    frames: new Float32Array(frames),
    frameDt: DT * FRAME_EVERY,
    endTime,
    events,
    end: { x, y },
    endVelocity: { x: vx, y: vy },
    closest,
    contacts,
    entryOffset: outcome === 'sunk' ? entryOffset : null,
    machine: fired,
  }
}
