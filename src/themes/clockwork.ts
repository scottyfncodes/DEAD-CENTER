import * as THREE from 'three'
import type { LevelDef, MachinePart } from '../levels/types'
import { BALL_R, DT, FRAME_EVERY } from '../physics/constants'
import { WHEEL_ARM_R, WHEEL_HUB, pendulumAt } from '../physics/machine'
import { put, roundedBox, w3 } from '../render/kit'
import type { MachineView } from './types'

/**
 * The Clocktower's moving work: an escapement wheel, a pendulum and its catch. The wheel is drawn at
 * exactly the angle the solver turned it to (its recorded track); the pendulum from the same formula
 * the solver used. Nothing here decides anything.
 */

export interface ClockworkStyle {
  brass: THREE.MeshStandardMaterial
  steel: THREE.MeshStandardMaterial
  walnut: THREE.Material
  jewel: THREE.MeshStandardMaterial
  enamel: THREE.Material
}

/** How high the wheel's spokes stand, and where the pendulum hangs from (its pivot, above the bob's rest). */
const SPOKE_H = 0.5
const PIVOT_H = 5.2
const FRAME = DT * FRAME_EVERY

type Wheel = Extract<MachinePart, { kind: 'wheel' }>
type Pendulum = Extract<MachinePart, { kind: 'pendulum' }>

/** The angle a wheel had at time t of a shot, from its track (at its first notch before, and if there is none). */
export function wheelAngle(p: Wheel, t: number, track: Float32Array | undefined): number {
  if (!track || !track.length) return (p.at * Math.PI) / 180
  return track[Math.max(0, Math.min(track.length - 1, Math.round(t / FRAME)))]
}

export function buildClockwork(level: LevelDef, g: THREE.Group, s: ClockworkStyle): MachineView {
  const updates: Array<(t: number, fired: Record<string, number>, spins: Record<string, Float32Array>) => void> = []
  for (const p of level.machine ?? []) {
    if (p.kind === 'wheel') updates.push(wheel(g, p, s))
    else if (p.kind === 'pendulum') updates.push(pendulum(g, p, level, s))
    else if (p.kind === 'catch') updates.push(latch(g, p, s))
  }
  return {
    update(t, fired, spins = {}) {
      for (const u of updates) u(t, fired, spins)
    },
  }
}

/** A brass escapement wheel on a jewelled bearing: crossed spokes with club teeth, a click spring on the hub. */
function wheel(g: THREE.Group, p: Wheel, s: ClockworkStyle) {
  // The bearing plate it turns on: a brass cock with a ruby in a chaton, screwed down with blued screws.
  const plate = new THREE.Group()
  plate.position.copy(w3(p.x, p.y, 0))
  g.add(plate)
  put(plate, new THREE.CylinderGeometry(0.78, 0.82, 0.06, 40), s.brass, new THREE.Vector3(0, 0.03, 0))
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.5
    put(plate, new THREE.CylinderGeometry(0.07, 0.07, 0.05, 12), s.steel, new THREE.Vector3(Math.cos(a) * 0.62, 0.08, Math.sin(a) * 0.62), false)
  }
  const turn = new THREE.Group()
  turn.position.copy(w3(p.x, p.y, 0))
  g.add(turn)
  const hubH = SPOKE_H + 0.3
  put(turn, new THREE.CylinderGeometry(WHEEL_HUB, WHEEL_HUB, hubH, 32), s.brass, new THREE.Vector3(0, hubH / 2 + 0.06, 0))
  put(turn, new THREE.CylinderGeometry(WHEEL_HUB * 0.55, WHEEL_HUB * 0.62, 0.1, 24), s.brass, new THREE.Vector3(0, hubH + 0.11, 0))
  put(turn, new THREE.SphereGeometry(0.13, 16, 10), s.jewel, new THREE.Vector3(0, hubH + 0.17, 0), false)
  for (let k = 0; k < p.arms; k++) {
    const a = (k * Math.PI * 2) / p.arms
    const arm = new THREE.Group()
    arm.rotation.y = a
    turn.add(arm)
    // A spoke exactly the collider's section, ending in a club tooth leaning into the turn.
    const len = p.length
    const geo = roundedBox(len - WHEEL_HUB * 0.5, SPOKE_H, WHEEL_ARM_R * 2, 0.05, 2)
    geo.translate(WHEEL_HUB * 0.5 + (len - WHEEL_HUB * 0.5) / 2, SPOKE_H / 2 + 0.2, 0)
    put(arm, geo, s.brass)
    const tooth = roundedBox(0.38, SPOKE_H + 0.06, WHEEL_ARM_R * 2.3, 0.06, 2)
    tooth.translate(len - 0.05, SPOKE_H / 2 + 0.19, 0)
    put(arm, tooth, s.brass)
  }
  // The click: a small pawl on a spring, riding the hub; it lifts as the wheel climbs out of a notch.
  const pawl = new THREE.Group()
  pawl.position.copy(w3(p.x, p.y, 0))
  g.add(pawl)
  const lever = new THREE.Group()
  lever.position.set(-(WHEEL_HUB + 0.55), hubH + 0.06, 0)
  pawl.add(lever)
  put(lever, new THREE.BoxGeometry(0.62, 0.08, 0.12).translate(0.31, 0, 0), s.steel, undefined, false)
  put(pawl, new THREE.CylinderGeometry(0.08, 0.08, hubH + 0.1, 10), s.brass, new THREE.Vector3(-(WHEEL_HUB + 0.55), (hubH + 0.1) / 2, 0))
  const n = p.arms
  const at = (p.at * Math.PI) / 180
  return (t: number, _fired: Record<string, number>, spins: Record<string, Float32Array>) => {
    const a = wheelAngle(p, t, spins[p.id])
    turn.rotation.y = a
    lever.rotation.z = -0.5 * Math.abs(Math.sin(n * (a - at)))
  }
}

/** A clock pendulum hung from a walnut-and-brass bracket behind the board: steel rod, brass bob. */
function pendulum(g: THREE.Group, p: Pendulum, level: LevelDef, s: ClockworkStyle) {
  const ux = Math.cos((p.dir * Math.PI) / 180)
  const uy = Math.sin((p.dir * Math.PI) / 180)
  // The bracket stands just beyond the far rail, behind the pendulum, and reaches over to the pivot.
  const backY = level.size.h + 0.9
  const post = new THREE.Group()
  post.position.copy(w3(p.x, backY, 0))
  g.add(post)
  const H = PIVOT_H + 0.5
  put(post, new THREE.BoxGeometry(0.5, H + 1.0, 0.5), s.walnut, new THREE.Vector3(0, (H + 1.0) / 2 - 1.0, 0))
  put(post, new THREE.BoxGeometry(0.62, 0.1, 0.62), s.brass, new THREE.Vector3(0, H, 0))
  // The arm: a walnut beam with a brass cheek either side, and the suspension block at its end.
  const reach = backY - p.y
  put(g, new THREE.BoxGeometry(0.34, 0.4, reach + 0.25), s.walnut, w3(p.x, p.y + reach / 2, PIVOT_H + 0.3))
  for (const side of [-1, 1]) put(g, new THREE.BoxGeometry(0.04, 0.3, reach + 0.1), s.brass, w3(p.x + side * 0.19, p.y + reach / 2, PIVOT_H + 0.3), false)
  put(g, roundedBox(0.56, 0.5, 0.56, 0.06, 2), s.brass, w3(p.x, p.y, PIVOT_H + 0.2))
  put(g, new THREE.SphereGeometry(0.09, 12, 8), s.jewel, w3(p.x, p.y - 0.29, PIVOT_H + 0.2), false)
  // The swinging part: a frame at the pivot, turned so its local x runs along the swing.
  const frame = new THREE.Group()
  frame.position.copy(w3(p.x, p.y, PIVOT_H))
  frame.rotation.y = (p.dir * Math.PI) / 180
  g.add(frame)
  const swing = new THREE.Group()
  frame.add(swing)
  const L = PIVOT_H - BALL_R
  put(swing, new THREE.CylinderGeometry(0.035, 0.035, L, 8), s.steel, new THREE.Vector3(0, -L / 2, 0))
  // The bob is the collider's size: a brass ball with an oxblood enamel band, a rating nut beneath.
  put(swing, new THREE.SphereGeometry(p.r, 28, 18), s.brass, new THREE.Vector3(0, -L, 0))
  put(swing, new THREE.TorusGeometry(p.r * 0.98, 0.05, 10, 32), s.enamel, new THREE.Vector3(0, -L, 0)).rotation.x = Math.PI / 2
  put(swing, new THREE.CylinderGeometry(0.08, 0.08, 0.16, 10), s.steel, new THREE.Vector3(0, -L - p.r - 0.06, 0), false)
  return (t: number, fired: Record<string, number>) => {
    const b = pendulumAt(p, t, fired[p.id])
    const along = (b.x - p.x) * ux + (b.y - p.y) * uy
    // Seen from above the bob runs along the swing; the rod turns about the pivot to put it there.
    swing.rotation.z = Math.asin(Math.max(-1, Math.min(1, along / L)))
  }
}

/** A small brass catch by the tee: a latch that flips over when the ball leaves it. */
function latch(g: THREE.Group, p: Extract<MachinePart, { kind: 'catch' }>, s: ClockworkStyle) {
  const base = new THREE.Group()
  // Beside the ball, toward the near rail, so it never hides it.
  base.position.copy(w3(p.x + 0.95, p.y - 0.55, 0))
  g.add(base)
  put(base, new THREE.CylinderGeometry(0.22, 0.24, 0.08, 20), s.brass, new THREE.Vector3(0, 0.04, 0))
  put(base, new THREE.SphereGeometry(0.06, 10, 8), s.jewel, new THREE.Vector3(0, 0.1, 0), false)
  const arm = new THREE.Group()
  arm.position.y = 0.12
  base.add(arm)
  put(arm, new THREE.BoxGeometry(0.7, 0.06, 0.1).translate(-0.35, 0, 0), s.steel, undefined, false)
  return (t: number, fired: Record<string, number>) => {
    const f = fired[p.id]
    const k = f === undefined || t < f ? 0 : Math.min(1, (t - f) / 0.12)
    arm.rotation.y = 0.35 + k * 1.6
    arm.rotation.z = k * 0.25
  }
}
